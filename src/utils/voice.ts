import type { SupportedLanguage } from '@/types/banking';
import { readSoundAlertsPref, writeSoundAlertsPref } from '@/utils/persistentCache';

export type NotificationToneKind = 'success' | 'info' | 'warning' | 'error' | 'message';

const SPEECH_LANG_MAP: Record<SupportedLanguage, string> = {
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  ar: 'ar-SA',
  zh: 'zh-CN',
  pt: 'pt-BR',
  hi: 'hi-IN',
};

let sharedAudioCtx: AudioContext | null = null;
let unlockBound = false;
let lastToneAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') return sharedAudioCtx;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function initAudioUnlock(): void {
  if (typeof window === 'undefined' || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function isSoundAlertsEnabled(): boolean {
  return readSoundAlertsPref();
}

export function setLocalSoundAlertsPreference(enabled: boolean): void {
  writeSoundAlertsPref(enabled);
}

interface ToneNote {
  freq: number;
  startOffset: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
}

const TONE_PROFILES: Record<NotificationToneKind, ToneNote[]> = {
  success: [
    { freq: 523.25, startOffset: 0, duration: 0.22, gain: 0.055, type: 'sine' },
    { freq: 659.25, startOffset: 0.09, duration: 0.26, gain: 0.055, type: 'sine' },
    { freq: 783.99, startOffset: 0.18, duration: 0.34, gain: 0.05, type: 'triangle' },
  ],
  message: [
    { freq: 660, startOffset: 0, duration: 0.16, gain: 0.055, type: 'sine' },
    { freq: 987.77, startOffset: 0.1, duration: 0.26, gain: 0.05, type: 'sine' },
  ],
  info: [
    { freq: 587.33, startOffset: 0, duration: 0.28, gain: 0.05, type: 'sine' },
  ],
  warning: [
    { freq: 440, startOffset: 0, duration: 0.16, gain: 0.055, type: 'triangle' },
    { freq: 440, startOffset: 0.19, duration: 0.22, gain: 0.05, type: 'triangle' },
  ],
  error: [
    { freq: 392, startOffset: 0, duration: 0.18, gain: 0.055, type: 'triangle' },
    { freq: 311.13, startOffset: 0.12, duration: 0.3, gain: 0.05, type: 'triangle' },
  ],
};

function scheduleNotes(notes: ToneNote[], bypassRateLimit = false): void {
  if (typeof window === 'undefined') return;
  if (!isSoundAlertsEnabled()) return;
  const nowMs = Date.now();
  if (!bypassRateLimit && nowMs - lastToneAt < 90) return;
  lastToneAt = nowMs;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const baseTime = ctx.currentTime;
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type || 'sine';
      osc.frequency.setValueAtTime(note.freq, baseTime + note.startOffset);
      gain.gain.setValueAtTime(0.0001, baseTime + note.startOffset);
      gain.gain.linearRampToValueAtTime(note.gain, baseTime + note.startOffset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, baseTime + note.startOffset + note.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(baseTime + note.startOffset);
      osc.stop(baseTime + note.startOffset + note.duration + 0.02);
    }
  } catch {
    // Graceful no-op prior to user gesture audio unlock
  }
}

export function playNotificationTone(kind: NotificationToneKind = 'info', force = false): void {
  if (typeof window === 'undefined') return;
  if (!force && !isSoundAlertsEnabled()) return;
  const notes = TONE_PROFILES[kind] || TONE_PROFILES.info;
  if (force) {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const baseTime = ctx.currentTime;
      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = note.type || 'sine';
        osc.frequency.setValueAtTime(note.freq, baseTime + note.startOffset);
        gain.gain.setValueAtTime(0.0001, baseTime + note.startOffset);
        gain.gain.linearRampToValueAtTime(note.gain, baseTime + note.startOffset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, baseTime + note.startOffset + note.duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(baseTime + note.startOffset);
        osc.stop(baseTime + note.startOffset + note.duration + 0.02);
      }
    } catch {
      // Ignore
    }
    return;
  }
  scheduleNotes(notes, false);
}

export function playCardFlipFx(): void {
  scheduleNotes([
    { freq: 290, startOffset: 0, duration: 0.05, gain: 0.032, type: 'triangle' },
    { freq: 620, startOffset: 0.025, duration: 0.06, gain: 0.026, type: 'sine' },
  ]);
}

export function speakText(text: string, lang: SupportedLanguage = 'en', enabled = true): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LANG_MAP[lang] || 'en-US';
    utterance.rate = 0.98;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Graceful no-op when browser speech engine is restricted
  }
}

export function playSupportChime(): void {
  playNotificationTone('message');
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function startVoiceRecognition(
  lang: SupportedLanguage,
  onTranscript: (transcript: string) => void,
  onError?: (reason: string) => void,
  onEnd?: () => void
): (() => void) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!RecognitionCtor) {
    onError?.('Voice recognition is not supported in this browser.');
    return null;
  }

  const recognition = new RecognitionCtor();
  recognition.lang = SPEECH_LANG_MAP[lang] || 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript;
    if (transcript) {
      onTranscript(transcript.trim());
    }
  };
  recognition.onerror = (event) => {
    onError?.(event.error || 'Speech recognition error');
  };
  recognition.onend = () => {
    onEnd?.();
  };

  recognition.start();
  return () => {
    try {
      recognition.stop();
    } catch {
      // Ignore already stopped
    }
  };
}
