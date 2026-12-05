import http from 'node:http';
import next from 'next';
import { WebSocketServer, WebSocket } from 'ws';
import { LiveServerMessage, Modality, Session } from '@google/genai';
import { liveAi } from './lib/gemini';
import {
  advanceHostTurnState,
  buildHostSystemInstruction,
  buildOpeningTurnPrompt,
  buildRelayTurnPrompt,
  buildTextInterruptPrompt,
  createInitialOrchestratorState,
  enterAnsweringUserState,
  pausePodcastState,
  resumePodcastState,
  startPodcastState,
  triggerUserInterruptState,
} from './lib/podcast-orchestrator';
import type {
  ClientWsMessage,
  HostId,
  PodcastConfig,
  ServerWsMessage,
} from './lib/types';

const dev = process.env.NODE_ENV !== 'production';
const port = Number(process.env.PORT || 3000);

const app = next({ dev, port });
const handle = app.getRequestHandler();

function sendJson(ws: WebSocket, payload: ServerWsMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function nowTimeLabel(): string {
  return new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date());
}

function formatGeminiError(err: unknown): { message: string; code?: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      message:
        'کلید API جیمنای معتبر نیست یا دسترسی ندارد. لطفاً بخش Settings > Secrets را بررسی کنید.',
      code: 'AUTH_ERROR',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      message:
        'سهمیه استفاده از API موقتاً پر شده است. چند لحظه صبر کنید یا کلید ارتقایافته را در Settings > Secrets بررسی کنید.',
      code: 'QUOTA_EXHAUSTED',
    };
  }
  return {
    message: `خطا در ارتباط زنده با Gemini 4 Live: ${raw}`,
    code: 'LIVE_ERROR',
  };
}

