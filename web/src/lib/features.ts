// Feature flags. Explore (the sketchbook wall, Addendum 2 §3) ships behind a flag until it meets the
// performance budget on the WebKit iPhone and iPad projects. Turn it on for a visit with ?explore=1.
const fromUrl = typeof location !== 'undefined' && new URLSearchParams(location.search).get('explore') === '1';
let stored = false;
try {
  stored = typeof localStorage !== 'undefined' && localStorage.getItem('flag-explore') === '1';
  if (fromUrl) localStorage.setItem('flag-explore', '1');
} catch {
  // Storage can be blocked; the flag then lasts for this page load.
}

export const EXPLORE_ENABLED: boolean = import.meta.env.VITE_EXPLORE === '1' || fromUrl || stored;
