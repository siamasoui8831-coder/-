'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientWsMessage,
  HostId,
  PodcastConfig,
  ServerWsMessage,
  StudioPhase,
  TranscriptEntry,
} from '@/lib/types';

function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLen = binary.length;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(byteLen / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export function useLivePodcast() {
  const [phase, setPhase] = useState<StudioPhase>('idle');
  const [activeHost, setActiveHost] = useState<HostId>('host1');
  const [turnId, setTurnId] = useState<number>(0);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [micEnabled, setMicEnabled] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState<number>(0);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const playbackEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMicMeterUpdateRef = useRef<number>(0);
  const micLevelRef = useRef<number>(0);
  const outputLevelRef = useRef<number>(0);

  const phaseRef = useRef<StudioPhase>('idle');
  const turnIdRef = useRef<number>(0);
  const micEnabledRef = useRef<boolean>(false);
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  const lastBargeInSentAtRef = useRef<number>(0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    turnIdRef.current = turnId;
  }, [turnId]);

  useEffect(() => {
    micEnabledRef.current = micEnabled;
  }, [micEnabled]);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  const sendWs = useCallback((msg: ClientWsMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const flushPlayback = useCallback(() => {
    if (playbackEndTimerRef.current) {
      clearTimeout(playbackEndTimerRef.current);
      playbackEndTimerRef.current = null;
    }
    for (const src of activeSourcesRef.current) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    outputLevelRef.current = 0;
  }, []);

  const stopMicrophone = useCallback(() => {
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
        processorRef.current.onaudioprocess = null;
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      for (const track of micStreamRef.current.getTracks()) {
        track.stop();
      }
      micStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    micEnabledRef.current = false;
    micLevelRef.current = 0;
    setMicEnabled(false);
    setMicLevel(0);
  }, []);

  const startMicrophone = useCallback(async (): Promise<boolean> => {
    if (micStreamRef.current && inputCtxRef.current) {
      if (inputCtxRef.current.state === 'suspended') {
        await inputCtxRef.current.resume();
      }
      micEnabledRef.current = true;
      setMicEnabled(true);
      setMicError(null);
      return true;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setMicError(
        'مرورگر شما از دسترسی میکروفون پشتیبانی نمی‌کند. می‌توانید با پیام متنی وسط بحث بپرید.'
      );
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume();
      }
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      // Route through zero-gain node so local mic doesn't echo into speakers
      const muteGain = inputCtx.createGain();
      muteGain.gain.value = 0;

      source.connect(processor);
      processor.connect(muteGain);
      muteGain.connect(inputCtx.destination);

      processor.onaudioprocess = (event) => {
        if (!micEnabledRef.current) return;
        const samples = event.inputBuffer.getChannelData(0);

        let sumSq = 0;
        for (let i = 0; i < samples.length; i++) {
          sumSq += samples[i] * samples[i];
        }
        const rms = Math.sqrt(sumSq / samples.length);
        const level = Math.min(1, rms * 8);
        micLevelRef.current = level;

        const now = Date.now();
        if (now - lastMicMeterUpdateRef.current > 90) {
          lastMicMeterUpdateRef.current = now;
          setMicLevel(level);
        }

        // Immediate local barge-in detection if host audio is playing & user speaks clearly
        const isHostSpeaking =
          phaseRef.current === 'host1_speaking' ||
          phaseRef.current === 'host2_speaking';
        if (
          isHostSpeaking &&
          activeSourcesRef.current.size > 0 &&
          rms > 0.045 &&
          now - lastBargeInSentAtRef.current > 1400
        ) {
          lastBargeInSentAtRef.current = now;
          flushPlayback();
          const lastEntry = transcriptRef.current.find(
            (e) => e.turnId === turnIdRef.current
          );
          sendWs({
            type: 'user_interrupt_start',
            playingTurnId: turnIdRef.current,
            spokenText: lastEntry?.text,
          });
        }

        if (wsRef.current?.readyState === WebSocket.OPEN) {
          const b64 = float32ToPcm16Base64(samples);
          wsRef.current.send(JSON.stringify({ type: 'audio', data: b64 }));
        }
      };

      micStreamRef.current = stream;
      inputCtxRef.current = inputCtx;
      processorRef.current = processor;
      micEnabledRef.current = true;
      setMicEnabled(true);
      setMicError(null);
      return true;
    } catch {
      setMicError(
        'دسترسی به میکروفون داده نشد. می‌توانید همچنان با کادر متنی زیر وسط حرف مجری‌ها بپرید.'
      );
      micEnabledRef.current = false;
      setMicEnabled(false);
      return false;
    }
  }, [flushPlayback, sendWs]);

  const scheduleAudioChunk = useCallback(
    (base64Pcm: string, chunkTurnId: number) => {
      if (!outputCtxRef.current) {
        outputCtxRef.current = new AudioContext({ sampleRate: 24000 });
        const analyser = outputCtxRef.current.createAnalyser();
        analyser.fftSize = 256;
        analyser.connect(outputCtxRef.current.destination);
        analyserRef.current = analyser;
      }

      const ctx = outputCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const float32 = base64Pcm16ToFloat32(base64Pcm);
      if (float32.length === 0) return;

      const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
      audioBuffer.getChannelData(0).set(float32);

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      if (analyserRef.current) {
        src.connect(analyserRef.current);
      } else {
        src.connect(ctx.destination);
      }

      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
      nextStartTimeRef.current = startAt + audioBuffer.duration;

      if (playbackEndTimerRef.current) {
        clearTimeout(playbackEndTimerRef.current);
        playbackEndTimerRef.current = null;
      }

      activeSourcesRef.current.add(src);
      src.onended = () => {
        activeSourcesRef.current.delete(src);
        src.disconnect();
        if (activeSourcesRef.current.size === 0) {
          outputLevelRef.current = 0;
          playbackEndTimerRef.current = setTimeout(() => {
            if (
              activeSourcesRef.current.size === 0 &&
              turnIdRef.current === chunkTurnId &&
              phaseRef.current !== 'paused' &&
              phaseRef.current !== 'listening_user' &&
              phaseRef.current !== 'idle'
            ) {
              sendWs({ type: 'turn_playback_ended', turnId: chunkTurnId });
            }
          }, 180);
        }
      };

      src.start(startAt);
    },
    [sendWs]
  );

  const sampleOutputLevel = useCallback(() => {
    if (analyserRef.current && activeSourcesRef.current.size > 0) {
      const data = new Uint8Array(analyserRef.current.frequencyBinCount);
      analyserRef.current.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      outputLevelRef.current = Math.min(1, rms * 3.8);
    } else {
      outputLevelRef.current = outputLevelRef.current * 0.75;
    }
    return outputLevelRef.current;
  }, []);

  const stopPodcast = useCallback(() => {
    sendWs({ type: 'stop' });
    flushPlayback();
    stopMicrophone();
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
      analyserRef.current = null;
    }
    setPhase('idle');
  }, [flushPlayback, sendWs, stopMicrophone]);

  const startPodcast = useCallback(
    async (config: PodcastConfig, autoEnableMic = true) => {
      stopPodcast();
      setError(null);
      setMicError(null);
      setTranscript([]);
      setPhase('connecting');

      // Initialize 24kHz playback context on direct user gesture
      outputCtxRef.current = new AudioContext({ sampleRate: 24000 });
      const analyser = outputCtxRef.current.createAnalyser();
      analyser.fftSize = 256;
      analyser.connect(outputCtxRef.current.destination);
      analyserRef.current = analyser;
      if (outputCtxRef.current.state === 'suspended') {
        await outputCtxRef.current.resume();
      }

      if (autoEnableMic) {
        await startMicrophone();
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live-ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'init', config } satisfies ClientWsMessage));
      };

      ws.onmessage = (event) => {
        let msg: ServerWsMessage;
        try {
          msg = JSON.parse(event.data) as ServerWsMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'ready':
            setPhase(msg.phase);
            break;

          case 'phase':
            setPhase(msg.phase);
            setActiveHost(msg.activeHost);
            setTurnId(msg.turnId);
            break;

          case 'audio':
            if (
              msg.turnId === turnIdRef.current &&
              phaseRef.current !== 'paused'
            ) {
              scheduleAudioChunk(msg.data, msg.turnId);
            }
            break;

          case 'transcript':
            setTranscript((prev) => {
              const idx = prev.findIndex((item) => item.id === msg.entry.id);
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = msg.entry;
                return copy;
              }
              return [...prev, msg.entry];
            });
            break;

          case 'interrupted':
            flushPlayback();
            setTranscript((prev) =>
              prev.map((item) =>
                item.turnId === msg.interruptedTurnId &&
                item.speaker !== 'user'
                  ? { ...item, interrupted: true }
                  : item
              )
            );
            break;

          case 'error':
            setError(msg.message);
            setPhase('error');
            flushPlayback();
            break;
        }
      };

      ws.onerror = () => {
        setError('برقراری اتصال زنده با سرور صوتی ناموفق بود.');
        setPhase('error');
      };

      ws.onclose = () => {
        if (phaseRef.current !== 'idle' && phaseRef.current !== 'error') {
          setPhase('idle');
        }
      };
    },
    [flushPlayback, scheduleAudioChunk, startMicrophone, stopPodcast]
  );

  const toggleMicrophone = useCallback(async () => {
    if (micEnabledRef.current) {
      micEnabledRef.current = false;
      setMicEnabled(false);
      setMicLevel(0);
    } else {
      await startMicrophone();
    }
  }, [startMicrophone]);

  const interruptAndSpeak = useCallback(async () => {
    flushPlayback();
    await startMicrophone();
    const lastEntry = transcriptRef.current.find(
      (e) => e.turnId === turnIdRef.current
    );
    sendWs({
      type: 'user_interrupt_start',
      playingTurnId: turnIdRef.current,
      spokenText: lastEntry?.text,
    });
  }, [flushPlayback, sendWs, startMicrophone]);

  const sendTextInterrupt = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      flushPlayback();
      sendWs({
        type: 'user_text_interrupt',
        text: trimmed,
        playingTurnId: turnIdRef.current,
      });
    },
    [flushPlayback, sendWs]
  );

  const resumeDialogue = useCallback(() => {
    sendWs({ type: 'resume_dialogue' });
  }, [sendWs]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'paused') {
      sendWs({ type: 'resume' });
    } else if (phaseRef.current !== 'idle') {
      flushPlayback();
      sendWs({ type: 'pause' });
    }
  }, [flushPlayback, sendWs]);

  useEffect(() => {
    return () => {
      stopPodcast();
    };
  }, [stopPodcast]);

  return {
    phase,
    activeHost,
    turnId,
    transcript,
    micEnabled,
    micError,
    error,
    micLevel,
    micLevelRef,
    sampleOutputLevel,
    startPodcast,
    stopPodcast,
    toggleMicrophone,
    interruptAndSpeak,
    sendTextInterrupt,
    resumeDialogue,
    togglePause,
  };
}
