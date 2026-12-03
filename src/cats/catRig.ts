/**
 * A small 2-D puppet rig for the side-view cats. The artwork (see
 * CatCompanion.tsx) is split into parts nested at their joints; a Pose is a
 * flat set of numbers, so poses can be blended and keyframed cheaply and
 * applied straight to SVG attributes without React re-renders.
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
export const NECK = { x: 142, y: 80 };
export const FRONT_NEAR = { x: 136, y: 100 };
export const FRONT_FAR = { x: 126, y: 98 };
export const HIND_NEAR = { x: 74, y: 98 };
export const HIND_FAR = { x: 66, y: 96 };
export const TAIL_BASE = { x: 57, y: 88 };
export const UPPER = 16;
export const LOWER = 16;
export const TAIL_SEGMENTS = 9;
export const TAIL_SEG_LEN = 8.5;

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

/** Tail centre-line points in body coordinates. */
export function tailPoints(p: Pose): [number, number][] {
  const pts: [number, number][] = [[TAIL_BASE.x, TAIL_BASE.y]];
  let a = p.tail0;
  let x = TAIL_BASE.x;
  let y = TAIL_BASE.y;
  for (let i = 0; i < TAIL_SEGMENTS; i++) {
    a += (i === 0 ? 0 : p.tailCurl) + p.tailWave * Math.sin(p.tailPhase + i * 0.75) * (i / TAIL_SEGMENTS);
    const r = (a * Math.PI) / 180;
    x += Math.cos(r) * TAIL_SEG_LEN;
    y += Math.sin(r) * TAIL_SEG_LEN;
    pts.push([x, y]);
  }
  return pts;
}

