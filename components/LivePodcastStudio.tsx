'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Hand,
  Mic,
  MicOff,
  Pause,
  Play,
  Radio,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useLivePodcast } from '@/hooks/useLivePodcast';
import {
  DEFAULT_HOST_1,
  DEFAULT_HOST_2,
  formatSourcesForContext,
} from '@/lib/podcast-orchestrator';
import type {
  HostProfile,
  NotebookSource,
  PodcastTone,
  StudioPhase,
  VoiceOption,
} from '@/lib/types';

interface LivePodcastStudioProps {
  notebookTitle: string;
  sources: NotebookSource[];
  settingsOpen: boolean;
  onCloseSettings: () => void;
}

function getPhaseLabel(
  phase: StudioPhase,
  host1Name: string,
  host2Name: string
): string {
  switch (phase) {
    case 'connecting':
      return 'در حال اتصال دو مجری به Gemini 4 Live...';
    case 'host1_speaking':
      return `در حال گفتگو: ${host1Name}`;
    case 'host2_speaking':
      return `در حال گفتگو: ${host2Name}`;
    case 'listening_user':
      return 'گوش‌به‌زنگ صدای شما — صحبت کنید تا بحث هدایت شود';
    case 'answering_user':
      return 'پاسخ مستقیم به پرسش شما...';
    case 'paused':
      return 'پادکست موقتاً متوقف شده است';
    case 'error':
      return 'خطا در اتصال استودیو';
    case 'idle':
    default:
      return 'آماده شروع پادکست دونفره زنده فارسی';
  }
}