function handleLiveWebSocket(clientWs: WebSocket) {
  let config: PodcastConfig | null = null;
  let state = createInitialOrchestratorState();
  const sessions: Record<HostId, Session | null> = {
    host1: null,
    host2: null,
  };
  const currentTurnText: Record<HostId, string> = {
    host1: '',
    host2: '',
  };
  let currentInputTranscript = '';
  let lastFinalUtterance = '';
  let lastSpeakerName = '';
  let lastTurnWasUserIntervention = false;
  let turnHasAudio = false;
  let closed = false;
  let pendingTurnAdvanceTimer: NodeJS.Timeout | null = null;

  const clearAdvanceTimer = () => {
    if (pendingTurnAdvanceTimer) {
      clearTimeout(pendingTurnAdvanceTimer);
      pendingTurnAdvanceTimer = null;
    }
  };

  const cleanupSessions = () => {
    clearAdvanceTimer();
    try {
      sessions.host1?.close();
    } catch {
      // ignore close errors
    }
    try {
      sessions.host2?.close();
    } catch {
      // ignore close errors
    }
    sessions.host1 = null;
    sessions.host2 = null;
  };

  const triggerNextHostTurn = () => {
    if (closed || !config) return;
    if (
      state.phase === 'idle' ||
      state.phase === 'paused' ||
      state.phase === 'listening_user'
    ) {
      return;
    }

    const previousHost = state.activeHost;
    const prevProfile =
      previousHost === 'host1' ? config.host1 : config.host2;
    const utterance =
      currentTurnText[previousHost].trim() || lastFinalUtterance;

    if (utterance) {
      lastFinalUtterance = utterance;
      lastSpeakerName = prevProfile.name;
    }

    const wasUserIntervention = state.isAnsweringUser || lastTurnWasUserIntervention;
    state = advanceHostTurnState(state);
    lastTurnWasUserIntervention = false;
    const nextHost = state.activeHost;
    const nextProfile = nextHost === 'host1' ? config.host1 : config.host2;
    const nextSession = sessions[nextHost];

    currentTurnText[nextHost] = '';
    turnHasAudio = false;

    sendJson(clientWs, {
      type: 'phase',
      phase: state.phase,
      activeHost: state.activeHost,
      turnId: state.turnId,
    });

    if (!nextSession) return;

    const relayPrompt = buildRelayTurnPrompt({
      nextHostName: nextProfile.name,
      previousSpeakerName: lastSpeakerName || prevProfile.name,
      previousUtterance:
        lastFinalUtterance || 'بحث را درباره مهم‌ترین نکات منابع ادامه بده.',
      currentDirection: state.currentDirection,
      afterUserIntervention: wasUserIntervention,
    });

    nextSession.sendClientContent({
      turns: [{ role: 'user', parts: [{ text: relayPrompt }] }],
      turnComplete: true,
    });
  };

  const connectHostSession = async (
    hostId: HostId,
    cfg: PodcastConfig
  ): Promise<Session> => {
    const profile = hostId === 'host1' ? cfg.host1 : cfg.host2;
    return liveAi.live.connect({
      model: 'gemini-4-live',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: profile.voiceName,
            },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: buildHostSystemInstruction(cfg, hostId),
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          if (closed) return;
          const serverContent = message.serverContent;
          if (!serverContent) return;

          // Handle user input transcription (when user speaks via mic to active host)
          if (serverContent.inputTranscription?.text) {
            currentInputTranscript += serverContent.inputTranscription.text;
            const trimmed = currentInputTranscript.trim();
            if (trimmed) {
              state.currentDirection = trimmed;
              sendJson(clientWs, {
                type: 'transcript',
                isDelta: true,
                entry: {
                  id: `user-${state.turnId}`,
                  turnId: state.turnId,
                  speaker: 'user',
                  speakerName: 'شما',
                  text: trimmed,
                  timestamp: nowTimeLabel(),
                },
              });
            }
          }

          // Handle Gemini server-side VAD barge-in
          if (serverContent.interrupted) {
            clearAdvanceTimer();
            const oldTurnId = state.turnId;
            currentTurnText[hostId] = '';
            currentInputTranscript = '';
            state = triggerUserInterruptState(state);
            lastTurnWasUserIntervention = true;

            sendJson(clientWs, {
              type: 'interrupted',
              interruptedTurnId: oldTurnId,
              reason: 'gemini_vad',
            });
            sendJson(clientWs, {
              type: 'phase',
              phase: state.phase,
              activeHost: state.activeHost,
              turnId: state.turnId,
            });
            return;
          }

          // Only stream audio/output transcript from the active host
          if (state.activeHost !== hostId || state.phase === 'paused') {
            return;
          }

          // If model starts emitting audio while we were in listening_user, transition to answering_user
          if (
            state.phase === 'listening_user' &&
            (serverContent.modelTurn?.parts?.length ||
              serverContent.outputTranscription?.text)
          ) {
            state = enterAnsweringUserState(state);
            lastTurnWasUserIntervention = true;
            sendJson(clientWs, {
              type: 'phase',
              phase: state.phase,
              activeHost: state.activeHost,
              turnId: state.turnId,
            });
          }

          if (serverContent.outputTranscription?.text) {
            currentTurnText[hostId] += serverContent.outputTranscription.text;
            sendJson(clientWs, {
              type: 'transcript',
              isDelta: true,
              entry: {
                id: `turn-${state.turnId}`,
                turnId: state.turnId,
                speaker: hostId,
                speakerName: profile.name,
                text: currentTurnText[hostId].trim(),
                timestamp: nowTimeLabel(),
              },
            });
          }

          for (const part of serverContent.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              turnHasAudio = true;
              sendJson(clientWs, {
                type: 'audio',
                speaker: hostId,
                turnId: state.turnId,
                data: part.inlineData.data,
              });
            }
          }

          if (serverContent.turnComplete) {
            currentInputTranscript = '';
            const finishedTurnId = state.turnId;
            const spoken = currentTurnText[hostId].trim();
            if (spoken) {
              lastFinalUtterance = spoken;
              lastSpeakerName = profile.name;
            }

            // If no audio came through (rare edge case), advance after brief delay
            if (!turnHasAudio) {
              clearAdvanceTimer();
              pendingTurnAdvanceTimer = setTimeout(() => {
                if (state.turnId === finishedTurnId) {
                  triggerNextHostTurn();
                }
              }, 450);
            } else {
              // Safety fallback in case browser misses turn_playback_ended
              clearAdvanceTimer();
              pendingTurnAdvanceTimer = setTimeout(() => {
                if (
                  state.turnId === finishedTurnId &&
                  state.phase !== 'paused' &&
                  state.phase !== 'listening_user'
                ) {
                  triggerNextHostTurn();
                }
              }, 24000);
            }
          }
        },
        onerror: (err: unknown) => {
          if (closed) return;
          const formatted = formatGeminiError(err);
          sendJson(clientWs, {
            type: 'error',
            message: formatted.message,
            code: formatted.code,
          });
        },
        onclose: () => {
          // Session closed by remote or cleanup
        },
      },
    });
  };

  clientWs.on('message', async (raw) => {
    if (closed) return;
    let msg: ClientWsMessage;
    try {
      msg = JSON.parse(raw.toString()) as ClientWsMessage;
    } catch {
      return;
    }

    switch (msg.type) {
      case 'init': {
        if (!process.env.GEMINI_API_KEY) {
          sendJson(clientWs, {
            type: 'error',
            message:
              'کلید API جیمنای روی سرور تنظیم نشده است. لطفاً در بخش Settings > Secrets مقدار GEMINI_API_KEY را وارد کنید.',
            code: 'MISSING_API_KEY',
          });
          return;
        }

        cleanupSessions();
        config = msg.config;
        state = createInitialOrchestratorState(config.focusTopic);
        currentTurnText.host1 = '';
        currentTurnText.host2 = '';
        currentInputTranscript = '';
        lastFinalUtterance = '';
        lastSpeakerName = '';
        lastTurnWasUserIntervention = false;

        try {
          const [s1, s2] = await Promise.all([
            connectHostSession('host1', config),
            connectHostSession('host2', config),
          ]);
          if (closed) {
            s1.close();
            s2.close();
            return;
          }
          sessions.host1 = s1;
          sessions.host2 = s2;

          state = startPodcastState(state);
          sendJson(clientWs, { type: 'ready', phase: state.phase });
          sendJson(clientWs, {
            type: 'phase',
            phase: state.phase,
            activeHost: state.activeHost,
            turnId: state.turnId,
          });

          s1.sendClientContent({
            turns: [
              { role: 'user', parts: [{ text: buildOpeningTurnPrompt(config) }] },
            ],
            turnComplete: true,
          });
        } catch (err) {
          const formatted = formatGeminiError(err);
          sendJson(clientWs, {
            type: 'error',
            message: formatted.message,
            code: formatted.code,
          });
        }
        break;
      }

      case 'audio': {
        const activeSession = sessions[state.activeHost];
        if (!activeSession || state.phase === 'paused' || state.phase === 'idle') {
          return;
        }
        activeSession.sendRealtimeInput({
          audio: {
            data: msg.data,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
        break;
      }

      case 'user_interrupt_start': {
        clearAdvanceTimer();
        const interruptedTurnId = msg.playingTurnId ?? state.turnId;
        const partialSpoken =
          msg.spokenText?.trim() || currentTurnText[state.activeHost].trim();
        if (partialSpoken) {
          lastFinalUtterance = partialSpoken;
        }
        currentTurnText[state.activeHost] = '';
        currentInputTranscript = '';
        state = triggerUserInterruptState(state);
        lastTurnWasUserIntervention = true;

        sendJson(clientWs, {
          type: 'interrupted',
          interruptedTurnId,
          reason: 'user_barge_in',
        });
        sendJson(clientWs, {
          type: 'phase',
          phase: state.phase,
          activeHost: state.activeHost,
          turnId: state.turnId,
        });
        break;
      }

      case 'user_text_interrupt': {
        if (!config || !msg.text.trim()) return;
        clearAdvanceTimer();
        const userText = msg.text.trim();
        const interruptedTurnId = msg.playingTurnId ?? state.turnId;

        currentTurnText[state.activeHost] = '';
        turnHasAudio = false;
        state = triggerUserInterruptState(state, userText);
        state = enterAnsweringUserState(state);
        lastTurnWasUserIntervention = true;

        sendJson(clientWs, {
          type: 'interrupted',
          interruptedTurnId,
          reason: 'user_text',
        });
        sendJson(clientWs, {
          type: 'transcript',
          isDelta: false,
          entry: {
            id: `user-text-${state.turnId}`,
            turnId: state.turnId,
            speaker: 'user',
            speakerName: 'شما',
            text: userText,
            timestamp: nowTimeLabel(),
          },
        });
        sendJson(clientWs, {
          type: 'phase',
          phase: state.phase,
          activeHost: state.activeHost,
          turnId: state.turnId,
        });

        const respondingHost = state.activeHost;
        const hostProfile =
          respondingHost === 'host1' ? config.host1 : config.host2;
        const partnerProfile =
          respondingHost === 'host1' ? config.host2 : config.host1;
        const session = sessions[respondingHost];

        if (session) {
          session.sendClientContent({
            turns: [
              {
                role: 'user',
                parts: [
                  {
                    text: buildTextInterruptPrompt({
                      respondingHostName: hostProfile.name,
                      partnerName: partnerProfile.name,
                      userText,
                    }),
                  },
                ],
              },
            ],
            turnComplete: true,
          });
        }
        break;
      }

      case 'turn_playback_ended': {
        if (msg.turnId === state.turnId) {
          clearAdvanceTimer();
          triggerNextHostTurn();
        }
        break;
      }

      case 'resume_dialogue': {
        clearAdvanceTimer();
        if (state.phase === 'listening_user') {
          state = enterAnsweringUserState(state);
        }
        triggerNextHostTurn();
        break;
      }

      case 'pause': {
        clearAdvanceTimer();
        state = pausePodcastState(state);
        sendJson(clientWs, {
          type: 'phase',
          phase: state.phase,
          activeHost: state.activeHost,
          turnId: state.turnId,
        });
        break;
      }

      case 'resume': {
        if (!config || state.phase !== 'paused') return;
        state = resumePodcastState(state);
        const nextSession = sessions[state.activeHost];
        const nextProfile =
          state.activeHost === 'host1' ? config.host1 : config.host2;
        const prevProfile =
          state.activeHost === 'host1' ? config.host2 : config.host1;

        currentTurnText[state.activeHost] = '';
        turnHasAudio = false;
        sendJson(clientWs, {
          type: 'phase',
          phase: state.phase,
          activeHost: state.activeHost,
          turnId: state.turnId,
        });

        if (nextSession) {
          nextSession.sendClientContent({
            turns: [
              {
                role: 'user',
                parts: [
                  {
                    text: buildRelayTurnPrompt({
                      nextHostName: nextProfile.name,
                      previousSpeakerName:
                        lastSpeakerName || prevProfile.name,
                      previousUtterance:
                        lastFinalUtterance ||
                        'به ادامه بحث درباره منابع بپردازیم.',
                      currentDirection: state.currentDirection,
                      afterUserIntervention: false,
                    }),
                  },
                ],
              },
            ],
            turnComplete: true,
          });
        }
        break;
      }

      case 'stop': {
        cleanupSessions();
        state = createInitialOrchestratorState();
        sendJson(clientWs, {
          type: 'phase',
          phase: 'idle',
          activeHost: 'host1',
          turnId: 0,
        });
        break;
      }
    }
  });

  clientWs.on('close', () => {
    closed = true;
    cleanupSessions();
  });
}

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    handle(req, res);
  });

  const wss = new WebSocketServer({ noServer: true });
  wss.on('connection', handleLiveWebSocket);

  const nextUpgradeHandler = app.getUpgradeHandler();

  server.on('upgrade', (req, socket, head) => {
    const { pathname } = new URL(req.url || '/', `http://localhost:${port}`);
    if (pathname === '/api/live-ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else if (nextUpgradeHandler) {
      nextUpgradeHandler(req, socket, head);
    } else {
      socket.destroy();
    }
  });

  server.listen(port, () => {
    console.log(`> Live Notebook server listening on http://localhost:${port}`);
  });
});
