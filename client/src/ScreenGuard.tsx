import { useEffect, useRef, useState } from 'react';
import { ShieldAlert, EyeOff } from 'lucide-react';

type ScreenGuardProps = {
  userEmail?: string;
  children: React.ReactNode;
};

const isEditableTarget = (target: EventTarget | null) =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement ||
  (target instanceof HTMLElement && target.isContentEditable);

/**
 * Best-effort client-side screen protection wrapper.
 * Obscures the UI on focus loss, tab switch, print, and common capture shortcuts,
 * and disables right-click, drag, and text selection on non-editable content.
 */
export function ScreenGuard({ userEmail, children }: ScreenGuardProps) {
  const [shieldReason, setShieldReason] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  const triggerTemporaryShield = (reason: string, durationMs = 2500) => {
    setShieldReason(reason);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setShieldReason((prev) => (prev === reason ? null : prev));
    }, durationMs);
  };

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        setShieldReason('Tab is hidden to protect your financial information.');
      } else {
        setShieldReason(null);
      }
    };

    const onPageHideOrFreeze = () => {
      setShieldReason('App moved to background to protect your financial information.');
    };

    const onWindowBlur = () => {
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = window.setTimeout(() => {
        if (document.hidden || (!document.hasFocus() && !isEditableTarget(document.activeElement))) {
          setShieldReason('Window is inactive. Tap or return to this window to resume.');
        }
      }, 120);
    };

    const onWindowFocus = () => {
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
      if (!document.hidden) {
        setShieldReason(null);
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key;
      const mod = e.ctrlKey || e.metaKey;

      const isPrintScreen = key === 'PrintScreen' || code === 'PrintScreen';
      const isPrintOrSave = mod && (code === 'KeyP' || code === 'KeyS');
      const isMacOrWinSnip =
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        ['KeyS', 'Digit3', 'Digit4', 'Digit5'].includes(code);
      const isDevTools =
        key === 'F12' ||
        (mod && e.shiftKey && ['KeyI', 'KeyJ', 'KeyC'].includes(code)) ||
        (mod && code === 'KeyU');

      if (isPrintScreen || isPrintOrSave || isMacOrWinSnip || isDevTools) {
        e.preventDefault();
        e.stopPropagation();
        triggerTemporaryShield(
          isPrintOrSave
            ? 'Printing and saving pages are disabled on finance.devyora.in.'
            : 'Screen capture shortcuts are restricted on finance.devyora.in.'
        );
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const onCopyOrCut = (e: ClipboardEvent) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const onDragStart = (e: DragEvent) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const onBeforePrint = () => {
      setShieldReason('Printing is disabled on finance.devyora.in.');
    };

    const onAfterPrint = () => {
      setShieldReason(null);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('freeze', onPageHideOrFreeze);
    window.addEventListener('pagehide', onPageHideOrFreeze);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('keyup', handleKey, true);
    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('copy', onCopyOrCut, true);
    document.addEventListener('cut', onCopyOrCut, true);
    document.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('freeze', onPageHideOrFreeze);
      window.removeEventListener('pagehide', onPageHideOrFreeze);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('keyup', handleKey, true);
      document.removeEventListener('contextmenu', onContextMenu, true);
      document.removeEventListener('copy', onCopyOrCut, true);
      document.removeEventListener('cut', onCopyOrCut, true);
      document.removeEventListener('dragstart', onDragStart, true);
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  const watermarkText = userEmail
    ? `finance.devyora.in • ${userEmail}`
    : 'finance.devyora.in • Protected View';

  return (
    <>
      <div className={`guard-content ${shieldReason ? 'is-shielded' : ''}`}>
        {children}
      </div>

      <div className="screen-watermark" aria-hidden="true">
        {Array.from({ length: 12 }).map((_, i) => (
          <span key={i}>{watermarkText}</span>
        ))}
      </div>

      {shieldReason && (
        <div
          className="screen-shield-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setShieldReason(null)}
        >
          <div className="screen-shield-card">
            <div className="screen-shield-icon">
              <EyeOff size={30} />
            </div>
            <h2>Screen Protected</h2>
            <p>{shieldReason}</p>
            <button
              type="button"
              className="primary"
              onClick={() => setShieldReason(null)}
            >
              Resume View
            </button>
          </div>
        </div>
      )}

      <div className="print-blocked" aria-hidden="true">
        <ShieldAlert size={32} />
        <h2>Printing &amp; PDF Capture Disabled</h2>
        <p>
          For your financial privacy, printing or capturing pages from{' '}
          <strong>finance.devyora.in</strong> is restricted.
        </p>
      </div>
    </>
  );
}
