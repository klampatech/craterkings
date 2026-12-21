// Crater Kings — generated asset paths + image cache.
// Assets live in client/assets/gen (produced with the mmx CLI; see gen/batch.mjs).

export const ASSET = {
  portrait: (id) => `assets/gen/portraits/${id}_ref_001.jpg`,
  card: (id) => `assets/gen/cards/${id}_ref_001.jpg`,
  sprite: (id) => `assets/gen/sprites/${id}_ref_001.png`,
  item: (id) => `assets/gen/items/${id}_001.png`,
  world: (id) => `assets/gen/worlds/${id}_001.jpg`,
  terrain: (id) => `assets/gen/terrain/${id}_001.jpg`,
  vfx: () => `assets/gen/vfx_001.png`,
  logo: () => `assets/gen/logo.png`,
};

const cache = new Map();

// Manifest of assets that actually exist on disk (written by gen/finalize.py).
// Missing entries (e.g. a sprite whose generation is still pending) are skipped
// silently so the UI falls back to procedural art instead of 404 spam.
export const manifestP = fetch('assets/gen/manifest.json')
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}));
let manifest = { portraits: [], cards: [], sprites: [], items: [], worlds: [], terrain: [], misc: [] };
manifestP.then((m) => { if (m && m.sprites) manifest = m; });
export function hasAsset(kind, id) {
  if (kind === 'misc') return manifest.misc.includes(id);
  return (manifest[kind] || []).includes(id);
}

/** Load an image once; resolves to HTMLImageElement or null on error (never rejects). */
export function loadImage(url) {
  if (cache.has(url)) return cache.get(url).p;
  const entry = { img: null, p: null };
  entry.p = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { entry.img = img; resolve(img); };
    img.onerror = () => resolve(null);
    img.src = url;
  });
  cache.set(url, entry);
  return entry.p;
}

/** Synchronous access to an already-loaded image (or null). */
export function loadedImage(url) {
  return cache.get(url)?.img || null;
}

/** Preload a list of urls; returns when all settled. */
export function preload(urls) {
  return Promise.all(urls.map((u) => loadImage(u)));
}