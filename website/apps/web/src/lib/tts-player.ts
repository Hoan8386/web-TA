import type { TtsVoice } from '@vocab/shared';
import { getApiBaseUrl } from './api-client';
import { clampTtsSpeed } from './utils';

export interface SpeakWordOptions {
  term: string;
  audioUrl?: string | null;
  voice?: TtsVoice | string;
  speed?: number;
}

export interface SpeakWordResult {
  source: 'audio' | 'speech-synthesis' | 'none';
  rate: number;
}

let activeAudio: HTMLAudioElement | null = null;

function resolveMediaUrl(url: string): string {
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  const apiBase = getApiBaseUrl();
  const origin = apiBase.replace(/\/api\/v1$/i, '');
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return `${origin}${normalized}`;
}

export function buildBackendTtsUrl(
  term: string,
  voice: string,
  speed: number,
): string {
  const params = new URLSearchParams({
    term,
    voice,
    speed: String(speed),
  });
  return `${getApiBaseUrl()}/vocabulary/tts?${params.toString()}`;
}

export function stopSpeaking(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Ignore cleanup errors
    }
    activeAudio = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speechSynthesis cancel errors
    }
  }
}

function speakWithWebSpeech(
  term: string,
  voice: string,
  rate: number,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof window.speechSynthesis?.speak !== 'function'
    ) {
      resolve(false);
      return;
    }

    try {
      const UtteranceCtor =
        typeof SpeechSynthesisUtterance !== 'undefined'
          ? SpeechSynthesisUtterance
          : (window as unknown as { SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance })
              .SpeechSynthesisUtterance;

      if (!UtteranceCtor) {
        resolve(false);
        return;
      }

      const utterance = new UtteranceCtor(term);
      utterance.lang = voice === 'Sonia' || voice === 'Ryan' ? 'en-GB' : 'en-US';
      utterance.rate = rate;
      utterance.onend = () => resolve(true);
      utterance.onerror = () => resolve(false);

      window.speechSynthesis.speak(utterance);
      // Resolve gracefully even in environments where onend does not fire synchronously
      resolve(true);
    } catch {
      resolve(false);
    }
  });
}

async function tryPlayAudioUrl(url: string, rate: number): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return false;
  }

  try {
    const audio = new Audio(url);
    audio.playbackRate = rate;
    activeAudio = audio;
    await audio.play();
    return true;
  } catch {
    activeAudio = null;
    return false;
  }
}

export async function speakWord(
  options: SpeakWordOptions,
): Promise<SpeakWordResult> {
  const term = options.term.trim();
  const voice = options.voice || 'Aria';
  const rate = clampTtsSpeed(options.speed);

  if (!term) {
    return { source: 'none', rate };
  }

  stopSpeaking();

  const candidateUrl = options.audioUrl
    ? resolveMediaUrl(options.audioUrl)
    : buildBackendTtsUrl(term, voice, rate);

  const playedAudio = await tryPlayAudioUrl(candidateUrl, rate);
  if (playedAudio) {
    return { source: 'audio', rate };
  }

  const playedSpeech = await speakWithWebSpeech(term, voice, rate);
  if (playedSpeech) {
    return { source: 'speech-synthesis', rate };
  }

  return { source: 'none', rate };
}