export function LivePodcastStudio({
  notebookTitle,
  sources,
  settingsOpen,
  onCloseSettings,
}: LivePodcastStudioProps) {
  const {
    phase,
    activeHost,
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
  } = useLivePodcast();

  const [tone, setTone] = useState<PodcastTone>('friendly');
  const [focusTopic, setFocusTopic] = useState('');
  const [steerInput, setSteerInput] = useState('');
  const [host1, setHost1] = useState<HostProfile>(DEFAULT_HOST_1);
  const [host2, setHost2] = useState<HostProfile>(DEFAULT_HOST_2);
  const [voices, setVoices] = useState<VoiceOption[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const transcriptScrollRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<StudioPhase>(phase);
  const activeHostRef = useRef(activeHost);
  const activeSources = sources.filter((s) => s.selected);
  const isLive = phase !== 'idle' && phase !== 'error';

  useEffect(() => {
    phaseRef.current = phase;
    activeHostRef.current = activeHost;
  }, [activeHost, phase]);

  useEffect(() => {
    fetch('/api/voices')
      .then((r) => r.json())
      .then((data: { voices?: VoiceOption[] }) => {
        if (Array.isArray(data.voices)) {
          setVoices(data.voices);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (transcriptScrollRef.current) {
      transcriptScrollRef.current.scrollTop =
        transcriptScrollRef.current.scrollHeight;
    }
  }, [transcript]);

  // Spacebar shortcut for instant voice barge-in while live (when not typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        isLive &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        interruptAndSpeak();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [interruptAndSpeak, isLive]);

  // Reactive Studio Waveform Canvas (single rAF loop when live, static idle render)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let tick = 0;

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const barCount = 34;
      const gap = 4;
      const barW = (w - gap * (barCount - 1)) / barCount;
      const curPhase = phaseRef.current;
      const isUser = curPhase === 'listening_user';
      const outLevel = sampleOutputLevel();
      const energy = isUser
        ? Math.max(0.18, micLevelRef.current)
        : isLive && curPhase !== 'paused' && curPhase !== 'connecting'
        ? Math.max(0.14, outLevel)
        : 0.04;

      const color = isUser
        ? '#34D399'
        : activeHostRef.current === 'host1'
        ? '#A8C7FA'
        : '#FBBF24';

      for (let i = 0; i < barCount; i++) {
        const wave =
          0.45 +
          0.55 *
            Math.abs(
              Math.sin(tick + i * 0.42) * Math.cos(tick * 0.6 + i * 0.18)
            );
        const barH = Math.max(4, Math.min(h - 6, h * energy * wave * 1.15));
        const x = i * (barW + gap);
        const y = (h - barH) / 2;

        ctx.fillStyle = isLive ? color : 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 3);
        ctx.fill();
      }
    };

    drawFrame();
    if (!isLive) return;

    let lastFrame = 0;
    const render = (now: number) => {
      if (now - lastFrame >= 33) {
        lastFrame = now;
        tick += 0.12;
        drawFrame();
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [isLive, micLevelRef, sampleOutputLevel]);

  const handleStart = () => {
    const sourcesText = formatSourcesForContext(activeSources, 24000);
    startPodcast(
      {
        notebookTitle,
        sourcesText,
        tone,
        focusTopic,
        host1,
        host2,
      },
      true
    );
  };

  const handleSteerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!steerInput.trim()) return;
    sendTextInterrupt(steerInput.trim());
    setSteerInput('');
  };

  return (
    <section
      aria-label="استودیوی پادکست زنده تعاملی"
      data-studio-phase={phase}
      className="h-full flex flex-col bg-[#1E1F20] border border-white/10 rounded-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Radio
            className={`w-4 h-4 shrink-0 ${
              isLive ? 'text-emerald-400' : 'text-[#A8C7FA]'
            }`}
          />
          <h2 className="text-sm font-semibold text-[#E3E3E3] truncate">
            استودیوی پادکست زنده
          </h2>
        </div>

        <span className="text-xs text-[#9AA0A6] whitespace-nowrap shrink-0">
          Gemini 4 Live
        </span>
      </div>

      {/* Main Studio Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Status & Waveform Card */}
        <div className="rounded-xl bg-[#131314] border border-white/10 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#E3E3E3]">
              {getPhaseLabel(phase, host1.name, host2.name)}
            </span>
            {isLive ? (
              <span className="text-emerald-400 font-medium inline-flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                زنده
              </span>
            ) : null}
          </div>

          {/* Dual Host Stage */}
          <div className="grid grid-cols-2 gap-2.5">
            <div
              className={`rounded-xl p-3 border transition-colors ${
                isLive &&
                activeHost === 'host1' &&
                phase !== 'listening_user' &&
                phase !== 'paused'
                  ? 'bg-[#2A56C6]/20 border-[#A8C7FA]'
                  : 'bg-[#1E1F20] border-white/5'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-sm font-semibold text-[#E3E3E3]">
                  {host1.name}
                </span>
                <Volume2
                  className={`w-3.5 h-3.5 ${
                    isLive && activeHost === 'host1'
                      ? 'text-[#A8C7FA]'
                      : 'text-[#75787B]'
                  }`}
                />
              </div>
              <p className="mt-1 text-xs text-[#9AA0A6] truncate">
                {host1.roleLabel}
              </p>
            </div>

            <div
              className={`rounded-xl p-3 border transition-colors ${
                isLive &&
                activeHost === 'host2' &&
                phase !== 'listening_user' &&
                phase !== 'paused'
                  ? 'bg-amber-500/15 border-amber-300/70'
                  : 'bg-[#1E1F20] border-white/5'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-sm font-semibold text-[#E3E3E3]">
                  {host2.name}
                </span>
                <Volume2
                  className={`w-3.5 h-3.5 ${
                    isLive && activeHost === 'host2'
                      ? 'text-amber-300'
                      : 'text-[#75787B]'
                  }`}
                />
              </div>
              <p className="mt-1 text-xs text-[#9AA0A6] truncate">
                {host2.roleLabel}
              </p>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={340}
            height={52}
            data-testid="live-waveform"
            aria-label="نمودار صوتی زنده پادکست"
            className="w-full h-[52px] block rounded-lg bg-[#191A1C]"
          />

          {/* Pre-start Tone & Focus Controls OR Live Barge-In Controls */}
          {!isLive ? (
            <div className="space-y-3 pt-1">
              <div
                role="group"
                aria-label="سبک پادکست"
                className="flex items-center gap-1 p-1 bg-[#1E1F20] border border-white/10 rounded-lg"
              >
                {(
                  [
                    ['friendly', 'صمیمی'],
                    ['debate', 'مناظره'],
                    ['educational', 'آموزشی'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTone(key)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      tone === key
                        ? 'bg-[#282A2C] text-white'
                        : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={focusTopic}
                onChange={(e) => setFocusTopic(e.target.value)}
                placeholder="جهت‌دهی اولیه بحث (اختیاری)..."
                aria-label="جهت‌دهی اولیه بحث"
                className="w-full h-10 px-3 rounded-xl bg-[#1E1F20] border border-white/10 text-xs text-[#E3E3E3] placeholder:text-[#75787B] focus:outline-none focus:border-[#A8C7FA]"
              />

              <button
                type="button"
                onClick={handleStart}
                disabled={activeSources.length === 0}
                className="w-full h-11 px-4 rounded-full bg-[#2A56C6] hover:bg-[#3563D8] disabled:opacity-45 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>شروع پادکست زنده دونفره</span>
              </button>

              {activeSources.length === 0 ? (
                <p className="text-xs text-amber-300 text-center">
                  برای شروع پادکست، حداقل یک منبع را در ستون منابع فعال کنید.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {/* Primary Interruption / Join Call Action */}
              <button
                type="button"
                onClick={interruptAndSpeak}
                className={`w-full h-12 px-4 rounded-full font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                  phase === 'listening_user'
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-[#2A56C6] hover:bg-[#3563D8] text-white'
                }`}
              >
                <Hand className="w-4 h-4" />
                <span>
                  {phase === 'listening_user'
                    ? 'الان صحبت کنید — در حال شنیدن صدای شما'
                    : 'پرش وسط حرف و گفتگو با مجریان'}
                </span>
              </button>

              {/* Secondary Playback & Mic Bar */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleMicrophone}
                  aria-label={
                    micEnabled ? 'خاموش کردن میکروفون' : 'روشن کردن میکروفون'
                  }
                  className={`flex-1 h-10 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                    micEnabled
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-[#1E1F20] border-white/10 text-[#C4C7C5] hover:text-white'
                  }`}
                >
                  {micEnabled ? (
                    <Mic className="w-4 h-4" />
                  ) : (
                    <MicOff className="w-4 h-4" />
                  )}
                  <span>{micEnabled ? 'میکروفون روشن' : 'میکروفون خاموش'}</span>
                </button>

                <button
                  type="button"
                  onClick={togglePause}
                  aria-label={phase === 'paused' ? 'ادامه پخش' : 'توقف موقت'}
                  className="h-10 px-3.5 rounded-xl bg-[#1E1F20] hover:bg-[#282A2C] border border-white/10 text-xs text-[#E3E3E3] inline-flex items-center gap-1.5"
                >
                  {phase === 'paused' ? (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>ادامه</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>مکث</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={stopPodcast}
                  aria-label="پایان پادکست"
                  className="h-10 px-3.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs text-red-200 inline-flex items-center gap-1.5"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>پایان</span>
                </button>
              </div>

              {phase === 'listening_user' ? (
                <button
                  type="button"
                  onClick={resumeDialogue}
                  className="w-full h-9 rounded-xl bg-[#282A2C] hover:bg-[#333639] text-xs text-[#A8C7FA] transition-colors"
                >
                  اتمام صحبت من و ادامه بحث دونفره مجریان
                </button>
              ) : null}

              {/* Live Mic RMS Meter */}
              {micEnabled ? (
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-[#1E1F20] overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-transform duration-75 origin-right"
                      style={{
                        transform: `scaleX(${Math.max(0.03, micLevel)})`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#9AA0A6]">
                    می‌توانید مستقیم صحبت کنید یا کلید Space را برای قطع فوری
                    بزنید.
                  </p>
                </div>
              ) : null}
            </div>
          )}

          {micError ? (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              {micError}
            </div>
          ) : null}

          {error ? (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200">
              {error}
            </div>
          ) : null}
        </div>

        {/* Live Text Interruption / Direction Input (available whenever live) */}
        {isLive ? (
          <form onSubmit={handleSteerSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={steerInput}
              onChange={(e) => setSteerInput(e.target.value)}
              placeholder="پیام متنی وسط بحث یا تغییر مسیر گفتگو..."
              aria-label="پیام متنی برای تغییر مسیر بحث"
              className="flex-1 h-10 px-3.5 rounded-full bg-[#131314] border border-white/10 text-xs text-[#E3E3E3] placeholder:text-[#75787B] focus:outline-none focus:border-[#A8C7FA]"
            />
            <button
              type="submit"
              disabled={!steerInput.trim()}
              aria-label="ارسال و هدایت بحث"
              className="w-10 h-10 rounded-full bg-[#282A2C] hover:bg-[#2A56C6] disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        ) : null}

        {/* Live Transcript Feed */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[#9AA0A6]">
            <span>متن زنده گفتگو</span>
            <span className="tabular-nums">{transcript.length} نوبت</span>
          </div>

          <div
            ref={transcriptScrollRef}
            className="rounded-xl bg-[#131314] border border-white/10 p-3 min-h-[180px] max-h-[300px] overflow-y-auto space-y-3"
          >
            {transcript.length === 0 ? (
              <p className="text-xs text-[#75787B] text-center py-8 leading-relaxed">
                با شروع پادکست، متن هم‌زمان صحبت‌های {host1.name}، {host2.name}{' '}
                و مداخلات صوتی شما اینجا نمایش داده می‌شود.
              </p>
            ) : (
              transcript.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl p-2.5 text-xs leading-relaxed ${
                    item.speaker === 'user'
                      ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-100'
                      : item.speaker === 'host1'
                      ? 'bg-[#1E1F20] border border-white/5 text-[#E3E3E3]'
                      : 'bg-[#1A1B1D] border border-white/5 text-[#E3E3E3]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`font-semibold ${
                        item.speaker === 'user'
                          ? 'text-emerald-300'
                          : item.speaker === 'host1'
                          ? 'text-[#A8C7FA]'
                          : 'text-amber-300'
                      }`}
                    >
                      {item.speakerName}
                      {item.interrupted ? ' · (متوقف با ورود شما)' : ''}
                    </span>
                    <span className="text-[11px] text-[#75787B] tabular-nums">
                      {item.timestamp}
                    </span>
                  </div>
                  <p>{item.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Host & Voice Settings Modal */}
      {settingsOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تنظیمات صدا و مجریان پادکست"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#1E1F20] border border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#E3E3E3]">
                تنظیمات مجریان و صدای Gemini 4 Live
              </h3>
              <button
                type="button"
                onClick={onCloseSettings}
                aria-label="بستن تنظیمات"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#9AA0A6] hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-2 p-3.5 rounded-xl bg-[#131314] border border-white/10">
                <label className="block text-xs text-[#A8C7FA] font-medium">
                  مجری اول (میزبان)
                </label>
                <input
                  type="text"
                  value={host1.name}
                  onChange={(e) =>
                    setHost1((prev) => ({ ...prev, name: e.target.value }))
                  }
                  aria-label="نام مجری اول"
                  className="w-full h-9 px-3 rounded-lg bg-[#1E1F20] border border-white/10 text-sm text-[#E3E3E3]"
                />
                <select
                  value={host1.voiceName}
                  onChange={(e) =>
                    setHost1((prev) => ({ ...prev, voiceName: e.target.value }))
                  }
                  aria-label="صدای مجری اول"
                  className="w-full h-9 px-3 rounded-lg bg-[#1E1F20] border border-white/10 text-xs text-[#E3E3E3]"
                >
                  {(voices.length > 0
                    ? voices
                    : [{ id: 'Zephyr', display_name: 'Zephyr' }]
                  ).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.display_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 p-3.5 rounded-xl bg-[#131314] border border-white/10">
                <label className="block text-xs text-amber-300 font-medium">
                  مجری دوم (تحلیل‌گر)
                </label>
                <input
                  type="text"
                  value={host2.name}
                  onChange={(e) =>
                    setHost2((prev) => ({ ...prev, name: e.target.value }))
                  }
                  aria-label="نام مجری دوم"
                  className="w-full h-9 px-3 rounded-lg bg-[#1E1F20] border border-white/10 text-sm text-[#E3E3E3]"
                />
                <select
                  value={host2.voiceName}
                  onChange={(e) =>
                    setHost2((prev) => ({ ...prev, voiceName: e.target.value }))
                  }
                  aria-label="صدای مجری دوم"
                  className="w-full h-9 px-3 rounded-lg bg-[#1E1F20] border border-white/10 text-xs text-[#E3E3E3]"
                >
                  {(voices.length > 0
                    ? voices
                    : [{ id: 'Puck', display_name: 'Puck' }]
                  ).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.display_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onCloseSettings}
                className="h-10 px-5 rounded-xl bg-[#2A56C6] hover:bg-[#3563D8] text-white text-sm font-medium"
              >
                ذخیره تنظیمات
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
