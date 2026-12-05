'use client';

import { useEffect, useState } from 'react';
import { HomeDashboard } from '@/components/HomeDashboard';
import { NotebookWorkspace } from '@/components/NotebookWorkspace';
import { TopBar } from '@/components/TopBar';
import {
  addSourceToNotebook,
  createNewNotebook,
  createSourceItem,
  NOTEBOOKS_STORAGE_KEY,
  removeSourceFromNotebook,
  SEED_NOTEBOOKS,
  toggleAllNotebookSources,
  toggleNotebookSource,
} from '@/lib/notebooks-store';
import type {
  ChatMessage,
  Notebook,
  NotebookGuide,
  SourceType,
} from '@/lib/types';

export default function HomePage() {
  const [notebooks, setNotebooks] = useState<Notebook[]>(SEED_NOTEBOOKS);
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [studioSettingsOpen, setStudioSettingsOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Hydrate persisted notebooks and support ?autostart=1
  useEffect(() => {
    let loaded = SEED_NOTEBOOKS;
    try {
      const raw = localStorage.getItem(NOTEBOOKS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Notebook[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          loaded = parsed;
        }
      }
    } catch {
      // keep seed notebooks
    }

    const params = new URLSearchParams(window.location.search);
    const shouldAutostart = params.get('autostart') === '1' && Boolean(loaded[0]);

    queueMicrotask(() => {
      if (loaded !== SEED_NOTEBOOKS) {
        setNotebooks(loaded);
      }
      if (shouldAutostart && loaded[0]) {
        setActiveNotebookId(loaded[0].id);
      }
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(NOTEBOOKS_STORAGE_KEY, JSON.stringify(notebooks));
    } catch {
      // ignore quota errors
    }
  }, [hydrated, notebooks]);

  const activeNotebook = notebooks.find((n) => n.id === activeNotebookId) || null;

  const updateNotebookById = (
    id: string,
    updater: (nb: Notebook) => Notebook
  ) => {
    setNotebooks((prev) =>
      prev.map((nb) => (nb.id === id ? updater(nb) : nb))
    );
  };

  const handleCreateNotebook = (title: string, emoji: string) => {
    const created = createNewNotebook(title, emoji);
    setNotebooks((prev) => [created, ...prev]);
    setActiveNotebookId(created.id);
  };

  const handleDeleteNotebook = (id: string) => {
    setNotebooks((prev) => prev.filter((nb) => nb.id !== id));
    if (activeNotebookId === id) {
      setActiveNotebookId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#131314] text-[#E3E3E3] flex flex-col">
      <TopBar
        mode={activeNotebook ? 'workspace' : 'home'}
        notebookTitle={activeNotebook?.title}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onCreateNotebook={() => setCreateModalOpen(true)}
        onBackHome={() => {
          setStudioSettingsOpen(false);
          setActiveNotebookId(null);
        }}
        onOpenStudioSettings={() => setStudioSettingsOpen(true)}
      />

      {activeNotebook ? (
        <NotebookWorkspace
          notebook={activeNotebook}
          settingsOpen={studioSettingsOpen}
          onCloseSettings={() => setStudioSettingsOpen(false)}
          onAddSource={(params: {
            title: string;
            content: string;
            type: SourceType;
            url?: string;
          }) => {
            const source = createSourceItem(params);
            updateNotebookById(activeNotebook.id, (nb) =>
              addSourceToNotebook(nb, source)
            );
          }}
          onToggleSource={(sourceId) =>
            updateNotebookById(activeNotebook.id, (nb) =>
              toggleNotebookSource(nb, sourceId)
            )
          }
          onToggleAllSources={(selected) =>
            updateNotebookById(activeNotebook.id, (nb) =>
              toggleAllNotebookSources(nb, selected)
            )
          }
          onRemoveSource={(sourceId) =>
            updateNotebookById(activeNotebook.id, (nb) =>
              removeSourceFromNotebook(nb, sourceId)
            )
          }
          onAddMessage={(msg: ChatMessage) =>
            updateNotebookById(activeNotebook.id, (nb) => ({
              ...nb,
              updatedAt: new Date().toISOString(),
              messages: [...nb.messages, msg],
            }))
          }
          onUpdateGuide={(guide: NotebookGuide) =>
            updateNotebookById(activeNotebook.id, (nb) => ({
              ...nb,
              updatedAt: new Date().toISOString(),
              guide,
            }))
          }
        />
      ) : (
        <HomeDashboard
          notebooks={notebooks}
          searchQuery={searchQuery}
          createModalOpen={createModalOpen}
          onCloseCreateModal={() => setCreateModalOpen(false)}
          onSearchChange={setSearchQuery}
          onOpenNotebook={(id) => setActiveNotebookId(id)}
          onCreateNotebook={handleCreateNotebook}
          onDeleteNotebook={handleDeleteNotebook}
        />
      )}
    </div>
  );
}
