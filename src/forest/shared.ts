// What the forest and the door know about each other.
export const shared: {
  forest: any | null;
  /** called after each rendered frame */
  afterFrame: (() => void)[];
  /** called when the live forest has taken over from the still */
  onLive: (() => void)[];
  /** called when the live forest gives up and the still picture comes back */
  onGone: (() => void)[];
  /** put the camera and the view where they are at the top of the page, without easing (used when the door is measured) */
  cameraAtTop: (() => void) | null;
  /** the thing left near this page, if there is one */
  finds: { key: string | null; at: any; size: number; wide: number; reach: number } | null;
} = { forest: null, afterFrame: [], onLive: [], onGone: [], cameraAtTop: null, finds: null };
