/**
 * Joint positions and pose keys for the cats. The director blends these
 * values for the whole-body texture renderer without React re-renders.
 *
 * Geometry is in SVG user units of a 220 × 150 box. The cat faces right,
 * stands on the ground line y = 140, and the hip pivot is (70, 100).
 */

export interface Pose {
  /** whole-cat offset (walking, hops) */
  x: number;
  y: number;
  bodyRot: number;
  bodyY: number;
  bodySX: number;
  /** Ribcage expansion, independent of the limb and head joints. */
  bodySY: number;
  headRot: number;
  headX: number;
  headY: number;
  earFar: number;
  earNear: number;
  /** 0 = closed … 1 = open */
  eye: number;
  pupilX: number;
  pupilY: number;
  /** pupil width: 1 = slit, 2.2 = round and soft */
  pupilW: number;
  mouth: number;
  tongue: number;
  /** front near / far leg: shoulder, elbow, length scale */
  fnS: number;
  fnE: number;
  fnL: number;
  ffS: number;
  ffE: number;
  ffL: number;
  /** Wrist and ankle flexion relative to the lower leg. */
  fnP: number;
  ffP: number;
  hnP: number;
  hfP: number;
  /** hind near / far leg: hip, knee */
  hnH: number;
  hnK: number;
  hfH: number;
  hfK: number;
  /** tail: base direction (deg, 0 = right, -90 = up), curl per segment, wave */
  tail0: number;
  tailCurl: number;
  tailWave: number;
  tailPhase: number;
}

export type PoseKey = keyof Pose;
export const POSE_KEYS: PoseKey[] = [
  'x', 'y', 'bodyRot', 'bodyY', 'bodySX', 'bodySY', 'headRot', 'headX', 'headY', 'earFar', 'earNear', 'eye', 'pupilX', 'pupilY', 'pupilW',
  'mouth', 'tongue', 'fnS', 'fnE', 'fnL', 'ffS', 'ffE', 'ffL', 'hnH', 'hnK', 'hfH', 'hfK', 'fnP', 'ffP', 'hnP', 'hfP',
  'tail0', 'tailCurl', 'tailWave', 'tailPhase',
];

export const HIP = { x: 70, y: 100 };
export const FRONT_NEAR = { x: 136, y: 100 };
export const FRONT_FAR = { x: 126, y: 98 };
export const HIND_NEAR = { x: 74, y: 98 };
export const HIND_FAR = { x: 66, y: 96 };
export const UPPER = 16;
export const LOWER = 16;

const base: Pose = {
  x: 0, y: 0, bodyRot: 0, bodyY: 0, bodySX: 1, bodySY: 1, headRot: 0, headX: 0, headY: 0, earFar: 0, earNear: 0,
  eye: 1, pupilX: 0, pupilY: 0, pupilW: 1.4, mouth: 0, tongue: 0,
  fnS: 4, fnE: -4, fnL: 1, ffS: -5, ffE: 3, ffL: 1, hnH: -4, hnK: 10, hfH: 6, hfK: 4,
  fnP: 0, ffP: 2, hnP: -6, hfP: -10,
  tail0: -118, tailCurl: 9, tailWave: 0, tailPhase: 0,
};

const loaf: Pose = {
  ...base, bodyY: 23, headY: 3, headRot: 4,
  fnS: -82, fnE: 74, fnL: 0.43, fnP: 8, ffS: -80, ffE: 76, ffL: 0.4, ffP: 4,
  hnH: -82, hnK: 42, hnP: 40, hfH: -78, hfK: 40, hfP: 38,
  tail0: 150, tailCurl: -30, pupilW: 1.8,
};

export const POSES = {
  stand: base,
  sit: {
    ...base, bodyRot: -27, bodyY: 16, headRot: 25, headX: -3,
    fnS: 29, fnE: -2, fnL: 1.43, ffS: 31, ffE: -4, ffL: 1.31,
    hnH: -49, hnK: 81, hnP: -5, hfH: -49, hfK: 81, hfP: -5,
    tail0: 112, tailCurl: -15, pupilW: 1.5,
  } as Pose,
  loaf,
  sphinx: { ...loaf, fnL: 0.92, ffL: 0.89, fnS: -83, ffS: -84, fnE: 38, ffE: 39, fnP: 45, ffP: 45, headRot: -4, headY: -2 } as Pose,
  sleep: {
    ...loaf, headRot: 26, headY: 13, headX: -4, eye: 0, earFar: -10, earNear: 10,
    tail0: 156, tailCurl: -29, pupilW: 2,
  } as Pose,
  crouch: { ...base, bodyY: 10, bodyRot: 5, fnS: -18, fnE: 20, fnL: 0.85, ffS: -14, ffE: 18, ffL: 0.85, hnH: -26, hnK: 44, hfH: -22, hfK: 40, headRot: -6, tail0: 158, tailCurl: -10, pupilW: 2.4 } as Pose,
} satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;

export function poseDelta(key: PoseKey, from: number, to: number): number {
  const delta = to - from;
  // Tail headings share the same direction on either side of ±180°.
  return key === 'tail0' ? delta - Math.round(delta / 360) * 360 : delta;
}

export function blend(a: Pose, b: Partial<Pose>, t: number): Pose {
  const out = { ...a };
  for (const k of POSE_KEYS) {
    const v = b[k];
    if (v !== undefined) out[k] = a[k] + poseDelta(k, a[k], v) * t;
  }
  return out;
}
