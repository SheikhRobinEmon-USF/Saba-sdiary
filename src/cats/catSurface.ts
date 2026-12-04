import { FRONT_FAR, FRONT_NEAR, HIND_FAR, HIND_NEAR, HIP, LOWER, POSES, UPPER, poseDelta, type Pose, type PoseName } from './catRig';
import { POSE_LANDMARKS } from './poseLandmarks';
import { registerPose, registerTurn } from './poseRegistration';

export type Coat = 'tabby' | 'tuxedo' | 'ginger';

type Point = readonly [number, number];
type Rect = readonly [number, number, number, number];
type Art = {
  box: Rect;
  head: Point;
  pivot: Point;
  eyes: readonly [Point, Point];
  paws?: readonly [number, number, number, number];
  neutral: PoseName;
  hit: string;
};

export const CAT_VIEW = { x: -33, y: -46, width: 286, height: 218 };
const FLOOR = 139;
const CENTER_X = 110;
const radians = Math.PI / 180;
const art = {
  stand: {
    box: [27, 31, 169, 112], head: [167, 57], pivot: [155, 81], eyes: [[168, 62], [183, 61]],
    paws: [137, 166, 69, 96], neutral: 'stand',
    hit: 'M29 58Q29 45 44 42L48 49Q35 65 62 72L145 68Q138 40 151 34L166 46L186 31L189 66L184 78L169 106L175 137L158 137L149 112L145 137L129 137L127 113L101 112L110 136L92 137L85 118L76 137L61 138L69 107L62 86Q30 83 29 58Z',
  },
  sit: {
    box: [67, 14, 106, 126], head: [146, 43], pivot: [132, 76], eyes: [[144, 54], [162, 53]],
    paws: [132, 153, 109, 93], neutral: 'sit',
    hit: 'M119 42L119 19L135 21L148 32L166 16L168 52L160 76L159 136L70 136Q65 128 79 121Q79 96 98 73L116 64Z',
  },
  rest: {
    box: [42, 56, 151, 84], head: [161, 79], pivot: [145, 115], eyes: [[152, 90], [173, 90]],
    paws: [150, 171, 78, 98], neutral: 'loaf',
    hit: 'M48 117Q53 83 88 81L126 80L126 62L140 59L155 71L185 58L189 82L183 111Q180 137 171 138L67 138Q47 137 48 117Z',
  },
  pivot: {
    box: [46, 25, 135, 117], head: [155, 57], pivot: [143, 83], eyes: [[156, 63], [172, 62]],
    paws: [133, 158, 69, 101], neutral: 'stand',
    hit: 'M48 54Q48 44 61 41Q65 41 60 51Q58 68 75 72L132 64L136 41L151 29L161 43L175 28L179 64L172 89L164 113L169 138L126 138L122 111L110 126L115 137L77 137L67 124L70 87Q52 82 48 54Z',
  },
  front: {
    box: [78, 25, 64, 114], head: [110, 52], pivot: [110, 77], eyes: [[100, 54], [120, 54]], neutral: 'stand',
    hit: 'M80 59L81 32L89 26L103 40L117 40L133 26L140 34L140 60Q142 74 136 81L140 132Q133 143 118 137L110 126L103 137Q84 144 80 132L84 80Q78 70 80 59Z',
  },
} as const satisfies Record<string, Art>;

type PoseArt = keyof typeof art;
type Layer = { name: PoseArt; weight: number };
const artNames = Object.keys(art) as PoseArt[];
const motionKeys = ['x', 'y', 'bodyY', 'bodyRot', 'fnS', 'fnE', 'ffS', 'ffE', 'hnH', 'hnK', 'hfH', 'hfK'] as const;
const idleMotion: readonly (readonly [keyof Pose, number])[] = [
  ['bodySY', .004], ['bodySX', .004], ['headX', .20], ['headY', .18], ['headRot', .22],
  ['eye', .035], ['mouth', .04], ['pupilX', .12], ['pupilY', .12], ['earNear', .30], ['earFar', .30],
  ['tail0', .35], ['tailCurl', .34], ['tailWave', .26], ['tailPhase', .14],
];
const assets = import.meta.glob<string>('../assets/cats/{whole/*.webp,*-front.webp}', {
  eager: true, import: 'default', query: '?url',
});

const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
function smooth(min: number, max: number, n: number): number {
  const t = clamp((n - min) / (max - min));
  return t * t * (3 - 2 * t);
}

