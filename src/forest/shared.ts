// What the forest and the door know about each other.
export const shared: {
  forest: any | null;
  /** called after each rendered frame */
  afterFrame: (() => void)[];
  /** called when the live forest has taken over from the still */
  onLive: (() => void)[];
  /** move the camera to the top of the page without easing (used when the door is measured) */
  cameraAtTop: (() => void) | null;
  /** the thing left near this page, if there is one */
  finds: { key: string | null; at: any; size: number; wide: number; reach: number } | null;
} = { forest: null, afterFrame: [], onLive: [], cameraAtTop: null, finds: null };
