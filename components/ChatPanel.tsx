'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  RefreshCw,
  Send,
} from 'lucide-react';
import type { ChatMessage, NotebookGuide, NotebookSource } from '@/lib/types';

interface ChatPanelProps {
  notebookTitle: string;
  sources: NotebookSource[];
  messages: ChatMessage[];
  guide?: NotebookGuide;
  onAddMessage: (msg: ChatMessage) => void;
  onUpdateGuide: (guide: NotebookGuide) => void;
  onSaveAsNote: (title: string, content: string) => void;
}

function createChatMsg(params: {
  prefix: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: string[];
  error?: boolean;
}): ChatMessage {
  return {
    id: `${params.prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role: params.role,
    content: params.content,
    createdAt: new Date().toISOString(),
    citations: params.citations,
    error: params.error,
  };
}

function renderInlineBold(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return (
    <div className="space-y-2">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pr-1">
              <span className="text-[#A8C7FA] mt-1 shrink-0" aria-hidden="true">
                •
              </span>
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export function ChatPanel({
  notebookTitle,
  sources,
  messages,
  guide,
  onAddMessage,
  onUpdateGuide,
  onSaveAsNote,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [generatingGuide, setGeneratingGuide] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [savedMsgIds, setSavedMsgIds] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeSources = sources.filter((s) => s.selected);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const handleAsk = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || sending) return;

    const userMsg = createChatMsg({
      prefix: 'u',
      role: 'user',
      content: q,
    });
    onAddMessage(userMsg);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notebookTitle,
          question: q,
          sources: activeSources,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = (await res.json()) as {
        answer?: string;
        citations?: string[];
        error?: string;
      };

      if (!res.ok || !data.answer) {
        onAddMessage(
          createChatMsg({
            prefix: 'err',
            role: 'assistant',
            content: data.error || 'پاسخ‌گویی با خطا مواجه شد.',
            error: true,
          })
        );
        return;
      }

      onAddMessage(
        createChatMsg({
          prefix: 'a',
          role: 'assistant',
          content: data.answer,
          citations: data.citations,
        })
      );
    } catch {
      onAddMessage(
        createChatMsg({
          prefix: 'err',
          role: 'assistant',
          content: 'برقراری ارتباط با سرور پاسخ‌گو ناموفق بود.',
          error: true,
        })
      );
    } finally {
      setSending(false);
    }
  };

  const handleGenerateGuide = async () => {
    if (generatingGuide || activeSources.length === 0) return;
    setGeneratingGuide(true);
    setGuideError(null);

    try {
      const res = await fetch('/api/notebook-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notebookTitle,
          sources: activeSources,
        }),
      });
      const data = (await res.json()) as NotebookGuide & { error?: string };
      if (!res.ok || !data.summary) {
        setGuideError(data.error || 'ساخت خلاصه خودکار ناموفق بود.');
        return;
      }
      onUpdateGuide({
        summary: data.summary,
        keyTopics: data.keyTopics,
        suggestedQuestions: data.suggestedQuestions,
        generatedAt: data.generatedAt || new Date().toISOString(),
      });
    } catch {
      setGuideError('ارتباط با سرور برقرار نشد.');
    } finally {
      setGeneratingGuide(false);
    }
  };

  return (
    <section
      aria-label="گفتگو و راهنمای دفترچه"
      className="h-full flex flex-col bg-[#1E1F20] border border-white/10 rounded-2xl overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-[#E3E3E3]">
            گفتگو با منابع
          </h2>
          <p className="text-xs text-[#9AA0A6] tabular-nums mt-0.5">
            مبتنی بر {activeSources.length} منبع انتخاب‌شده
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateGuide}
          disabled={generatingGuide || activeSources.length === 0}
          className="h-9 px-3.5 rounded-full bg-[#282A2C] hover:bg-[#333639] disabled:opacity-45 border border-white/10 text-xs font-medium text-[#E3E3E3] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${generatingGuide ? 'animate-spin' : ''}`}
          />
          <span>{guide ? 'به‌روزرسانی خلاصه' : 'تولید خلاصه هوشمند'}</span>
        </button>
      </div>

      {/* Scrollable Summary + Chat Thread */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-6">
        {guideError ? (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
            {guideError}
          </div>
        ) : null}

        {guide ? (
          <div className="space-y-4 pb-5 border-b border-white/10">
            <div className="flex items-center gap-2 text-xs text-[#A8C7FA] font-medium">
              <BookOpen className="w-4 h-4" />
              <span>خلاصه و محورهای کلیدی دفترچه</span>
            </div>
            <p className="text-sm text-[#E3E3E3] leading-7">{guide.summary}</p>
            {guide.keyTopics.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-[#C4C7C5] list-disc pr-5">
                {guide.keyTopics.map((topic, idx) => (
                  <li key={idx}>{topic}</li>
                ))}
              </ul>
            ) : null}

            {guide.suggestedQuestions.length > 0 ? (
              <div className="pt-1 flex flex-wrap gap-2">
                {guide.suggestedQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={sending}
                    onClick={() => handleAsk(q)}
                    className="text-right px-3.5 py-2 rounded-xl bg-[#282A2C] hover:bg-[#333639] border border-white/10 text-xs text-[#E3E3E3] transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="pb-5 border-b border-white/10 space-y-2">
            <p className="text-sm text-[#C4C7C5] leading-relaxed">
              پرسش‌های خود را درباره منابع این دفترچه بپرسید یا از دکمه «تولید
              خلاصه هوشمند» برای استخراج نکات کلیدی استفاده کنید.
            </p>
          </div>
        )}

        {/* Messages */}
        <div className="space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-start' : 'items-stretch'
              }`}
            >
              {msg.role === 'user' ? (
                <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#2A56C6]/25 border border-[#4C8DF6]/30 px-4 py-3 text-sm text-[#E3E3E3] leading-relaxed">
                  {msg.content}
                </div>
              ) : (
                <div
                  className={`rounded-2xl px-4 py-3.5 text-sm leading-7 space-y-3 ${
                    msg.error
                      ? 'bg-red-500/10 border border-red-500/30 text-red-200'
                      : 'bg-[#171819] border border-white/5 text-[#E3E3E3]'
                  }`}
                >
                  <div>{renderFormattedText(msg.content)}</div>
                  {!msg.error ? (
                    <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9AA0A6]">
                      <span className="truncate">
                        {msg.citations && msg.citations.length > 0
                          ? `منابع: ${msg.citations.join(' · ')}`
                          : 'پاسخ مستند به منابع فعال'}
                      </span>
                      <button
                        type="button"
                        disabled={savedMsgIds.has(msg.id)}
                        onClick={() => {
                          onSaveAsNote(
                            `یادداشت گفتگو (${notebookTitle})`,
                            msg.content
                          );
                          setSavedMsgIds((prev) => new Set(prev).add(msg.id));
                        }}
                        className="inline-flex items-center gap-1.5 text-[#A8C7FA] hover:text-white disabled:text-[#9AA0A6] transition-colors shrink-0"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>
                          {savedMsgIds.has(msg.id)
                            ? 'به منابع اضافه شد'
                            : 'ذخیره در منابع'}
                        </span>
                      </button>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ))}

          {sending ? (
            <div className="rounded-2xl bg-[#171819] border border-white/5 px-4 py-3 text-xs text-[#9AA0A6]">
              در حال بررسی منابع و نگارش پاسخ...
            </div>
          ) : null}
        </div>
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk(input);
        }}
        className="p-3.5 border-t border-white/10 bg-[#18191A] shrink-0"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending || activeSources.length === 0}
            placeholder={
              activeSources.length === 0
                ? 'ابتدا یک منبع را فعال کنید...'
                : 'سوالی درباره منابع بپرسید...'
            }
            aria-label="پرسش از منابع دفترچه"
            className="flex-1 h-11 px-4 rounded-full bg-[#1E1F20] border border-white/10 text-sm text-[#E3E3E3] placeholder:text-[#75787B] focus:outline-none focus:border-[#A8C7FA] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={sending || !input.trim() || activeSources.length === 0}
            aria-label="ارسال پرسش"
            className="w-11 h-11 rounded-full bg-[#2A56C6] hover:bg-[#3563D8] disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </section>
  );
}