function chooseLayers(p: Pose, heading: number): Layer[] {
  const facing = Math.abs(Math.cos(heading * Math.PI));
  const front = 1 - smooth(.12, .40, facing);
  const profile = smooth(.54, .88, facing);
  const rest = smooth(13, 23, p.bodyY) * (1 - smooth(7, 19, -p.bodyRot));
  const sit = smooth(8, 25, -p.bodyRot) * (1 - rest);
  const layers: Layer[] = [
    { name: 'stand', weight: (1 - rest - sit) * profile },
    { name: 'sit', weight: sit * profile },
    { name: 'rest', weight: rest * profile },
    { name: 'pivot', weight: 1 - front - profile },
    { name: 'front', weight: front },
  ];
  return layers.filter((layer) => layer.weight > 0.002);
}

/** The wrist on the two-bone gait rig, projected into the cat's body plane. */
function paw(p: Pose, index: number): Point {
  const root = [FRONT_NEAR, FRONT_FAR, HIND_NEAR, HIND_FAR][index];
  const upper = [p.fnS, p.ffS, p.hnH, p.hfH][index] * radians;
  const lower = [p.fnE, p.ffE, p.hnK, p.hfK][index] * radians + upper;
  const length = [p.fnL, p.ffL, 1, 1][index];
  const x = (root.x - HIP.x - length * (UPPER * Math.sin(upper) + LOWER * Math.sin(lower))) * p.bodySX;
  const y = root.y - HIP.y + length * (UPPER * Math.cos(upper) + LOWER * Math.cos(lower));
  const pitch = p.bodyRot * radians;
  return [HIP.x + x * Math.cos(pitch) - y * Math.sin(pitch), HIP.y + p.bodyY + x * Math.sin(pitch) + y * Math.cos(pitch)];
}
const neutralPaws = new Map<PoseName, Point[]>(Object.values(art).map(({ neutral }) => [neutral, [0, 1, 2, 3].map((i) => paw(POSES[neutral], i))]));

function project(p: Pose, heading: number, name: PoseArt) {
  const facing = Math.cos(heading * Math.PI);
  const profile = Math.abs(facing);
  const side = facing < 0 ? -1 : 1;
  if (name === 'front') {
    return { x: p.x + facing * 35, y: p.y, width: side * (1 - profile * .10) };
  }
  if (name === 'pivot') {
    return { x: (p.x - 8 * (1 - profile)) * side, y: p.y, width: side * (.76 + profile * .24) };
  }
  const width = side * (.58 + profile * .42);
  return { x: p.x * width, y: p.y, width };
}

