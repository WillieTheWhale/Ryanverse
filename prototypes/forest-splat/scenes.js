import * as THREE from 'three';
// Captures are COLMAP-style (y down); rotate 180 deg about X so y is up.
const FLIP = new THREE.Quaternion(1, 0, 0, 0);

export const SCENES = {
  clatsop: {
    name: 'Fort Clatsop (test, LOD5)',
    fogLen: 25, haze: 0.08, clipMinX: -5.5,
    hide: [{ c: [24.5, -0.08, -8.3], h: [6, 0.87, 2.9] }, { c: [11.1, 0.4, -7.9], h: [1, 1.6, 1] }], desat: 0.55, lift: 0.03,
    files: ['./data/test/a4a42368_5_0.sog', './data/test/a4a42368_5_1.sog'],
    quat: FLIP,
    rail: [
      [[-4, 19, 1], [30, 21, -2]],
      [[-4, 12, 0], [30, 12, -1]],
      [[-1, 5, -1], [35, 4, -1]],
      [[5, 0.5, -1], [40, 1, 4]],
      [[13, 0.3, -0.5], [45, 1.5, 6]],
    ],
  },
};
// Final: same capture, cropped to what the rail can see (tools/crop.py), SH dropped.
SCENES.laptop = { ...SCENES.clatsop, name: 'Fort Clatsop LOD4 cropped',
  files: ['./data/clatsop-l4_4_0.sog', './data/clatsop-l4_4_1.sog', './data/clatsop-l4_4_2.sog'], lightAt: [3, 2, -18] };
SCENES.phone = { ...SCENES.laptop, name: 'Fort Clatsop LOD6 cropped (phone)', files: ['./data/clatsop-l6_6_0.sog'] };
SCENES.clatsop.lightAt = [3, 2, -18];
SCENES.default = (matchMedia('(max-width: 760px), (pointer: coarse)').matches) ? SCENES.phone : SCENES.laptop;
