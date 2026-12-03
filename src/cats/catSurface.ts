import { FRONT_FAR, FRONT_NEAR, HIND_FAR, HIND_NEAR, HIP, LOWER, POSES, UPPER, poseDelta, type Pose, type PoseName } from './catRig';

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
  front: {
    box: [78, 25, 64, 114], head: [110, 52], pivot: [110, 77], eyes: [[100, 54], [120, 54]], neutral: 'stand',
    hit: 'M80 59L81 32L89 26L103 40L117 40L133 26L140 34L140 60Q142 74 136 81L140 132Q133 143 118 137L110 126L103 137Q84 144 80 132L84 80Q78 70 80 59Z',
  },
} as const satisfies Record<string, Art>;

type PoseArt = keyof typeof art;
type Layer = { name: PoseArt; opacity: number };
const assets = import.meta.glob<string>('../assets/cats/{whole/*.webp,*-front.webp}', {
  eager: true, import: 'default', query: '?url',
});

const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
function smooth(min: number, max: number, n: number): number {
  const t = clamp((n - min) / (max - min));
  return t * t * (3 - 2 * t);
}

function chooseLayers(p: Pose, heading: number): Layer[] {
  const front = 1 - smooth(0.20, 0.68, Math.abs(Math.cos(heading * Math.PI)));
  const rest = smooth(13, 23, p.bodyY) * (1 - smooth(7, 19, -p.bodyRot));
  const sit = smooth(8, 25, -p.bodyRot) * (1 - rest);
  const layers: Layer[] = [
    { name: 'stand', opacity: (1 - rest - sit) * (1 - front) },
    { name: 'sit', opacity: sit * (1 - front) },
    { name: 'rest', opacity: rest * (1 - front) },
    { name: 'front', opacity: front },
  ];
  return layers.filter((layer) => layer.opacity > 0.002);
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
const neutralPaws = Object.values(art).map(({ neutral }) => [0, 1, 2, 3].map((i) => paw(POSES[neutral], i)));

function project(p: Pose, heading: number, front: boolean) {
  const facing = Math.cos(heading * Math.PI);
  const profile = Math.abs(facing);
  if (front) {
    return { x: p.x + facing * (15 + 63 * profile), y: p.y, width: 1 - profile * 0.13 };
  }
  const width = Math.sign(facing) * (0.40 + profile * 0.60);
  return { x: p.x * width, y: p.y, width };
}

const vertexShader = `
attribute vec2 a_uv;
uniform vec4 u_box;
uniform vec4 u_projection;
uniform vec4 u_body;
uniform vec4 u_head;
uniform vec2 u_pivot;
uniform vec4 u_legs[4];
uniform vec2 u_tail;
uniform vec2 u_ears;
varying vec2 v_uv;

// Keep the photographed feet ordered in projection as the stride narrows.
// Monotone interpolation prevents neighboring triangles folding over a paw.
float footCurve(float x, bool lift) {
  vec2 left = vec2(u_box.x, lift ? 0. : u_box.x);
  for (int i = 0; i < 4; i++) {
    vec4 joint = u_legs[i];
    vec2 right = lift ? vec2(joint.y, joint.z) : joint.xy;
    if (x <= right.x) {
      float t = clamp((x - left.x) / max(0.5, right.x - left.x), 0., 1.);
      return mix(left.y, right.y, t);
    }
    left = right;
  }
  float edge = u_box.x + u_box.z;
  float t = clamp((x - left.x) / max(0.5, edge - left.x), 0., 1.);
  return mix(left.y, lift ? 0. : edge, t);
}

void main() {
  vec2 point = u_box.xy + a_uv * u_box.zw;
  vec2 torso = point - vec2(99., 108.);
  float head = smoothstep(u_pivot.x - 33., u_pivot.x + 5., point.x)
    * (1. - smoothstep(u_pivot.y + 6., u_pivot.y + 29., point.y));
  float torsoWeight = (1. - head) * (1. - smoothstep(98., 139., point.y));
  vec2 shift = vec2(torso.x * u_body.w, u_body.x + torso.y * u_body.y);
  shift += vec2(-torso.y, torso.x) * u_body.z;
  point += shift * vec2(1., 0.25 + 0.75 * torsoWeight);

  vec2 headOffset = u_box.xy + a_uv * u_box.zw - u_pivot;
  point += head * (u_head.xy + vec2(-headOffset.y, headOffset.x) * u_head.z
    + vec2((headOffset.x - 10.) * u_head.w, 0.));
  float ear = mix(u_ears.x, u_ears.y, smoothstep(-4., 22., headOffset.x));
  point.x -= head * ear * max(0., -headOffset.y - 18.);

  vec2 local = u_box.xy + a_uv * u_box.zw;
  if (u_legs[0].x > 0.) {
    // Horizontal placement and lift are composed in two steps, keeping the
    // texture connected even when a front or hind pair nearly overlap.
    float lower = smoothstep(88., 135., local.y);
    float x = mix(local.x, footCurve(local.x, false), lower);
    point.x += x - local.x;
    point.y += footCurve(x, true) * lower;
  }
  // The shoulder rises and glides under the fur during weight transfer.
  point += vec2((u_legs[2].y - u_legs[2].x) * 0.16, u_legs[2].z * 0.20)
    * (1. - smoothstep(0., 37., length(local - vec2(132., 96.))));
  float tail = (1. - smoothstep(43., 87., local.x)) * (1. - smoothstep(91., 108., local.y));
  point += u_tail * tail;

  point.x = 110. + (point.x - 110.) * u_projection.z + u_projection.x;
  point.y = 139. + (point.y - 139.) * u_projection.w + u_projection.y;
  gl_Position = vec4((point.x + 33.) / 286. * 2. - 1., 1. - (point.y + 46.) / 218. * 2., 0., 1.);
  v_uv = a_uv;
}`;
const fragmentShader = `
precision mediump float;
uniform sampler2D u_image;
uniform sampler2D u_closed;
uniform float u_opacity;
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

vec4 premultiply(vec4 sampleColor) {
  return vec4(sampleColor.rgb * sampleColor.a, sampleColor.a);
}

void main() {
  vec2 uv = v_uv;
  if (!u_hasClosed) uv += eyelid(uv, u_eyes.xy) + eyelid(uv, u_eyes.zw);
  float eye = max(eyeMask((uv - u_eyes.xy) * u_size), eyeMask((uv - u_eyes.zw) * u_size));
  uv -= eye * u_gaze / u_size;
  vec4 color = premultiply(texture2D(u_image, uv));
  if (u_hasClosed && u_blink > 0.) {
    vec4 lid = texture2D(u_closed, uv);
    color.rgb = mix(color.rgb, lid.rgb * color.a, lid.a * u_blink);
  }
  gl_FragColor = color * u_opacity;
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
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  const address = gl.getAttribLocation(program, 'a_uv');
  gl.enableVertexAttribArray(address);
  gl.vertexAttribPointer(address, 2, gl.FLOAT, false, 0, 0);
  const triangles = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  const locations = Object.fromEntries(
    ['box', 'projection', 'body', 'head', 'pivot', 'legs[0]', 'tail', 'ears', 'image', 'closed', 'opacity', 'blink', 'hasClosed', 'eyes', 'size', 'gaze']
      .map((name) => [name, gl.getUniformLocation(program, `u_${name}`)]),
  );
  gl.uniform1i(locations.image, 0);
  gl.uniform1i(locations.closed, 1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  return { program, vertices, triangles, locations, length: indices.length };
}

const poseIndices: Record<PoseArt, number> = { stand: 0, sit: 1, rest: 2, front: 3 };

export class CatSurface {
  private gl: WebGLRenderingContext | null;
  private mesh: ReturnType<typeof createMesh> | null;
  private fallback: CanvasRenderingContext2D | null;
  private images = new Map<string, HTMLImageElement>();
  private textures = new Map<string, WebGLTexture>();
  private last: { pose: Pose; heading: number } | null = null;
  private lastDraw = -Infinity;
  private redraw = 0;

  constructor(private canvas: HTMLCanvasElement, private backupCanvas: HTMLCanvasElement, coat: Coat) {
    this.gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
    try {
      this.mesh = this.gl && createMesh(this.gl);
    } catch {
      this.mesh = null;
    }
    this.fallback = this.mesh ? null : backupCanvas.getContext('2d');
    for (const key of ['stand', 'sit', 'rest', 'front', 'closed']) {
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
    this.fallback = this.backupCanvas.getContext('2d');
    if (this.last) this.paint(this.last.pose, this.last.heading, true);
  };

  private restoreContext = () => {
    if (!this.gl) return;
    this.textures.clear();
    try {
      this.mesh = createMesh(this.gl);
      this.fallback?.clearRect(0, 0, this.backupCanvas.width, this.backupCanvas.height);
      this.fallback = null;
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
    this.gl.deleteBuffer(this.mesh.vertices);
    this.gl.deleteBuffer(this.mesh.triangles);
    this.gl.deleteProgram(this.mesh.program);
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

  paint(p: Pose, heading: number, force = false): { hit: string; transform: string; head: Point } {
    this.last = { pose: p, heading };
    const layers = chooseLayers(p, heading);
    const ready = layers.filter(({ name }) => this.images.get(name)?.naturalWidth);
    const visible = ready.length ? ready : layers;
    const dominant = visible.reduce((a, b) => a.opacity >= b.opacity ? a : b);
    const def = art[dominant.name];
    const view = project(p, heading, dominant.name === 'front');
    // Aim the layers at the same head position as the cat rises or settles.
    // Vertical changes pivot at the desk so the paws retain their ground line.
    const target = { x: 0, y: 0, weight: 0 };
    for (const { name, opacity } of layers) {
      const head = art[name].head;
      const placement = project(p, heading, name === 'front');
      target.x += (CENTER_X + placement.x + (head[0] - CENTER_X) * placement.width) * opacity;
      target.y += head[1] * opacity;
      target.weight += opacity;
    }
    target.x /= target.weight;
    target.y /= target.weight;
    const now = performance.now();
    const draw = force || now - this.lastDraw >= 23;
    if (draw) this.lastDraw = now;
    const gl = this.gl;
    if (draw && gl && this.mesh && !gl.isContextLost()) {
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const { locations: u, length } = this.mesh;
      const currentPaws = [0, 1, 2, 3].map((i) => paw(p, i));
      for (const { name, opacity } of ready) {
        const spec: Art = art[name];
        const [x, y, w, h] = spec.box;
        const base = POSES[spec.neutral];
        const origin = project(p, heading, name === 'front');
        const height = clamp((FLOOR - target.y) / (FLOOR - spec.head[1]), 0.74, 1.26);
        const headX = CENTER_X + origin.x + (spec.head[0] - CENTER_X) * origin.width;
        const alignX = clamp((target.x - headX) / origin.width, -15, 15);
        const facing = Math.abs(Math.cos(heading * Math.PI));
        const blink = 1 - clamp(p.eye);
        const limbs = new Float32Array(16);
        const paws = spec.paws;
        if (paws) {
          const ordered = [2, 3, 0, 1].sort((a, b) => paws[a] - paws[b]);
          const strength = smooth(0.23, 0.90, opacity);
          ordered.forEach((limb, i) => {
            const footX = paws[limb];
            const left = i ? paws[ordered[i - 1]] : x;
            const right = i < ordered.length - 1 ? paws[ordered[i + 1]] : x + w;
            const [neutralX, neutralY] = neutralPaws[poseIndices[name]][limb];
            const [nextX, nextY] = currentPaws[limb];
            const to = clamp(footX + (nextX - neutralX) * strength, footX - (footX - left) * 0.41, footX + (right - footX) * 0.41);
            limbs.set([footX, to, clamp(nextY - neutralY, -16, 2) * strength, 0], 4 * i);
          });
        }
        const pitch = clamp(p.bodyRot - base.bodyRot, -15, 15) * radians * 0.6 * opacity;
        const tip = poseDelta('tail0', base.tail0, p.tail0) * 0.075;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture(gl, name));
        gl.activeTexture(gl.TEXTURE1);
        const closed = name === 'rest' ? this.texture(gl, 'closed') : null;
        gl.bindTexture(gl.TEXTURE_2D, closed ?? this.textures.get(name)!);

        gl.uniform4f(u.box, x, y, w, h);
        gl.uniform4f(u.projection, origin.x, origin.y, origin.width, height);
        gl.uniform4f(u.body, clamp(p.bodyY - base.bodyY, -7, 7) * 0.28 * opacity,
          p.bodySY - 1, pitch, (p.bodySX - 1) * opacity);
        gl.uniform4f(u.head, clamp(p.headX - base.headX, -10, 10) + alignX - (name === 'front' ? 0 : (1 - facing) * 10),
          clamp(p.headY - base.headY, -8, 11) * 0.7 + p.mouth * 1.4,
          clamp(p.headRot - base.headRot, -25, 25) * radians * 0.74 + (name === 'front' ? -origin.x * 0.001 : 0),
          name === 'front' ? 0 : (1 - facing) * 0.28);
        gl.uniform2f(u.pivot, ...spec.pivot);
        gl.uniform4fv(u['legs[0]'], limbs);
        gl.uniform2f(u.tail, Math.sin(p.tailPhase) * (p.tailWave + 0.2) * 0.42,
          (Math.cos(p.tailPhase * 1.2) * p.tailWave + tip) * (name === 'stand' ? 1 : 0.22));
        gl.uniform2f(u.ears, (p.earNear - base.earNear) * radians * 0.55, (p.earFar - base.earFar) * radians * 0.55);
        gl.uniform1f(u.opacity, opacity);
        gl.uniform1f(u.blink, smooth(0.05, 0.88, blink));
        gl.uniform1i(u.hasClosed, Number(Boolean(closed)));
        gl.uniform4f(u.eyes, (spec.eyes[0][0] - x) / w, (spec.eyes[0][1] - y) / h,
          (spec.eyes[1][0] - x) / w, (spec.eyes[1][1] - y) / h);
        gl.uniform2f(u.size, w, h);
        gl.uniform2f(u.gaze, p.pupilX * 1.2, p.pupilY * 0.9);
        gl.drawElements(gl.TRIANGLES, length, gl.UNSIGNED_SHORT, 0);
      }
    } else if (draw && this.fallback) {
      const ctx = this.fallback;
      ctx.setTransform(2, 0, 0, 2, -CAT_VIEW.x * 2, -CAT_VIEW.y * 2);
      ctx.clearRect(CAT_VIEW.x, CAT_VIEW.y, CAT_VIEW.width, CAT_VIEW.height);
      ctx.globalCompositeOperation = 'lighter';
      for (const { name, opacity } of ready) {
        const spec = art[name];
        const projection = project(p, heading, name === 'front');
        const closed = this.images.get('closed');
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.translate(CENTER_X + projection.x, FLOOR + projection.y);
        const heightScale = clamp((FLOOR - target.y) / (FLOOR - spec.head[1]), 0.74, 1.26);
        ctx.scale(projection.width, p.bodySY * heightScale);
        ctx.translate(-CENTER_X, -FLOOR);
        const [x, y, width, height] = spec.box;
        ctx.drawImage(this.images.get(name)!, x, y, width, height);
        if (name === 'rest' && closed?.naturalWidth) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = opacity * smooth(0.05, 0.88, 1 - p.eye);
          ctx.drawImage(closed, x, y, width, height);
        }
        ctx.restore();
      }
    }
    return {
      hit: def.hit,
      transform: `translate(${CENTER_X + view.x} ${view.y}) scale(${view.width} 1) translate(${-CENTER_X} 0)`,
      head: [target.x, target.y + view.y],
    };
  }
}