const vertexShader = `
attribute vec2 a_first;
attribute vec2 a_second;
uniform float u_transition;
uniform bool u_reverseUv;
varying vec2 v_uv;

struct Geometry {
  vec4 box;
  vec4 projection;
  vec4 body;
  vec4 head;
  vec2 pivot;
  vec4 legs[4];
  vec2 tail;
  vec2 ears;
};

uniform Geometry u_first;
uniform Geometry u_second;

// Keep the photographed feet ordered in projection as the stride narrows.
// Monotone interpolation prevents neighboring triangles folding over a paw.
float footCurve(float x, bool lift, Geometry pose) {
  vec2 left = vec2(pose.box.x, lift ? 0. : pose.box.x);
  for (int i = 0; i < 4; i++) {
    vec4 joint = pose.legs[i];
    vec2 right = lift ? vec2(joint.y, joint.z) : joint.xy;
    if (x <= right.x) {
      float t = clamp((x - left.x) / max(0.5, right.x - left.x), 0., 1.);
      return mix(left.y, right.y, t);
    }
    left = right;
  }
  float edge = pose.box.x + pose.box.z;
  float t = clamp((x - left.x) / max(0.5, edge - left.x), 0., 1.);
  return mix(left.y, lift ? 0. : edge, t);
}

vec2 deform(vec2 uv, Geometry pose) {
  vec2 point = pose.box.xy + uv * pose.box.zw;
  vec2 torso = point - vec2(99., 108.);
  float head = smoothstep(pose.pivot.x - 33., pose.pivot.x + 5., point.x)
    * (1. - smoothstep(pose.pivot.y + 6., pose.pivot.y + 29., point.y));
  float torsoWeight = (1. - head) * (1. - smoothstep(98., 139., point.y));
  vec2 shift = vec2(torso.x * pose.body.w, pose.body.x + torso.y * pose.body.y);
  shift += vec2(-torso.y, torso.x) * pose.body.z;
  point += shift * vec2(1., 0.25 + 0.75 * torsoWeight);

  vec2 headOffset = pose.box.xy + uv * pose.box.zw - pose.pivot;
  point += head * (pose.head.xy + vec2(-headOffset.y, headOffset.x) * pose.head.z
    + vec2((headOffset.x - 10.) * pose.head.w, 0.));
  float ear = mix(pose.ears.x, pose.ears.y, smoothstep(-4., 22., headOffset.x));
  point.x -= head * ear * max(0., -headOffset.y - 18.);

  vec2 local = pose.box.xy + uv * pose.box.zw;
  if (pose.legs[0].x > 0.) {
    // Horizontal placement and lift are composed in two steps, keeping the
    // texture connected even when a front or hind pair nearly overlap.
    float lower = smoothstep(88., 135., local.y);
    float x = mix(local.x, footCurve(local.x, false, pose), lower);
    point.x += x - local.x;
    point.y += footCurve(x, true, pose) * lower;
  }
  // The shoulder rises and glides under the fur during weight transfer.
  point += vec2((pose.legs[2].y - pose.legs[2].x) * 0.16, pose.legs[2].z * 0.20)
    * (1. - smoothstep(0., 37., length(local - vec2(132., 96.))));
  float tail = (1. - smoothstep(43., 87., local.x)) * (1. - smoothstep(91., 108., local.y));
  point += pose.tail * tail;

  point.x = 110. + (point.x - 110.) * pose.projection.z + pose.projection.x;
  point.y = 139. + (point.y - 139.) * pose.projection.w + pose.projection.y;
  return point;
}

void main() {
  vec2 point = deform(a_first, u_first);
  if (u_transition > 0.) point = mix(point, deform(a_second, u_second), u_transition);
  gl_Position = vec4((point.x + 33.) / 286. * 2. - 1., 1. - (point.y + 46.) / 218. * 2., 0., 1.);
  v_uv = u_reverseUv ? vec2(1. - a_first.x, a_first.y) : a_first;
}`;
const fragmentShader = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_image;
uniform sampler2D u_closed;
uniform float u_blink;
uniform bool u_hasClosed;
uniform vec4 u_eyes;
uniform vec2 u_size;
uniform vec2 u_gaze;
varying vec2 v_uv;

float eyeMask(vec2 d) {
  return (1. - smoothstep(3., 10., abs(d.x))) * (1. - smoothstep(2., 8., abs(d.y)));
}

vec2 eyelid(vec2 uv, vec2 centre) {
  vec2 d = (uv - centre) * u_size;
  return vec2(0., d.y * eyeMask(d) * 2.1 * u_blink / u_size.y);
}

