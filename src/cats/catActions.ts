import { FRONT_FAR, FRONT_NEAR, HIND_FAR, HIND_NEAR, HIP, LOWER, POSES, UPPER, type Pose, type PoseKey, type PoseName } from './catRig';

/** Key poses of each action, as overrides on top of a base posture. */
export const GALLERY: Record<string, { base: PoseName; pose: Partial<Pose> }> = {
  groomLick: { base: 'sit', pose: { fnS: -13, fnE: -124, fnP: 108, headRot: 44, headX: -6, headY: 8, tongue: 1, eye: 0.3 } },
  washFace: { base: 'sit', pose: { fnS: -76, fnE: -97, fnP: 115, headRot: 20, headX: -4, headY: 6, earNear: -12, eye: 0.15 } },
  knead: { base: 'sphinx', pose: { fnS: -58, fnE: 34, eye: 0.35 } },
  yawn: { base: 'sit', pose: { headRot: -4, mouth: 1, eye: 0.08, earFar: -14, earNear: 14 } },
  bow: {
    base: 'stand',
    pose: { bodyRot: 14, bodyY: 12, fnS: -78, fnE: 4, fnL: 1.1, ffS: -74, ffE: 4, ffL: 1.1, hnH: -14, hfH: -8, headRot: -16, tail0: -96, eye: 0.15, mouth: 0.6 },
  },
  hindStretch: { base: 'stand', pose: { bodyRot: -4, hnH: 52, hnK: -26, headRot: -4 } },
  bat: { base: 'sit', pose: { fnS: -78, fnE: -30, headRot: 16, pupilW: 2.4 } },
  nuzzle: { base: 'stand', pose: { headRot: -14, headX: 6, eye: 0.15 } },
  tilt: { base: 'sit', pose: { headRot: 10, earNear: 12 } },
  slowBlink: { base: 'loaf', pose: { eye: 0.1 } },
};

const RAD = Math.PI / 180;
const LEGS = [
  { name: 'fn', joint: FRONT_NEAR, floor: 132, bend: -1, keys: ['fnS', 'fnE', 'fnP'] },
  { name: 'ff', joint: FRONT_FAR, floor: 130, bend: -1, keys: ['ffS', 'ffE', 'ffP'] },
  { name: 'hn', joint: HIND_NEAR, floor: 132, bend: 1, keys: ['hnH', 'hnK', 'hnP'] },
  { name: 'hf', joint: HIND_FAR, floor: 130, bend: 1, keys: ['hfH', 'hfK', 'hfP'] },
] as const satisfies { name: string; joint: typeof HIP; floor: number; bend: number; keys: readonly PoseKey[] }[];

export const WALK = { stride: 45, stance: 0.62, lift: 8, contact: { hn: 0, fn: 0.18, hf: 0.5, ff: 0.68 } };
export const RUN = { stride: 68, stance: 0.38, lift: 12, contact: { hf: 0, hn: 0.12, ff: 0.46, fn: 0.58 } };
export const GAIT_JOINTS = new Set<PoseKey>(LEGS.flatMap(({ keys }) => keys));

/** Solve the two joints for a planted paw after the torso's weight shift. */
export function applyGait(pose: Pose, gait: typeof WALK, phase: number, strength: number): void {
  const pitch = pose.bodyRot * RAD;
  const cos = Math.cos(pitch);
  const sin = Math.sin(pitch);
  for (const { name, joint, floor, bend, keys: [upper, lower, paw] } of LEGS) {
    const cycle = phase - gait.contact[name] - Math.floor(phase - gait.contact[name]);
    const swing = Math.max(0, (cycle - gait.stance) / (1 - gait.stance));
    const lift = Math.sin(Math.PI * swing);
    // While planted the paw tracks backwards at exactly the body's forward speed.
    // Swing returns it to the next landing point with a soft lift and touchdown.
    const reach = (gait.stance / 2 - cycle + swing * swing * (3 - 2 * swing)) * gait.stride;
    const x = joint.x - HIP.x - pose.x + reach * strength;
    const y = floor - HIP.y - pose.y - pose.bodyY - gait.lift * lift * lift * strength;
    const dx = (cos * x + sin * y) / pose.bodySX + HIP.x - joint.x;
    const dy = -sin * x + cos * y + HIP.y - joint.y;
    const corner = (dx * dx + dy * dy - UPPER * UPPER - LOWER * LOWER) / (2 * UPPER * LOWER);
    const elbow = bend * Math.acos(Math.max(-1, Math.min(1, corner)));
    const shoulder = Math.atan2(-dx, dy) - Math.atan2(LOWER * Math.sin(elbow), UPPER + LOWER * Math.cos(elbow));
    // Keep the pad on the desk during stance. The toes fold briefly as they lift.
    const curl = Math.sin(2 * Math.PI * swing) * lift * (name.startsWith('f') ? 26 : 19);
    pose[upper] = POSES.stand[upper] + (shoulder / RAD - POSES.stand[upper]) * strength;
    pose[lower] = POSES.stand[lower] + (elbow / RAD - POSES.stand[lower]) * strength;
    pose[paw] = (curl - pose[upper] - pose[lower] - pose.bodyRot) * strength;
  }
}
