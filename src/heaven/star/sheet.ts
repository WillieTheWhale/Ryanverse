// Written by prototypes/star/draw_star.py from the same numbers as public/heaven/star/star.json.
// Do not edit by hand: run the script again.
export const CELL = 72;                       // one frame, CSS px (the sheet is drawn at 2x)
export const COLS = 6;
export const ROWS = 4;
export const FOOT = 32;                       // cell centre to the soles, CSS px
export const STRIDE = 60;                     // CSS px of ground under one 8-frame walk cycle
export const FLAG = [-23.5, -30.5] as const;   // flag stick top from the cell centre, unmirrored
export const COLOURS = 5;
/** pose -> [first frame, ms of each frame] */
export const POSES = {
  walk: [0, [125, 125, 125, 125, 125, 125, 125, 125]],
  stand: [8, [560, 560]],
  blink: [10, [140]],
  ready: [11, [140]],
  'point-side': [12, [620, 380]],
  'point-diag': [14, [620, 380]],
  'point-up': [16, [620, 380]],
  jump: [18, [90, 300, 130]],
  sit: [21, [260]],
  sleep: [22, [1100, 1100]],
} as const;
export type Pose = keyof typeof POSES;
