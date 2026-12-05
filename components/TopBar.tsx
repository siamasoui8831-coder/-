'use client';

import { ArrowRight, Plus, Search } from 'lucide-react';

interface TopBarProps {
  mode: 'home' | 'workspace';
  notebookTitle?: string;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onCreateNotebook?: () => void;
  onBackHome?: () => void;
  onOpenStudioSettings?: () => void;
}

export function TopBar({
  mode,
  notebookTitle,
  searchQuery = '',
  onSearchChange,
  onCreateNotebook,
  onBackHome,
  onOpenStudioSettings,
}: TopBarProps) {
  return (
    <header className="h-16 border-b border-white/10 bg-[#131314]/95 backdrop-blur-md px-4 md:px-6 flex items-center justify-between gap-4 md:gap-8 shrink-0">
      {/* Zone 1: Brand mark & wordmark (or Back + Notebook title in workspace) */}
      <div className="flex items-center gap-3 min-w-0">
        {mode === 'workspace' && onBackHome ? (
          <button
            type="button"
            onClick={onBackHome}
            aria-label="بازگشت به دفترهای یادداشت"
            className="h-10 w-10 rounded-full flex items-center justify-center text-[#C4C7C5] hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        ) : null}

        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            aria-hidden="true"
            viewBox="0 0 28 28"
            className="w-7 h-7 shrink-0 text-[#4C8DF6]"
            fill="none"
          >
            <path
              d="M4 19C4 13.477 8.477 9 14 9s10 4.477 10 10"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M8 19a6 6 0 0 1 12 0"
              stroke="#A8C7FA"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M12 19a2 2 0 0 1 4 0"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-base md:text-lg font-semibold text-[#E3E3E3] truncate whitespace-nowrap">
            {mode === 'workspace' && notebookTitle
              ? notebookTitle
              : 'نوت‌بوک زنده'}
          </span>
        </div>
      </div>

      {/* Zone 2: Center Search on Home OR concise section hint in Workspace */}
      {mode === 'home' && onSearchChange ? (
        <div className="hidden sm:flex items-center flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-[#9AA0A6] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="جستجو در دفترهای یادداشت و منابع..."
              aria-label="جستجو در دفترهای یادداشت"
              className="w-full h-10 bg-[#1E1F20] border border-white/10 rounded-full pr-10 pl-4 text-sm text-[#E3E3E3] placeholder:text-[#9AA0A6] focus:outline-none focus:border-[#A8C7FA] transition-colors"
            />
          </div>
        </div>
      ) : (
        <div className="hidden md:flex items-center gap-6 text-xs text-[#9AA0A6] whitespace-nowrap">
          <span>گفتگو و پادکست تعاملی با Gemini 4 Live</span>
        </div>
      )}

      {/* Zone 3: Single primary action */}
      <div className="flex items-center gap-3 shrink-0">
        {mode === 'home' && onCreateNotebook ? (
          <button
            type="button"
            onClick={onCreateNotebook}
            className="h-10 px-4 rounded-full bg-[#2A56C6] hover:bg-[#3563D8] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>دفترچه جدید</span>
          </button>
        ) : mode === 'workspace' && onOpenStudioSettings ? (
          <button
            type="button"
            onClick={onOpenStudioSettings}
            className="h-9 px-4 rounded-full bg-[#1E1F20] hover:bg-[#282A2C] border border-white/10 text-[#E3E3E3] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            تنظیمات صدا و مجریان
          </button>
        ) : null}
      </div>
    </header>
  );
}
