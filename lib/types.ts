// lib/types.ts
export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  urgency?: 'CRITICAL' | 'URGENT' | 'ROUTINE';
  language?: string;
}

export interface ChatResponse {
  response: string;
  urgency?: 'CRITICAL' | 'URGENT' | 'ROUTINE';
  needsMoreInfo?: boolean;
  suggestedAction?: string;
}

export interface TTSResponse {
  audio: string | null;
  useBrowserTTS?: boolean;
  text?: string;
  duration?: number;
}

export interface TranscribeResponse {
  transcript: string;
  confidence?: number;
  detectedLanguage?: string;
}