import { languageToBcp47 } from '../localization/translations';

interface SpeechRecognitionResultAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionResultAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechCtor() !== null;
}

export interface LiveSpeechCallbacks {
  onFinal: (text: string) => void;
  onInterim: (text: string) => void;
  onStatusChange?: (active: boolean) => void;
}

/**
 * Real browser Web Speech API streaming wrapper with automatic restart
 * while recording remains active and clean teardown on stop.
 */
export class LiveSpeechSession {
  private recognition: SpeechRecognitionLike | null = null;
  private shouldRun = false;
  private currentLang = 'en-US';
  private callbacks: LiveSpeechCallbacks | null = null;

  start(language: string, callbacks: LiveSpeechCallbacks): boolean {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      callbacks.onStatusChange?.(false);
      return false;
    }

    this.stop();
    this.shouldRun = true;
    this.currentLang = languageToBcp47(language);
    this.callbacks = callbacks;

    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = this.currentLang;

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript?.trim() ?? '';
          if (!text) continue;
          if (result.isFinal) {
            this.callbacks?.onFinal(text);
          } else {
            interimText += `${interimText ? ' ' : ''}${text}`;
          }
        }
        this.callbacks?.onInterim(interimText);
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          this.shouldRun = false;
          this.callbacks?.onStatusChange?.(false);
        }
      };

      rec.onend = () => {
        if (this.shouldRun && this.recognition === rec) {
          try {
            rec.start();
          } catch {
            this.callbacks?.onStatusChange?.(false);
          }
        } else {
          this.callbacks?.onStatusChange?.(false);
        }
      };

      this.recognition = rec;
      rec.start();
      callbacks.onStatusChange?.(true);
      return true;
    } catch {
      this.shouldRun = false;
      this.recognition = null;
      callbacks.onStatusChange?.(false);
      return false;
    }
  }

  setLanguage(language: string): void {
    if (!this.shouldRun || !this.callbacks) return;
    const nextLang = languageToBcp47(language);
    if (nextLang === this.currentLang) return;
    this.start(language, this.callbacks);
  }

  stop(): void {
    this.shouldRun = false;
    const rec = this.recognition;
    this.recognition = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        try {
          rec.abort();
        } catch {
          // Ignore teardown errors
        }
      }
    }
    this.callbacks?.onInterim('');
    this.callbacks?.onStatusChange?.(false);
    this.callbacks = null;
  }
}
