import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { prepareImage, recognize, type OcrProgress } from '../lib/ocr';
import { parseReceiptText, type ParsedReceipt } from '../lib/parseReceipt';
import { suggestCategory } from '../lib/categories';
import { today } from '../lib/format';
import { TransactionForm, draftFrom } from '../components/TransactionForm';
import { Icon } from '../components/Icon';
import { Modal, Notice, PageHeader, useUI } from '../components/ui';
import { navigate } from '../hooks/useHashRoute';

type Step =
  | { kind: 'choose' }
  | { kind: 'reading'; preview: string; progress: OcrProgress }
  | { kind: 'review'; preview?: string; parsed?: ParsedReceipt; rawText?: string; warning?: string };

export function Scan() {
  const { data, money } = useStore();
  const { toast } = useUI();
  const [step, setStep] = useState<Step>({ kind: 'choose' });
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const previewRef = useRef<string | null>(null);
  const hasLiveCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  const setPreview = (url: string | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = url;
  };
  useEffect(() => () => {
    abortRef.current?.abort();
    setPreview(null);
  }, []);

  const handleImage = async (file: Blob) => {
    setError(null);
    if (file.type && !file.type.startsWith('image/')) {
      setError('That file is not an image. Choose a photo of a receipt (JPG or PNG).');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('That image is larger than 25 MB. Try a smaller photo.');
      return;
    }
    const preview = URL.createObjectURL(file);
    setPreview(preview);
    setStep({ kind: 'reading', preview, progress: { stage: 'Preparing the image', progress: 0 } });
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const canvas = await prepareImage(file);
      const text = await recognize(canvas, (p) => !ctrl.signal.aborted && setStep({ kind: 'reading', preview, progress: p }), ctrl.signal);
      if (ctrl.signal.aborted) return;
      const parsed = parseReceiptText(text);
      const found = [parsed.merchant, parsed.date, parsed.total].filter(Boolean).length;
      setStep({
        kind: 'review',
        preview,
        parsed,
        rawText: text,
        warning: !text.trim()
          ? "No text could be read from this photo. Enter the details below, or retake it in good light with the receipt flat."
          : found < 3
            ? 'Some details could not be read. Fill in or correct the highlighted fields before saving.'
            : undefined,
      });
    } catch (e) {
      if (ctrl.signal.aborted) return;
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      setStep({
        kind: 'review',
        preview,
        warning: offline
          ? 'The scan did not run: the text reader needs an internet connection the first time to download. Enter the details by hand below.'
          : `The scan did not work (${e instanceof Error ? e.message : 'unknown error'}). Enter the details by hand below.`,
      });
    }
  };

  const cancelReading = () => {
    abortRef.current?.abort();
    setStep({ kind: 'choose' });
  };

  const reset = () => {
    setPreview(null);
    setStep({ kind: 'choose' });
  };

  return (
    <div className="page">
      <PageHeader title="Scan a receipt" subtitle="Take a photo or upload one. We read it on your device, then you check the details before saving." />

      {step.kind === 'choose' && (
        <>
          <section className="card scan-choose">
            <div className="scan-options">
              <label className="scan-opt">
                <Icon name="camera" size={32} />
                <span className="scan-opt-title">Take a photo</span>
                <span className="muted small">Opens your phone's camera</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="visually-hidden-input"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) handleImage(f);
                  }}
                />
              </label>
              <label className="scan-opt">
                <Icon name="upload" size={32} />
                <span className="scan-opt-title">Upload an image</span>
                <span className="muted small">JPG or PNG from your files</span>
                <input
                  type="file"
                  accept="image/*"
                  className="visually-hidden-input"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) handleImage(f);
                  }}
                />
              </label>
              {hasLiveCamera && (
                <button type="button" className="scan-opt" onClick={() => setCameraOpen(true)}>
                  <Icon name="scan" size={32} />
                  <span className="scan-opt-title">Use webcam</span>
                  <span className="muted small">For laptops and desktops</span>
                </button>
              )}
            </div>
            {error && <Notice kind="error">{error}</Notice>}
            <p className="center">
              <button type="button" className="link-btn" onClick={() => setStep({ kind: 'review', warning: undefined })}>
                No receipt photo? Enter the details by hand
              </button>
            </p>
          </section>
          <Notice>
            Tips: lay the receipt flat, fill the frame, and use good light. The first scan downloads the text reader (about 10 MB), so it needs an internet connection; after that it is cached. Photos are not uploaded or saved.
          </Notice>
        </>
      )}

      {step.kind === 'reading' && (
        <section className="card scan-reading" aria-busy="true">
          <img src={step.preview} alt="Receipt being read" className="receipt-preview" />
          <div className="reading-status" role="status" aria-live="polite">
            <p>
              <strong>{step.progress.stage}…</strong>
            </p>
            <div className="progress" role="progressbar" aria-label="Scan progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(step.progress.progress * 100)}>
              <span style={{ width: `${Math.round(step.progress.progress * 100)}%` }} />
            </div>
            <button type="button" className="btn" onClick={cancelReading}>
              Cancel
            </button>
          </div>
        </section>
      )}

      {step.kind === 'review' && (
        <div className="scan-review">
          {step.preview && (
            <section className="card">
              <h2>Your photo</h2>
              <img src={step.preview} alt="Receipt you scanned" className="receipt-preview" />
              {step.rawText && step.rawText.trim() && (
                <details>
                  <summary>Text we read</summary>
                  <pre className="raw-text">{step.rawText.trim()}</pre>
                </details>
              )}
            </section>
          )}
          <section className="card">
            <h2>{step.parsed ? 'Check the details' : 'Enter the details'}</h2>
            {step.warning ? (
              <Notice kind="warn">{step.warning}</Notice>
            ) : step.parsed ? (
              <Notice kind="safe" icon="check">
                We found the merchant, date and total. Check them against the receipt before saving.
              </Notice>
            ) : null}
            <TransactionForm
              key={step.preview ?? 'manual'}
              via={step.parsed ? 'scan' : 'manual'}
              submitLabel="Save expense"
              initial={draftFrom({
                type: 'expense',
                merchant: step.parsed?.merchant ?? '',
                date: step.parsed?.date ?? today(),
                amount: step.parsed?.total ?? undefined,
                category: step.parsed?.merchant ? suggestCategory(step.parsed.merchant + ' ' + step.parsed.lineItems.map((l) => l.description).join(' '), 'expense', data.settings.expenseCategories) : '',
                lineItems: step.parsed?.lineItems,
              })}
              onCancel={reset}
              onSaved={(t) => {
                toast(`Saved ${money(t.amount)} at ${t.merchant}.`);
                reset();
                navigate('/transactions');
              }}
            />
          </section>
        </div>
      )}

      <CameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onPhoto={(b) => {
          setCameraOpen(false);
          handleImage(b);
        }}
      />
    </div>
  );
}

