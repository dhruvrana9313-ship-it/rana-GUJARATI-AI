export interface TranslationHistoryItem {
  id: string;
  originalText: string;
  translatedText: string;
  detectedLanguage: string;
  timestamp: number;
}

export type AppMode = 'text' | 'voice';
