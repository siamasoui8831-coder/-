export type SourceType = 'text' | 'file' | 'url' | 'note';

export interface NotebookSource {
  id: string;
  title: string;
  type: SourceType;
  content: string;
  selected: boolean;
  createdAt: string;
  url?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  citations?: string[];
  error?: boolean;
}

export interface NotebookGuide {
  summary: string;
  keyTopics: string[];
  suggestedQuestions: string[];
  generatedAt: string;
}

export interface Notebook {
  id: string;
  title: string;
  emoji: string;
  createdAt: string;
  updatedAt: string;
  sources: NotebookSource[];
  messages: ChatMessage[];
  guide?: NotebookGuide;
}

export type HostId = 'host1' | 'host2';
export type SpeakerRole = HostId | 'user';

export type PodcastTone = 'friendly' | 'debate' | 'educational';

export interface HostProfile {
  id: HostId;
  name: string;
  roleLabel: string;
  voiceName: string;
}

export interface PodcastConfig {
  notebookTitle: string;
  sourcesText: string;
  tone: PodcastTone;
  focusTopic: string;
  host1: HostProfile;
  host2: HostProfile;
}

export type StudioPhase =
  | 'idle'
  | 'connecting'
  | 'host1_speaking'
  | 'host2_speaking'
  | 'listening_user'
  | 'answering_user'
  | 'paused'
  | 'error';

export interface TranscriptEntry {
  id: string;
  turnId: number;
  speaker: SpeakerRole;
  speakerName: string;
  text: string;
  timestamp: string;
  interrupted?: boolean;
}

export interface VoiceOption {
  id: string;
  display_name: string;
  gender?: string;
  description?: string;
}

export type ClientWsMessage =
  | {
      type: 'init';
      config: PodcastConfig;
    }
  | {
      type: 'audio';
      data: string; // base64 16kHz PCM
    }
  | {
      type: 'turn_playback_ended';
      turnId: number;
    }
  | {
      type: 'user_interrupt_start';
      playingTurnId?: number;
      spokenText?: string;
    }
  | {
      type: 'user_text_interrupt';
      text: string;
      playingTurnId?: number;
    }
  | {
      type: 'resume_dialogue';
    }
  | {
      type: 'pause';
    }
  | {
      type: 'resume';
    }
  | {
      type: 'stop';
    };

export type ServerWsMessage =
  | {
      type: 'ready';
      phase: StudioPhase;
    }
  | {
      type: 'phase';
      phase: StudioPhase;
      activeHost: HostId;
      turnId: number;
    }
  | {
      type: 'audio';
      speaker: HostId;
      turnId: number;
      data: string; // base64 24kHz PCM
    }
  | {
      type: 'transcript';
      entry: TranscriptEntry;
      isDelta?: boolean;
    }
  | {
      type: 'interrupted';
      interruptedTurnId: number;
      reason: 'user_barge_in' | 'user_text' | 'gemini_vad';
    }
  | {
      type: 'error';
      message: string;
      code?: string;
    };
