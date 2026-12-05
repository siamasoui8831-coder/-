'use client';

import { useState } from 'react';
import { BookOpen, Mic, Search, Trash2 } from 'lucide-react';
import {
  filterAndSortNotebooks,
  formatRelativePersianDate,
} from '@/lib/notebooks-store';
import type { Notebook } from '@/lib/types';

interface HomeDashboardProps {
  notebooks: Notebook[];
  searchQuery: string;
  createModalOpen: boolean;
  onCloseCreateModal: () => void;
  onSearchChange: (q: string) => void;
  onOpenNotebook: (id: string) => void;
  onCreateNotebook: (title: string, emoji: string) => void;
  onDeleteNotebook: (id: string) => void;
}

const EMOJI_CHOICES = ['📓', '🎙️', '🧠', '⚡', '📚', '🔬', '💡', '🌐'];

export function HomeDashboard({
  notebooks,
  searchQuery,
  createModalOpen,
  onCloseCreateModal,
  onSearchChange,
  onOpenNotebook,
  onCreateNotebook,
  onDeleteNotebook,
}: HomeDashboardProps) {
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'sources'>('recent');
  const [newTitle, setNewTitle] = useState('');
  const [newEmoji, setNewEmoji] = useState('🎙️');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const visibleNotebooks = filterAndSortNotebooks(
    notebooks,
    searchQuery,
    sortBy
  );

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateNotebook(newTitle.trim(), newEmoji);
    setNewTitle('');
    onCloseCreateModal();
  };

  return (
    <main className="max-w-6xl mx-auto px-4 md:px-8 py-8 md:py-12">
      {/* Warm NotebookLM Persian Welcome Hero */}
      <section className="mb-10">
        <h1 className="text-4xl md:text-5xl font-semibold text-[#E3E3E3] tracking-tight leading-tight">
          خوش آمدید
        </h1>
        <p className="mt-3 text-sm md:text-base text-[#9AA0A6] max-w-2xl leading-relaxed">
          منابع خود را اضافه کنید، پادکست دونفره زنده فارسی بشنوید و هر لحظه
          با صدای خودتان وسط بحث بپرید، سوال بپرسید و مسیر گفتگو را تغییر دهید.
        </p>
      </section>

      {/* Mobile search bar */}
      <div className="sm:hidden mb-6">
        <div className="relative">
          <Search className="w-4 h-4 text-[#9AA0A6] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جستجو در دفترهای یادداشت..."
            aria-label="جستجو در دفترهای یادداشت"
            className="w-full h-11 bg-[#1E1F20] border border-white/10 rounded-full pr-10 pl-4 text-sm text-[#E3E3E3] placeholder:text-[#9AA0A6] focus:outline-none focus:border-[#A8C7FA]"
          />
        </div>
      </div>

      {/* Inline Create Notebook Modal */}
      {createModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ایجاد دفترچه جدید"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-md bg-[#1E1F20] border border-white/10 rounded-2xl p-6 space-y-5"
          >
            <h2 className="text-lg font-semibold text-[#E3E3E3]">
              ایجاد دفترچه یادداشت جدید
            </h2>

            <div className="space-y-2">
              <label
                htmlFor="new-notebook-title"
                className="block text-xs text-[#C4C7C5]"
              >
                عنوان دفترچه
              </label>
              <input
                id="new-notebook-title"
                type="text"
                autoFocus
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="مثلاً: تحلیل بازار انرژی پاک یا خلاصه کتاب عادت‌های اتمی"
                className="w-full h-11 px-3.5 rounded-xl bg-[#131314] border border-white/10 text-sm text-[#E3E3E3] placeholder:text-[#75787B] focus:outline-none focus:border-[#A8C7FA]"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs text-[#C4C7C5]">نماد دفترچه</span>
              <div className="flex flex-wrap gap-2">
                {EMOJI_CHOICES.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setNewEmoji(em)}
                    aria-label={`انتخاب نماد ${em}`}
                    className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center transition-colors ${
                      newEmoji === em
                        ? 'bg-[#2A56C6]/30 border border-[#A8C7FA]'
                        : 'bg-[#131314] border border-white/10 hover:bg-[#282A2C]'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseCreateModal}
                className="h-10 px-4 rounded-xl text-sm text-[#C4C7C5] hover:bg-white/5 transition-colors"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#2A56C6] hover:bg-[#3563D8] text-white text-sm font-medium transition-colors"
              >
                ساخت دفترچه
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Section Bar: دفترهای یادداشت من + Sort Segmented Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-6 border-b border-white/10">
        <h2 className="text-lg font-medium text-[#E3E3E3]">
          دفترهای یادداشت من
        </h2>

        <div
          role="group"
          aria-label="مرتب‌سازی دفترها"
          className="flex items-center gap-1 p-1 bg-[#1E1F20] border border-white/10 rounded-lg"
        >
          {(
            [
              ['recent', 'اخیر'],
              ['sources', 'پرمحتواترین'],
              ['title', 'الفبایی'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSortBy(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                sortBy === key
                  ? 'bg-[#282A2C] text-white'
                  : 'text-[#9AA0A6] hover:text-[#E3E3E3]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Notebooks Grid */}
      {visibleNotebooks.length === 0 ? (
        <div className="rounded-2xl bg-[#1E1F20] border border-white/10 p-10 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-[#9AA0A6] mx-auto" />
          <p className="text-base font-medium text-[#E3E3E3]">
            دفترچه‌ای با این مشخصات پیدا نشد
          </p>
          <p className="text-sm text-[#9AA0A6]">
            عبارت جستجو را تغییر دهید یا یک دفترچه تازه بسازید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleNotebooks.map((nb) => {
            const activeSourceCount = nb.sources.filter((s) => s.selected).length;
            const isConfirmingDelete = pendingDeleteId === nb.id;

            return (
              <div
                key={nb.id}
                className="group rounded-2xl bg-[#1E1F20] hover:bg-[#252729] border border-white/10 p-5 flex flex-col justify-between gap-5 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenNotebook(nb.id)}
                    className="flex items-start gap-3 text-right flex-1 min-w-0"
                  >
                    <span className="w-11 h-11 rounded-xl bg-[#282A2C] flex items-center justify-center text-2xl shrink-0">
                      {nb.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-semibold text-[#E3E3E3] group-hover:text-[#A8C7FA] transition-colors line-clamp-2 leading-snug">
                        {nb.title}
                      </h3>
                      <div className="mt-2 flex items-center gap-2 text-xs text-[#9AA0A6] tabular-nums">
                        <span>{activeSourceCount} منبع</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativePersianDate(nb.updatedAt)}</span>
                      </div>
                    </div>
                  </button>

                  {isConfirmingDelete ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteNotebook(nb.id);
                          setPendingDeleteId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-red-500/20 text-red-300 text-xs hover:bg-red-500/30 transition-colors"
                      >
                        حذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="px-2 py-1 rounded-lg text-xs text-[#9AA0A6] hover:text-white"
                      >
                        لغو
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(nb.id)}
                      aria-label={`حذف دفترچه ${nb.title}`}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9AA0A6] hover:text-red-300 hover:bg-white/5 opacity-70 group-hover:opacity-100 transition-all shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-3">
                  <span className="text-xs text-[#9AA0A6] truncate">
                    {nb.sources[0]?.title || 'آماده افزودن منبع'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenNotebook(nb.id)}
                    className="h-9 px-3.5 rounded-full bg-[#282A2C] hover:bg-[#2A56C6] text-xs font-medium text-[#E3E3E3] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>ورود به استودیو</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
