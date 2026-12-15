// STAMP (§9.5): adding a suburb to the shortlist or compare sends one loud ink ring out from the
// control and flies a ghost of the name into that tray's count, so the user sees where it went.
// Removing does nothing extra. Off with reduced motion or "Motion off", or when no tray count is
// on screen (the ring still shows).
import { EASE_OUT_CSS, MS, motionOK } from './motion';

export type Tray = 'shortlist' | 'compare';

function visibleTarget(tray: Tray): Element | null {
  const candidates = document.querySelectorAll(`[data-tray="${tray}"]`);
  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height && r.bottom > 0 && r.top < innerHeight) return el;
  }
  return null;
}

export function stamp(from: Element | null, name: string, tray: Tray): void {
  if (!from || !motionOK()) return;
  const a = from.getBoundingClientRect();
  // The ring: one circle from the control's centre, out and gone.
  const ring = document.createElement('span');
  ring.className = 'stamp-ring';
  ring.setAttribute('aria-hidden', 'true');
  const size = Math.max(a.width, a.height);
  Object.assign(ring.style, { left: `${a.left + a.width / 2 - size / 2}px`, top: `${a.top + a.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
  document.body.append(ring);
  ring
    .animate([{ transform: 'scale(0.6)', opacity: 1 }, { transform: 'scale(1.8)', opacity: 0 }], { duration: MS.draw, easing: EASE_OUT_CSS })
    .finished.finally(() => ring.remove());

  const target = visibleTarget(tray);
  if (!target) return;
  const b = target.getBoundingClientRect();
  const ghost = document.createElement('span');
  ghost.className = 'stamp-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.textContent = name;
  Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top + a.height / 2 - 10}px` });
  document.body.append(ghost);
  const dx = b.left + b.width / 2 - a.left;
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  ghost
    .animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.3)`, opacity: 0.2 },
      ],
      { duration: MS.draw, easing: EASE_OUT_CSS },
    )
    .finished.finally(() => {
      ghost.remove();
      target.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: MS.slow, easing: EASE_OUT_CSS });
    });
}