void main() {
  vec2 uv = v_uv;
  if (!u_hasClosed) uv += eyelid(uv, u_eyes.xy) + eyelid(uv, u_eyes.zw);
  float eye = max(eyeMask((uv - u_eyes.xy) * u_size), eyeMask((uv - u_eyes.zw) * u_size));
  uv -= eye * u_gaze / u_size;
  vec4 color = texture2D(u_image, uv);
  if (u_hasClosed && u_blink > 0.) {
    vec4 lid = texture2D(u_closed, uv);
    color.rgb += (lid.rgb * color.a - color.rgb * lid.a) * u_blink;
  }
  if (color.a <= 0.002) discard;
  gl_FragColor = color;
}`;

function createMesh(gl: WebGLRenderingContext) {
  const program = gl.createProgram()!;
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Cat shader error');
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Cat program error');
  gl.useProgram(program);

  const columns = 32;
  const rows = 24;
  const uv = new Float32Array((columns + 1) * (rows + 1) * 2);
  const indices: number[] = [];
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const i = y * (columns + 1) + x;
      uv[2 * i] = x / columns;
      uv[2 * i + 1] = y / rows;
      if (x < columns && y < rows) {
        indices.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1);
      }
    }
  }
  const upload = (data: Float32Array) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buffer;
  };
  const grid = upload(uv);
  const registered = {
    sit: upload(registerPose(uv, columns, POSE_LANDMARKS.stand, art.stand.box, POSE_LANDMARKS.sit, art.sit.box)),
    rest: upload(registerPose(uv, columns, POSE_LANDMARKS.stand, art.stand.box, POSE_LANDMARKS.rest, art.rest.box)),
    stand: grid,
    pivot: grid,
    front: grid,
  };
  const turns = Object.fromEntries(artNames.map((name) => [name, name === 'stand' ? grid : upload(
    registerTurn(uv, art.stand.eyes, art.stand.box, art[name].eyes, art[name].box),
  )])) as Record<PoseArt, WebGLBuffer | null>;
  const addresses = ['a_first', 'a_second'].map((name) => gl.getAttribLocation(program, name));
  const triangles = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  const locations = (prefix: string, names: string[]) => Object.fromEntries(
    names.map((name) => [name, gl.getUniformLocation(program, `u_${prefix}${name}`)]),
  );
  const geometry = ['box', 'projection', 'body', 'head', 'pivot', 'legs[0]', 'tail', 'ears'];
  const first = locations('first.', geometry);
  const second = locations('second.', geometry);
  const pixels = locations('', ['image', 'closed', 'transition', 'reverseUv', 'blink', 'hasClosed', 'eyes', 'size', 'gaze']);
  gl.uniform1i(pixels.image, 0);
  gl.uniform1i(pixels.closed, 1);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  return { program, grid, registered, turns, addresses, triangles, first, second, pixels, length: indices.length };
}

export class CatSurface {
  private gl: WebGLRenderingContext | null;
  private mesh: ReturnType<typeof createMesh> | null;
  private fallback: CanvasRenderingContext2D | null;
  private images = new Map<string, HTMLImageElement>();
  private textures = new Map<string, WebGLTexture>();
  private last: { pose: Pose; heading: number } | null = null;
  private presented: { pose: Pose; heading: number } | null = null;
  private lastDraw = -Infinity;
  private redraw = 0;

  constructor(private canvas: HTMLCanvasElement, private backupCanvas: HTMLCanvasElement, coat: Coat) {
    // The alpha channel already carries the artwork's soft edge at display resolution.
    this.gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    try {
      this.mesh = this.gl && createMesh(this.gl);
    } catch {
      this.mesh = null;
    }
    this.fallback = this.mesh ? null : backupCanvas.getContext('2d');
    for (const key of [...artNames, 'closed']) {
      const file = assets[`../assets/cats/${key === 'front' ? '' : 'whole/'}${coat}-${key}.webp`];
      if (!file) continue;
      const image = new Image();
      image.onload = () => {
        if (this.redraw) return;
        this.redraw = requestAnimationFrame(() => {
          this.redraw = 0;
          if (this.last) this.paint(this.last.pose, this.last.heading, true);
        });
      };
      image.src = file;
      this.images.set(key, image);
    }
    canvas.addEventListener('webglcontextlost', this.loseContext);
    canvas.addEventListener('webglcontextrestored', this.restoreContext);
  }

  private loseContext = (event: Event) => {
    event.preventDefault();
    this.canvas.style.visibility = 'hidden';
    this.fallback = this.backupCanvas.getContext('2d');
    if (this.last) this.paint(this.last.pose, this.last.heading, true);
  };

  private restoreContext = () => {
    if (!this.gl) return;
    this.textures.clear();
    try {
      this.mesh = createMesh(this.gl);
      this.fallback?.resetTransform();
      this.fallback?.clearRect(0, 0, this.backupCanvas.width, this.backupCanvas.height);
      this.fallback = null;
      this.canvas.style.visibility = '';
    } catch {
      this.mesh = null;
    }
    if (this.last) this.paint(this.last.pose, this.last.heading, true);
  };

  dispose(): void {
    cancelAnimationFrame(this.redraw);
    for (const image of this.images.values()) image.onload = null;
    this.canvas.removeEventListener('webglcontextlost', this.loseContext);
    this.canvas.removeEventListener('webglcontextrestored', this.restoreContext);
    if (!this.gl || !this.mesh) return;
    for (const texture of this.textures.values()) this.gl.deleteTexture(texture);
    for (const buffer of new Set([this.mesh.grid, ...Object.values(this.mesh.registered), ...Object.values(this.mesh.turns)])) this.gl.deleteBuffer(buffer);
    this.gl.deleteBuffer(this.mesh.triangles);
    this.gl.deleteProgram(this.mesh.program);
  }

  resize(scale: number): void {
    const width = Math.ceil(CAT_VIEW.width * scale);
    const height = Math.ceil(CAT_VIEW.height * scale);
    if (this.canvas.width === width && this.canvas.height === height) return;
    for (const buffer of [this.canvas, this.backupCanvas]) {
      buffer.width = width;
      buffer.height = height;
    }
    if (this.last) this.paint(this.last.pose, this.last.heading, true);
  }

  private texture(gl: WebGLRenderingContext, name: string): WebGLTexture | null {
    const existing = this.textures.get(name);
    if (existing) return existing;
    const image = this.images.get(name);
    if (!image?.complete || !image.naturalWidth) return null;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.textures.set(name, texture);
    return texture;
  }

  private setGeometry(
    gl: WebGLRenderingContext,
    u: Record<string, WebGLUniformLocation | null>,
    name: PoseArt,
    p: Pose,
    heading: number,
    target: Point,
    currentPaws: readonly Point[],
  ): void {
    const spec: Art = art[name];
    const [x, y, w, h] = spec.box;
    const base = POSES[spec.neutral];
    const origin = project(p, heading, name);
    const height = clamp((FLOOR - target[1]) / (FLOOR - spec.head[1]), .74, 1.26);
    const headX = CENTER_X + origin.x + (spec.head[0] - CENTER_X) * origin.width;
    const alignX = clamp((target[0] - headX) / origin.width, -15, 15);
    const facing = Math.abs(Math.cos(heading * Math.PI));
    const limbs = new Float32Array(16);
    const paws = spec.paws;
    if (paws) {
      const ordered = [2, 3, 0, 1].sort((a, b) => paws[a] - paws[b]);
      ordered.forEach((limb, i) => {
        const footX = paws[limb];
        const left = i ? paws[ordered[i - 1]] : x;
        const right = i < ordered.length - 1 ? paws[ordered[i + 1]] : x + w;
        const [neutralX, neutralY] = neutralPaws.get(spec.neutral)![limb];
        const [nextX, nextY] = currentPaws[limb];
        const to = clamp(footX + nextX - neutralX, footX - (footX - left) * .41, footX + (right - footX) * .41);
        limbs.set([footX, to, clamp(nextY - neutralY, -16, 2), 0], 4 * i);
      });
    }
    const pitch = clamp(p.bodyRot - base.bodyRot, -15, 15) * radians * .6;
    const tip = poseDelta('tail0', base.tail0, p.tail0) * .075;
    // The tail follows the rump in before it passes behind the chest or legs.
    const tuck = name === 'pivot' ? 1 - smooth(.20, .53, facing) : name === 'stand' ? Math.max(
      smooth(8, 25, -p.bodyRot), smooth(13, 23, p.bodyY),
    ) : 0;
    gl.uniform4f(u.box, x, y, w, h);
    gl.uniform4f(u.projection, origin.x, origin.y, origin.width, height);
    gl.uniform4f(u.body, clamp(p.bodyY - base.bodyY, -7, 7) * .28, p.bodySY - 1, pitch, p.bodySX - 1);
    gl.uniform4f(u.head, clamp(p.headX - base.headX, -10, 10) + alignX - (name === 'front' ? 0 : (1 - facing) * 10),
      clamp(p.headY - base.headY, -8, 11) * .7 + p.mouth * 1.4,
      clamp(p.headRot - base.headRot, -25, 25) * radians * .74 + (name === 'front' ? -origin.x * .001 : 0),
      name === 'front' ? 0 : (1 - facing) * .28);
    gl.uniform2f(u.pivot, ...spec.pivot);
    gl.uniform4fv(u['legs[0]'], limbs);
    gl.uniform2f(u.tail, Math.sin(p.tailPhase) * (p.tailWave + .2) * .42 + tuck * 19,
      (Math.cos(p.tailPhase * 1.2) * p.tailWave + tip) * (name === 'stand' || name === 'pivot' ? 1 : .22) + tuck * 22);
    gl.uniform2f(u.ears, (p.earNear - base.earNear) * radians * .55, (p.earFar - base.earFar) * radians * .55);
  }

  paint(p: Pose, heading: number, force = false): { hit: string; transform: string; head: Point } {
    const prev = this.presented;
    this.last = { pose: p, heading };
    const layers = chooseLayers(p, heading).sort((a, b) => b.weight - a.weight);
    const ready = layers.filter(({ name }) => this.images.get(name)?.naturalWidth);
    if (!ready.length) {
      const substitute = artNames.find((name) => this.images.get(name)?.naturalWidth);
      if (substitute) ready.push({ name: substitute, weight: 1 });
    }
    const selected = ready[0] ?? layers[0];
    const next = ready[1];
    const def = art[selected.name];
    const view = project(p, heading, selected.name);
    const blend = next ? next.weight / (selected.weight + next.weight) : 0;
    const nextHead = next ? art[next.name].head : def.head;
    const nextView = next ? project(p, heading, next.name) : view;
    const headX = CENTER_X + view.x + (def.head[0] - CENTER_X) * view.width;
    const target: Point = [
      headX + (CENTER_X + nextView.x + (nextHead[0] - CENTER_X) * nextView.width - headX) * blend,
      def.head[1] + (nextHead[1] - def.head[1]) * blend,
    ];

    const moving = !prev || heading !== prev.heading || motionKeys.some((key) => Math.abs(p[key] - prev.pose[key]) > .025);
    const now = performance.now();
    const detailChanged = prev && idleMotion.some(([key, threshold]) => Math.abs(p[key] - prev.pose[key]) >= threshold);
    const draw = force || moving || (detailChanged && now - this.lastDraw >= 30);
    if (draw) {
      this.lastDraw = now;
      this.presented = this.last;
    }
    const gl = this.gl;
    const mesh = this.mesh;
    if (draw && gl && mesh && !gl.isContextLost()) {
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (ready.length) {
        const name = selected.name;
        const currentPaws = [0, 1, 2, 3].map((i) => paw(p, i));
        const { addresses, pixels: u } = mesh;
        const plates = next && [name, next.name].some((pose) => pose === 'front' || pose === 'pivot') ? mesh.turns : mesh.registered;
        for (let i = 0; i < addresses.length; i++) {
          const pose = i === 0 ? name : next?.name ?? name;
          gl.bindBuffer(gl.ARRAY_BUFFER, next ? plates[pose] : mesh.grid);
          gl.enableVertexAttribArray(addresses[i]);
          gl.vertexAttribPointer(addresses[i], 2, gl.FLOAT, false, 0, 0);
        }
        this.setGeometry(gl, mesh.first, name, p, heading, target, currentPaws);
        if (next) this.setGeometry(gl, mesh.second, next.name, p, heading, target, currentPaws);
        gl.uniform1f(u.transition, blend);
        gl.uniform1i(u.reverseUv, Number(name === 'front' && view.width < 0));
        const [x, y, w, h] = def.box;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture(gl, name));
        gl.activeTexture(gl.TEXTURE1);
        const closed = name === 'rest' ? this.texture(gl, 'closed') : null;
        gl.bindTexture(gl.TEXTURE_2D, closed ?? this.textures.get(name)!);
        gl.uniform1f(u.blink, smooth(.05, .88, 1 - clamp(p.eye)));
        gl.uniform1i(u.hasClosed, Number(Boolean(closed)));
        gl.uniform4f(u.eyes, (def.eyes[0][0] - x) / w, (def.eyes[0][1] - y) / h,
          (def.eyes[1][0] - x) / w, (def.eyes[1][1] - y) / h);
        gl.uniform2f(u.size, w, h);
        gl.uniform2f(u.gaze, p.pupilX * 1.2, p.pupilY * .9);
        gl.drawElements(gl.TRIANGLES, mesh.length, gl.UNSIGNED_SHORT, 0);
      }
    } else if (draw && this.fallback) {
      const ctx = this.fallback;
      const sx = this.backupCanvas.width / CAT_VIEW.width;
      const sy = this.backupCanvas.height / CAT_VIEW.height;
      ctx.setTransform(sx, 0, 0, sy, -CAT_VIEW.x * sx, -CAT_VIEW.y * sy);
      ctx.clearRect(CAT_VIEW.x, CAT_VIEW.y, CAT_VIEW.width, CAT_VIEW.height);
      if (ready.length) {
        const closed = this.images.get('closed');
        const height = clamp((FLOOR - target[1]) / (FLOOR - def.head[1]), .74, 1.26);
        const [x, y, width, artHeight] = def.box;
        ctx.save();
        ctx.translate(CENTER_X + view.x + (target[0] - headX) * .65, FLOOR + view.y);
        ctx.scale(selected.name === 'front' ? Math.abs(view.width) : view.width, p.bodySY * height);
        ctx.translate(-CENTER_X, -FLOOR);
        ctx.drawImage(this.images.get(selected.name)!, x, y, width, artHeight);
        if (selected.name === 'rest' && closed?.naturalWidth) {
          ctx.globalAlpha = smooth(.05, .88, 1 - p.eye);
          ctx.drawImage(closed, x, y, width, artHeight);
        }
        ctx.restore();
      }
    }
    return {
      hit: def.hit,
      transform: `translate(${CENTER_X + view.x} ${view.y}) scale(${view.width} 1) translate(${-CENTER_X} 0)`,
      head: [target[0], target[1] + view.y],
    };
  }
}
