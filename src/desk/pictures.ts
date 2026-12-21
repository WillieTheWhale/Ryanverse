// Makes pictures small enough for the web before the editor sends them, and takes the hidden notes out of photos
// (a phone writes into every photo where it was taken). GIFs and SVGs go through untouched.
const KINDS: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const SIDE = 1800, ENOUGH = 700 * 1024, ALL = 3 * 1024 * 1024;

const toBytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
function toText(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function redraw(bytes: Uint8Array, type: string, side: number, quality: number): Promise<Uint8Array | null> {
  const from = new Blob([new Uint8Array(bytes)], { type });
  const bitmap = await createImageBitmap(from);              // turns the photo the right way up as it reads it
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  const c = canvas.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const out = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
  return out && out.type === type ? new Uint8Array(await out.arrayBuffer()) : null;    // a browser that cannot write WebP answers with a PNG
}
async function slim(bytes: Uint8Array, type: string, side: number): Promise<Uint8Array> {
  const photo = type === 'image/jpeg';
  if (!photo && bytes.length <= ENOUGH) return bytes;
  try {
    let best = await redraw(bytes, type, side, 0.84);
    if (best && best.length > ENOUGH) { const again = await redraw(bytes, type, Math.round(side * 0.75), 0.78); if (again && again.length < best.length) best = again; }
    return best && (photo || best.length < bytes.length) ? best : bytes;
  } catch { return bytes; }                                   // not a picture this browser can read: the server says what is wrong
}

interface Addition { path: string; contents: string }
/** The editor sends a save with fetch(); this looks at it on its way out. */
export function slimPictures() {
  const send = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    if (input !== '/api/keystatic/update' || typeof init?.body !== 'string') return send(input, init);
    const body = JSON.parse(init.body) as { additions: Addition[]; deletions: unknown[] };
    const kind = (a: Addition) => (a.path.startsWith('public/') ? KINDS[a.path.split('.').pop()!.toLowerCase()] : undefined);
    for (const side of [SIDE, 1200, 800]) {
      for (const a of body.additions) { const type = kind(a); if (type) a.contents = toText(await slim(toBytes(a.contents), type, side)); }
      if (body.additions.reduce((n, a) => n + a.contents.length * 0.75, 0) < ALL) break;
    }
    return send(input, { ...init, body: JSON.stringify(body) });
  };
}
