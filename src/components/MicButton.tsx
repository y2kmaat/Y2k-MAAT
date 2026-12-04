import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { Icon } from './Icon';

/**
 * A mic toggle that appends what it hears via `onText`. Shows clear states for
 * unsupported browsers, listening and permission errors. Typing always works.
 */
export function MicButton({ onText, label = 'Speak', compact = false }: { onText: (text: string) => void; label?: string; compact?: boolean }) {
  const sp = useSpeechRecognition(onText);
  if (!sp.supported) {
    return compact ? null : (
      <p className="hint mic-hint">
        Voice input isn't available in this browser (it works in Chrome, Edge and Safari). You can type instead.
      </p>
    );
  }
  const listening = sp.status === 'listening';
  return (
    <div className={`mic${compact ? ' mic-compact' : ''}`}>
      <button
        type="button"
        className={`mic-btn${listening ? ' is-listening' : ''}`}
        aria-pressed={listening}
        onClick={listening ? sp.stop : sp.start}
        aria-label={listening ? 'Stop listening' : label}
        title={listening ? 'Stop listening' : label}
      >
        <Icon name={listening ? 'stop' : 'mic'} size={compact ? 18 : 28} />
        {!compact && <span>{listening ? 'Listening… tap to stop' : label}</span>}
      </button>
      <div aria-live="polite" className="mic-status">
        {listening && sp.interim && <p className="interim">“{sp.interim}”</p>}
        {sp.status === 'error' && sp.error && <p className="error-text">{sp.error}</p>}
      </div>
    </div>
  );
}
