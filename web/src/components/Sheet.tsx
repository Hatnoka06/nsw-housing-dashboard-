import { X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { motionOK } from '../lib/motion';
import { springTo0 } from '../lib/spring';

/** Let go past a third of the sheet, or with a flick this fast (px/ms), and it closes. */
const FLICK = 0.5;

/**
 * A modal built on <dialog>, which traps focus and closes with Escape. On a phone it is a bottom sheet:
 * it follows the finger by its header and settles with the spring.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  // The contents stay while the sheet leaves.
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  const settle = useRef<(() => void) | null>(null);
  const drag = useRef<{ id: number; from: number; y: number; t: number; v: number } | null>(null);
  const offset = useRef(0);

  const place = useCallback((y: number) => {
    offset.current = y;
    if (ref.current) ref.current.style.transform = y ? `translate3d(0, ${y}px, 0)` : '';
  }, []);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button') || !window.matchMedia('(max-width: 639px)').matches) return;
    // Catch it mid-flight: a new touch takes over from wherever the spring had got to.
    settle.current?.();
    if (ref.current) ref.current.style.animation = 'none';
    drag.current = { id: e.pointerId, from: e.clientY - offset.current, y: e.clientY, t: e.timeStamp, v: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dt = e.timeStamp - d.t;
    if (dt > 0) d.v = (e.clientY - d.y) / dt;
    d.y = e.clientY;
    d.t = e.timeStamp;
    place(Math.max(0, e.clientY - d.from));
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const height = ref.current?.offsetHeight ?? 1;
    if (e.type === 'pointerup' && (offset.current > height / 3 || (d.v > FLICK && offset.current > 8))) onClose();
    else if (motionOK()) settle.current = springTo0(offset.current, d.v * 1000, place);
    else place(0);
  };

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!open) {
      if (!dialog.open) return;
      settle.current?.();
      const done = () => {
        dialog.classList.remove('is-leaving');
        dialog.style.animation = '';
        place(0);
        dialog.close();
        setShown(false);
      };
      if (!motionOK()) {
        done();
        return;
      }
      // From wherever the finger left it.
      const at = offset.current;
      dialog.style.animation = '';
      dialog.style.setProperty('--leave', at ? `${dialog.offsetHeight}px` : '2rem');
      dialog.classList.add('is-leaving');
      const timer = window.setTimeout(done, 180);
      return () => {
        // Opened again before it had gone: stay.
        window.clearTimeout(timer);
        dialog.classList.remove('is-leaving');
        place(0);
      };
    }
    if (!dialog.open) dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open, place]);

  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby={id}
      // Fires for our own close() too, when the owner already knows.
      onClose={() => open && onClose()}
      onCancel={(e) => {
        // Escape: leave the same way as the close button.
        e.preventDefault();
        onClose();
      }}
      // A click on the dimmed area lands on the dialog element itself.
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {shown && (
        <>
          <div
            className="drawer-grip relative flex items-center justify-between gap-3 border-b border-line px-5 py-3"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <h2 id={id}>{title}</h2>
            <button type="button" className="btn !px-2" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex gap-2 border-t border-line px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>}
        </>
      )}
    </dialog>
  );
}
