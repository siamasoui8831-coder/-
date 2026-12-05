'use client';

import { useState } from 'react';
import { FileText, MessageSquare, Radio } from 'lucide-react';
import { ChatPanel } from './ChatPanel';
import { LivePodcastStudio } from './LivePodcastStudio';
import { SourcesPanel } from './SourcesPanel';
import type {
  ChatMessage,
  Notebook,
  NotebookGuide,
  SourceType,
} from '@/lib/types';

interface NotebookWorkspaceProps {
  notebook: Notebook;
  settingsOpen: boolean;
  onCloseSettings: () => void;
  onAddSource: (params: {
    title: string;
    content: string;
    type: SourceType;
    url?: string;
  }) => void;
  onToggleSource: (sourceId: string) => void;
  onToggleAllSources: (selected: boolean) => void;
  onRemoveSource: (sourceId: string) => void;
  onAddMessage: (msg: ChatMessage) => void;
  onUpdateGuide: (guide: NotebookGuide) => void;
}

export function NotebookWorkspace({
  notebook,
  settingsOpen,
  onCloseSettings,
  onAddSource,
  onToggleSource,
  onToggleAllSources,
  onRemoveSource,
  onAddMessage,
  onUpdateGuide,
}: NotebookWorkspaceProps) {
  const [mobileTab, setMobileTab] = useState<'sources' | 'chat' | 'studio'>(
    'studio'
  );

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-[#131314]">
      {/* Mobile / Tablet Panel Switcher */}
      <div
        role="tablist"
        aria-label="بخش‌های دفترچه"
        className="lg:hidden px-4 py-2 border-b border-white/10 bg-[#18191A] flex items-center gap-1.5 shrink-0"
      >
        {(
          [
            ['sources', 'منابع', FileText],
            ['chat', 'گفتگو', MessageSquare],
            ['studio', 'استودیو زنده', Radio],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={mobileTab === key}
            onClick={() => setMobileTab(key)}
            className={`flex-1 h-10 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              mobileTab === key
                ? 'bg-[#2A56C6] text-white'
                : 'bg-[#1E1F20] text-[#9AA0A6] hover:text-[#E3E3E3]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 3-Column NotebookLM Desktop Grid */}
      <main className="flex-1 min-h-0 p-3 md:p-4 lg:grid lg:grid-cols-[280px_minmax(0,1fr)_360px] xl:grid-cols-[300px_minmax(0,1fr)_390px] gap-4">
        <div
          className={`h-full min-h-0 ${
            mobileTab === 'sources' ? 'block' : 'hidden lg:block'
          }`}
        >
          <SourcesPanel
            sources={notebook.sources}
            onAddSource={onAddSource}
            onToggleSource={onToggleSource}
            onToggleAll={onToggleAllSources}
            onRemoveSource={onRemoveSource}
          />
        </div>

        <div
          className={`h-full min-h-0 ${
            mobileTab === 'chat' ? 'block' : 'hidden lg:block'
          }`}
        >
          <ChatPanel
            notebookTitle={notebook.title}
            sources={notebook.sources}
            messages={notebook.messages}
            guide={notebook.guide}
            onAddMessage={onAddMessage}
            onUpdateGuide={onUpdateGuide}
            onSaveAsNote={(title, content) =>
              onAddSource({ title, content, type: 'note' })
            }
          />
        </div>

        <div
          className={`h-full min-h-0 ${
            mobileTab === 'studio' ? 'block' : 'hidden lg:block'
          }`}
        >
          <LivePodcastStudio
            notebookTitle={notebook.title}
            sources={notebook.sources}
            settingsOpen={settingsOpen}
            onCloseSettings={onCloseSettings}
          />
        </div>
      </main>
    </div>
  );
}
