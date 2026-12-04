import { useCallback, useEffect, useRef, useState } from 'react';

/* Minimal typings for the Web Speech API, which TypeScript's DOM library does not include. */
interface SpeechAlternative { transcript: string }
interface SpeechResult { isFinal: boolean; 0: SpeechAlternative; length: number }
interface SpeechResultEvent { resultIndex: number; results: { length: number; [i: number]: SpeechResult } }
interface SpeechErrorEvent { error: string }
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type SpeechStatus = 'unsupported' | 'idle' | 'listening' | 'error';

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked. Allow the microphone for this site in your browser settings, or type instead.',
  'service-not-allowed': 'Speech recognition is turned off in this browser. Type instead.',
  'no-speech': "We didn't hear anything. Tap the mic and try again.",
  'audio-capture': 'No microphone was found. Check that one is connected, or type instead.',
  network: 'Speech recognition needs an internet connection in this browser. Type instead, or try again when online.',
  'language-not-supported': "Speech recognition doesn't support this language here. Type instead.",
};

/**
 * Wraps the browser's speech recognition. `transcript` holds the final text heard in
 * this session; `interim` holds words still being recognised.
 */
export function useSpeechRecognition(onFinal?: (text: string) => void) {
  const Ctor = getCtor();
  const [status, setStatus] = useState<SpeechStatus>(Ctor ? 'idle' : 'unsupported');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const finalCb = useRef(onFinal);
  finalCb.current = onFinal;

  useEffect(() => () => rec.current?.abort(), []);

  const start = useCallback(() => {
    if (!Ctor) return;
    rec.current?.abort();
    const r = new Ctor();
    r.lang = navigator.language || 'en-US';
    r.continuous = false;
    r.interimResults = true;
    r.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const text = res[0].transcript;
        if (res.isFinal) finalCb.current?.(text.trim());
        else live += text;
      }
      setInterim(live);
    };
    r.onerror = (e) => {
      if (e.error === 'aborted') return;
      setError(ERRORS[e.error] ?? `Speech recognition stopped (${e.error}). Type instead, or try again.`);
      setStatus('error');
    };
    r.onend = () => {
      setInterim('');
      setStatus((s) => (s === 'listening' ? 'idle' : s));
    };
    rec.current = r;
    setError(null);
    try {
      r.start();
      setStatus('listening');
    } catch {
      setError('Could not start the microphone. Try again, or type instead.');
      setStatus('error');
    }
  }, [Ctor]);

  const stop = useCallback(() => {
    rec.current?.stop();
  }, []);

  return { supported: !!Ctor, status, interim, error, start, stop };
}
