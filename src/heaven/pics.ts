// Where a picture is and how big it is, so the page can reserve its space.
import { findPicture } from '../server/files';

export interface Shown { src: string; width?: number; height?: number }
/** Pass a picture's address as the editor wrote it. Null when there is no picture. */
export function picture(src: string | null | undefined): Shown | null {
  if (!src) return null;
  const p = src.startsWith('/') ? findPicture(src) : null;
  return { src: p?.src ?? src, width: p?.w ?? undefined, height: p?.h ?? undefined };
}