export function smoothPath(pts: [number, number][]): string {
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

export interface RigParts {
  root: SVGGElement;
  shadow: SVGGElement;
  profile: SVGGElement;
  front: SVGGElement;
  heading?: number;
  frontDominant?: boolean;
  body: SVGGElement;
  torso: SVGGElement;
  head: SVGGElement;
  earFar: SVGGElement;
  earNear: SVGGElement;
  eyes: SVGGElement[];
  pupils: SVGElement[];
  mouthOpen: SVGGElement;
  tongue: SVGGElement;
  legs: Record<'fn' | 'ff' | 'hn' | 'hf', { top: SVGGElement; shape: SVGPathElement; paw: SVGGElement; mesh?: string }>;
  tail: { shape: SVGPathElement; volume: SVGPathElement; fur: SVGPathElement | null; rings: SVGPathElement | null };
}

const f = (n: number) => (Math.round(n * 100) / 100).toString();

/** The paw subpath overlaps the wrist with the same winding and fur fill. */
export const pawOutline = (point: (x: number, y: number) => string): string =>
  `M${point(-4.2, -4.5)} C${point(-4.8, -2.3)} ${point(-5.9, 0.8)} ${point(-6.1, 3)}`
  + ` C${point(-6.4, 5.7)} ${point(-3.7, 7.1)} ${point(1.2, 7)}`
  + ` C${point(4.7, 7.1)} ${point(8.8, 6.6)} ${point(9.5, 4.4)}`
  + ` C${point(10.1, 2)} ${point(9.6, -0.2)} ${point(7.3, -1.2)}`
  + ` C${point(5.8, -1.9)} ${point(4.1, -2.6)} ${point(2.8, -3.6)}`
  + ` C${point(0.9, -4.2)} ${point(-2.6, -5.2)} ${point(-4.2, -4.5)} Z`;

function limbOutline(front: boolean, elbow: number, length: number, pawAngle: number): { outline: string; wristX: number; wristY: number } {
  const bend = elbow * Math.PI / 180;
  const ankle = pawAngle * Math.PI / 180;
  const a = UPPER * length;
  const b = LOWER * length;
  const sin = Math.sin(bend);
  const cos = Math.cos(bend);
  const wristX = -sin * b;
  const wristY = a + cos * b;
  const upperWidth = front ? 8.2 : 14.1;
  const elbowWidth = front ? 5 : 5.8;
  const wristWidth = front ? 4.05 : 4.5;
  const jointX = Math.cos(bend / 2) * elbowWidth;
  const jointY = Math.sin(bend / 2) * elbowWidth;
  const point = (x: number, y: number) => `${f(x)} ${f(y)}`;
  const end = (side: number) => point(wristX - sin * 1.6 + side * cos * wristWidth, wristY + cos * 1.6 + side * sin * wristWidth);
  const calf = (side: number) => point(wristX * 0.53 + side * cos * 4.3, a + (wristY - a) * 0.53 + side * sin * 4.3);
  const cap = front ? -12 : -16;
  const leg = `M${point(-upperWidth * 0.71, cap)} C${point(-upperWidth, -6)} ${point(-upperWidth, a * 0.38)} ${point(-jointX, a - jointY)}`
    + ` Q${calf(-1)} ${end(-1)} L${end(1)} Q${calf(1)} ${point(jointX, a + jointY)}`
    + ` C${point(upperWidth * 0.69, a * 0.39)} ${point(upperWidth * 1.16, -7)} ${point(upperWidth * 0.54, cap)}`
    + ` Q${point(-upperWidth * 0.12, cap - 7)} ${point(-upperWidth * 0.71, cap)} Z`;
  const pa = Math.cos(ankle);
  const pb = Math.sin(ankle);
  const foot = pawOutline((x, y) => point(wristX + x * pa - y * pb, wristY + x * pb + y * pa));
  return { outline: leg + foot, wristX, wristY };
}

/** Write a pose, using the front view to carry the turn through centre. */
export function applyPose(parts: RigParts, p: Pose, heading: number): void {
  const direction = Math.cos(Math.PI * heading);
  const away = Math.abs(direction);
  const profileScale = Math.sign(direction) * (0.32 + 0.68 * away);
  const lookAhead = Math.pow(1 - away, 0.65);
  const headX = NECK.x + p.headX - 22 * lookAhead;
  const headY = NECK.y + p.headY;
  const headWidth = 1 + 0.63 * lookAhead;
  const mix = Math.max(0, Math.min(1, (0.64 - away) / 0.37));
  const front = mix * mix * (3 - 2 * mix);
  if (parts.heading !== heading) {
    parts.profile.setAttribute('transform', `translate(110 0) scale(${f(profileScale)} 1) translate(-110 0)`);
    parts.profile.setAttribute('opacity', f(1 - front));
    parts.profile.setAttribute('visibility', front === 1 ? 'hidden' : 'visible');
    parts.front.setAttribute('opacity', f(front));
    parts.front.setAttribute('visibility', front === 0 ? 'hidden' : 'visible');
    parts.frontDominant = front > 0.5;
    parts.heading = heading;
  }
  if (front > 0) {
    // Align both noses through the dissolve, while keeping the front pose grounded.
    const tilt = p.headRot * Math.PI / 180;
    const pitch = p.bodyRot * Math.PI / 180;
    const noseX = (headX + 31 * headWidth * Math.cos(tilt) + 6 * Math.sin(tilt) - HIP.x) * p.bodySX;
    const noseY = headY + 31 * headWidth * Math.sin(tilt) - 6 * Math.cos(tilt) - HIP.y;
    const x = HIP.x + noseX * Math.cos(pitch) - noseY * Math.sin(pitch);
    const y = HIP.y + p.bodyY + noseX * Math.sin(pitch) + noseY * Math.cos(pitch);
    const heightScale = Math.max(0.65, Math.min(1.2, (139 - y) / (139 - 67)));
    const align = Math.max(0, Math.min(1, (away - 0.24) / 0.20));
    const centre = 110 + direction * (13 + 69 * away) * (1 - align) + profileScale * (x - 110) * align;
    parts.front.setAttribute('transform', `translate(${f(centre)} ${f(139 * (1 - heightScale))}) scale(${f(1 - 0.08 * away)} ${f(heightScale)}) rotate(${f(-5 * direction)} 0 139)`);
  }
  const offsetX = f(p.x * profileScale);
  parts.root.setAttribute('transform', `translate(${offsetX} ${f(p.y)})`);
  const height = Math.max(0, -p.y - 1);
  parts.shadow.setAttribute('transform', `translate(${offsetX} 0)`);
  parts.shadow.setAttribute('opacity', f(1 / (1 + height * 0.027)));
  parts.body.setAttribute(
    'transform',
    `translate(0 ${f(p.bodyY)}) rotate(${f(p.bodyRot)} ${HIP.x} ${HIP.y}) translate(${HIP.x} ${HIP.y}) scale(${f(p.bodySX)} 1) translate(${-HIP.x} ${-HIP.y})`,
  );
  parts.torso.setAttribute('transform', `translate(0 110) scale(1 ${f(p.bodySY)}) translate(0 -110)`);
  parts.head.setAttribute('transform', `translate(${f(headX)} ${f(headY)}) rotate(${f(p.headRot)}) scale(${f(headWidth)} 1)`);
  parts.earFar.setAttribute('transform', `rotate(${f(p.earFar)} 8 -30)`);
  parts.earNear.setAttribute('transform', `rotate(${f(p.earNear)} 33 -30)`);
  const eye = Math.max(0.04, Math.min(1, p.eye));
  parts.eyes.forEach((e, i) => e.setAttribute('transform', `translate(${i === 0 ? 12 : 29} -16) scale(1 ${f(eye)})`));
  parts.pupils.forEach((pu) => pu.setAttribute('transform', `translate(${f(p.pupilX * 1.6)} ${f(p.pupilY * 1.2)}) scale(${f(p.pupilW)} 1)`));
  const shut = Math.max(0, Math.min(1, (0.3 - p.eye) / 0.25));
  parts.eyes.forEach((e) => e.setAttribute('opacity', f(1 - shut)));
  const m = Math.max(0, Math.min(1, p.mouth));
  parts.mouthOpen.setAttribute('transform', `translate(22 -2) scale(1 ${f(Math.max(0.01, m))})`);
  parts.mouthOpen.setAttribute('opacity', m > 0.04 ? '1' : '0');
  const t = Math.max(0, Math.min(1, p.tongue));
  parts.tongue.setAttribute('transform', `translate(25 -1) rotate(20) scale(${f(0.2 + t * 0.8)})`);
  parts.tongue.setAttribute('opacity', t > 0.05 ? '1' : '0');

  const leg = (k: 'fn' | 'ff' | 'hn' | 'hf', px: number, py: number, s: number, e: number, l: number, a: number) => {
    const limb = parts.legs[k];
    const pivot = `translate(${px} ${py}) rotate(${f(s)})`;
    if (limb.top.getAttribute('transform') !== pivot) limb.top.setAttribute('transform', pivot);
    const mesh = `${f(e)} ${l.toFixed(3)} ${f(a)}`;
    if (mesh === limb.mesh) return;
    const skin = limbOutline(k === 'fn' || k === 'ff', e, l, e + a);
    limb.shape.setAttribute('d', skin.outline);
    limb.paw.setAttribute('transform', `translate(${f(skin.wristX)} ${f(skin.wristY)}) rotate(${f(e + a)})`);
    limb.mesh = mesh;
  };
  leg('fn', FRONT_NEAR.x, FRONT_NEAR.y, p.fnS, p.fnE, p.fnL, p.fnP);
  leg('ff', FRONT_FAR.x, FRONT_FAR.y, p.ffS, p.ffE, p.ffL, p.ffP);
  leg('hn', HIND_NEAR.x, HIND_NEAR.y, p.hnH, p.hnK, 1, p.hnP);
  leg('hf', HIND_FAR.x, HIND_FAR.y, p.hfH, p.hfK, 1, p.hfP);

  const t2 = tailGeometry(tailPoints(p));
  parts.tail.shape.setAttribute('d', t2.outline);
  parts.tail.volume.setAttribute('d', t2.outline);
  parts.tail.fur?.setAttribute('d', t2.fur);
  parts.tail.rings?.setAttribute('d', t2.rings);
}

/**
 * A tapered, fluffy tail around the centre line: outline (filled), little fur
 * tufts along its sides, and cross-bands for tabby rings.
 */
export function tailGeometry(pts: [number, number][]): { outline: string; fur: string; rings: string } {
  const n = pts.length - 1;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  const norms: [number, number][] = [];
  const dirs: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    dx /= m;
    dy /= m;
    dirs.push([dx, dy]);
    norms.push([-dy, dx]);
    // thick at the base, a touch fuller again near the fluffy tip
    const u = i / n;
    const w = 5.6 - 2.4 * u + 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * u;
    left.push([pts[i][0] + norms[i][0] * w, pts[i][1] + norms[i][1] * w]);
    right.push([pts[i][0] - norms[i][0] * w, pts[i][1] - norms[i][1] * w]);
  }
  const end = pts[n];
  const tip: [number, number] = [end[0] + dirs[n][0] * 4.5, end[1] + dirs[n][1] * 4.5];
  const ring = [...left, tip, ...right.slice().reverse()];
  const outline = smoothPath(ring) + 'Z';
  let fur = '';
  for (let i = 3; i <= n; i++) {
    for (const [side, sgn] of [[left, 1], [right, -1]] as const) {
      const q = side[i];
      const nx = norms[i][0] * sgn, ny = norms[i][1] * sgn;
      fur += `M${f(q[0])} ${f(q[1])}l${f(nx * 0.95 + dirs[i][0] * 1.9)} ${f(ny * 0.95 + dirs[i][1] * 1.9)}`;
    }
  }
  fur += `M${f(tip[0])} ${f(tip[1])}l${f(dirs[n][0] * 1.25)} ${f(dirs[n][1] * 1.25)}`;
  let rings = '';
  for (let i = 2; i <= n; i += 1.5) {
    const k = Math.floor(i);
    const a = left[k], b = right[k];
    const c: [number, number] = [pts[k][0] + dirs[k][0] * 2.4, pts[k][1] + dirs[k][1] * 2.4];
    rings += `M${f(a[0])} ${f(a[1])}Q${f(c[0])} ${f(c[1])} ${f(b[0])} ${f(b[1])}`;
  }
  return { outline, fur, rings };
}
