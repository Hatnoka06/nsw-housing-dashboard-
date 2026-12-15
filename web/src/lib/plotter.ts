// The plotter redraw: a theme switch is revealed by a scan line sweeping down the screen with a
// wattle edge (clip-path, 520 ms). Where View Transitions are missing, or motion is off, the
// theme simply changes. The CSS lives in index.css under "Plotter redraw".
import { motionOK } from './motion';

type Doc = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };

export function plotterSwitch(apply: () => void): void {
  const doc = document as Doc;
  if (!doc.startViewTransition || !motionOK()) {
    apply();
    return;
  }
  const root = document.documentElement;
  // The edge has its own view-transition-name, so it is drawn above both snapshots.
  const edge = document.createElement('div');
  edge.className = 'plotter-edge';
  edge.setAttribute('aria-hidden', 'true');
  document.body.appendChild(edge);
  root.classList.add('plotting');
  const transition = doc.startViewTransition(apply);
  transition.finished.finally(() => {
    edge.remove();
    root.classList.remove('plotting');
  });
}
