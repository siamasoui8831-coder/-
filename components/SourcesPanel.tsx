'use client';

import { useState } from 'react';
import {
  CheckSquare,
  FileText,
  Globe,
  Plus,
  Square,
  StickyNote,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { NotebookSource, SourceType } from '@/lib/types';

interface SourcesPanelProps {
  sources: NotebookSource[];
  onAddSource: (params: {
    title: string;
    content: string;
    type: SourceType;
    url?: string;
  }) => void;
  onToggleSource: (id: string) => void;
  onToggleAll: (selected: boolean) => void;
  onRemoveSource: (id: string) => void;
}

export function SourcesPanel({
  sources,
  onAddSource,
  onToggleSource,
  onToggleAll,
  onRemoveSource,
}: SourcesPanelProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [tab, setTab] = useState<'text' | 'file' | 'url'>('text');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [previewSource, setPreviewSource] = useState<NotebookSource | null>(
    null
  );

  const selectedCount = sources.filter((s) => s.selected).length;
  const allSelected = sources.length > 0 && selectedCount === sources.length;

  const resetModal = () => {
    setTitle('');
    setContent('');
    setUrlInput('');
    setExtractError(null);
    setLoading(false);
    setModalOpen(false);
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    onAddSource({
      title: title.trim() || 'متن یا یادداشت جدید',
      content: content.trim(),
      type: 'text',
    });
    resetModal();
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setLoading(true);
    setExtractError(null);

    try {
      const res = await fetch('/api/sources/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      const data = (await res.json()) as {
        title?: string;
        content?: string;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.content) {
        setExtractError(data.error || 'استخراج متن لینک ناموفق بود.');
        return;
      }
      onAddSource({
        title: title.trim() || data.title || 'صفحه وب',
        content: data.content,
        type: 'url',
        url: data.url,
      });
      resetModal();
    } catch {
      setExtractError('ارتباط با سرور برای دریافت نشانی برقرار نشد.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setExtractError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/sources/extract', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as {
        title?: string;
        content?: string;
        error?: string;
      };
      if (!res.ok || !data.content) {
        setExtractError(data.error || 'استخراج محتوای فایل ناموفق بود.');
        return;
      }
      onAddSource({
        title: title.trim() || data.title || file.name,
        content: data.content,
        type: 'file',
      });
      resetModal();
    } catch {
      setExtractError('خطا در ارسال یا پردازش فایل.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="منابع دفترچه"
      className="h-full flex flex-col bg-[#1E1F20] border border-white/10 rounded-2xl overflow-hidden"
    >
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-[#E3E3E3]">منابع</h2>
          <p className="text-xs text-[#9AA0A6] tabular-nums mt-0.5">
            {selectedCount} از {sources.length} منبع فعال
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="h-9 px-3.5 rounded-full bg-[#282A2C] hover:bg-[#333639] border border-white/10 text-xs font-medium text-[#E3E3E3] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>افزودن منبع</span>
        </button>
      </div>

      {sources.length > 0 ? (
        <div className="px-4 py-2 border-b border-white/5 flex items-center justify-between text-xs text-[#9AA0A6] shrink-0">
          <button
            type="button"
            onClick={() => onToggleAll(!allSelected)}
            className="inline-flex items-center gap-2 hover:text-[#E3E3E3] transition-colors py-1"
          >
            {allSelected ? (
              <CheckSquare className="w-4 h-4 text-[#A8C7FA]" />
            ) : (
              <Square className="w-4 h-4" />
            )}
            <span>انتخاب همه منابع</span>
          </button>
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {sources.length === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-6 space-y-3">
            <FileText className="w-8 h-8 text-[#9AA0A6]" />
            <p className="text-sm font-medium text-[#E3E3E3]">
              هنوز منبعی اضافه نشده است
            </p>
            <p className="text-xs text-[#9AA0A6] leading-relaxed">
              مقاله، یادداشت، فایل PDF یا لینک وب‌سایت اضافه کنید تا گفتگو و
              پادکست بر اساس آن ساخته شود.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="h-9 px-4 rounded-full bg-[#2A56C6] hover:bg-[#3563D8] text-xs font-medium text-white transition-colors"
            >
              افزودن اولین منبع
            </button>
          </div>
        ) : (
          sources.map((src) => {
            const Icon =
              src.type === 'url'
                ? Globe
                : src.type === 'note'
                ? StickyNote
                : FileText;

            return (
              <div
                key={src.id}
                className={`group rounded-xl p-3 border transition-colors flex items-start gap-2.5 ${
                  src.selected
                    ? 'bg-[#252729] border-white/10'
                    : 'bg-[#171819] border-white/5 opacity-70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleSource(src.id)}
                  aria-label={`${src.selected ? 'غیرفعال کردن' : 'فعال کردن'} منبع ${src.title}`}
                  className="mt-0.5 text-[#A8C7FA] shrink-0"
                >
                  {src.selected ? (
                    <CheckSquare className="w-4 h-4" />
                  ) : (
                    <Square className="w-4 h-4 text-[#9AA0A6]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewSource(src)}
                  className="flex-1 min-w-0 text-right"
                >
                  <div className="flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 text-[#9AA0A6] shrink-0" />
                    <span className="text-xs font-medium text-[#E3E3E3] truncate">
                      {src.title}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#9AA0A6] line-clamp-2 leading-relaxed">
                    {src.content}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveSource(src.id)}
                  aria-label={`حذف منبع ${src.title}`}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9AA0A6] hover:text-red-300 hover:bg-white/5 opacity-70 group-hover:opacity-100 transition-all shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Add Source Modal */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="افزودن منبع به دفترچه"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg bg-[#1E1F20] border border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#E3E3E3]">
                افزودن منبع جدید
              </h3>
              <button
                type="button"
                onClick={resetModal}
                aria-label="بستن پنجره افزودن منبع"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#9AA0A6] hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#131314] border border-white/10 rounded-xl">
              {(
                [
                  ['text', 'متن یا یادداشت'],
                  ['file', 'آپلود PDF یا متن'],
                  ['url', 'لینک وب‌سایت'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setTab(key);
                    setExtractError(null);
                  }}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    tab === key
                      ? 'bg-[#282A2C] text-white'
                      : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="source-title-input"
                className="block text-xs text-[#C4C7C5]"
              >
                عنوان منبع (اختیاری)
              </label>
              <input
                id="source-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: گزارش تحلیلی فصل چهارم"
                className="w-full h-10 px-3.5 rounded-xl bg-[#131314] border border-white/10 text-sm text-[#E3E3E3] placeholder:text-[#75787B] focus:outline-none focus:border-[#A8C7FA]"
              />
            </div>

            {extractError ? (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
                {extractError}
              </div>
            ) : null}

            {tab === 'text' ? (
              <form onSubmit={handleTextSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="source-content-input"
                    className="block text-xs text-[#C4C7C5]"
                  >
                    متن کامل منبع
                  </label>
                  <textarea
                    id="source-content-input"
                    required
                    rows={6}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="متن مقاله، خلاصه کتاب، صورت‌جلسه یا یادداشت‌های خود را اینجا جای‌گذاری کنید..."
                    className="w-full p-3.5 rounded-xl bg-[#131314] border border-white/10 text-sm text-[#E3E3E3] placeholder:text-[#75787B] focus:outline-none focus:border-[#A8C7FA] leading-relaxed"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetModal}
                    className="h-10 px-4 rounded-xl text-sm text-[#C4C7C5] hover:bg-white/5"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="h-10 px-5 rounded-xl bg-[#2A56C6] hover:bg-[#3563D8] text-white text-sm font-medium"
                  >
                    افزودن منبع
                  </button>
                </div>
              </form>
            ) : null}

            {tab === 'file' ? (
              <div className="space-y-4">
                <label className="flex flex-col items-center justify-center gap-2 p-8 rounded-xl border border-dashed border-white/20 bg-[#131314] hover:border-[#A8C7FA] transition-colors cursor-pointer text-center">
                  <Upload className="w-6 h-6 text-[#A8C7FA]" />
                  <span className="text-sm font-medium text-[#E3E3E3]">
                    {loading
                      ? 'در حال استخراج متن با هوش مصنوعی...'
                      : 'انتخاب فایل PDF، تصویر یا متن (.txt, .md)'}
                  </span>
                  <span className="text-xs text-[#9AA0A6]">
                    حداکثر ۱۰ مگابایت
                  </span>
                  <input
                    type="file"
                    accept=".txt,.md,.csv,.pdf,image/*"
                    disabled={loading}
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              </div>
            ) : null}

            {tab === 'url' ? (
              <form onSubmit={handleUrlSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="source-url-input"
                    className="block text-xs text-[#C4C7C5]"
                  >
                    نشانی اینترنتی صفحه
                  </label>
                  <input
                    id="source-url-input"
                    type="url"
                    required
                    dir="ltr"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/article"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#131314] border border-white/10 text-sm text-[#E3E3E3] placeholder:text-[#75787B] focus:outline-none focus:border-[#A8C7FA]"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetModal}
                    className="h-10 px-4 rounded-xl text-sm text-[#C4C7C5] hover:bg-white/5"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="h-10 px-5 rounded-xl bg-[#2A56C6] hover:bg-[#3563D8] disabled:opacity-50 text-white text-sm font-medium"
                  >
                    {loading ? 'در حال دریافت...' : 'دریافت و افزودن'}
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Source Preview Modal */}
      {previewSource ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewSource.title}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl max-h-[82vh] flex flex-col bg-[#1E1F20] border border-white/10 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-[#E3E3E3] truncate">
                {previewSource.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewSource(null)}
                aria-label="بستن پیش‌نمایش منبع"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#9AA0A6] hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto text-sm text-[#C4C7C5] whitespace-pre-wrap leading-7">
              {previewSource.content}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