function CameraCapture({ open, onClose, onPhoto }: { open: boolean; onClose: () => void; onPhoto: (b: Blob) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    setErr(null);
    setReady(false);
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          video.current.play().then(() => setReady(true)).catch(() => setReady(true));
        }
      })
      .catch((e: DOMException) => {
        setErr(
          e.name === 'NotAllowedError'
            ? 'Camera access was blocked. Allow the camera for this site in your browser settings, or upload a photo instead.'
            : e.name === 'NotFoundError'
              ? 'No camera was found on this device. Upload a photo instead.'
              : 'The camera could not be started. Upload a photo instead.',
        );
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open]);

  const snap = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')?.drawImage(v, 0, 0);
    c.toBlob((b) => b && onPhoto(b), 'image/jpeg', 0.92);
  };

  return (
    <Modal open={open} title="Take a photo" onClose={onClose}>
      {err ? (
        <Notice kind="error">{err}</Notice>
      ) : (
        <>
          <video ref={video} className="camera" playsInline muted aria-label="Camera preview" />
          {!ready && <p className="muted center">Starting camera…</p>}
        </>
      )}
      <div className="form-actions">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        {!err && (
          <button type="button" className="btn btn-primary" onClick={snap} disabled={!ready}>
            <Icon name="camera" size={18} /> Capture
          </button>
        )}
      </div>
    </Modal>
  );
}
