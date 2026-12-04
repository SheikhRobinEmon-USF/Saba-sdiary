type Point = readonly [number, number];
type Box = readonly [number, number, number, number];

const boundary: readonly Point[] = [
  [0, 0], [.5, 0], [1, 0], [1, .5], [1, 1], [.5, 1], [0, 1], [0, .5],
];

const normalize = ([x, y]: Point, [left, top, width, height]: Box): Point => [
  (x - left) / width,
  (y - top) / height,
];

/** Register two photos in anatomical coordinates using locally weighted affine fits. */
export function registerPose(
  grid: Float32Array,
  columns: number,
  from: readonly Point[],
  fromBox: Box,
  to: readonly Point[],
  toBox: Box,
): Float32Array {
  const source = [...from.map((point) => normalize(point, fromBox)), ...boundary];
  const target = [...to.map((point) => normalize(point, toBox)), ...boundary];
  const weights = new Float64Array(source.length);
  const result = new Float32Array(grid.length);

  for (let i = 0; i < grid.length; i += 2) {
    const x = grid[i];
    const y = grid[i + 1];
    if (x === 0 || x === 1 || y === 0 || y === 1) {
      result.set([x, y], i);
      continue;
    }

    let total = 0;
    let sourceX = 0;
    let sourceY = 0;
    let targetX = 0;
    let targetY = 0;
    for (let j = 0; j < source.length; j++) {
      const [a, b] = source[j];
      const [c, d] = target[j];
      const distance = (x - a) ** 2 + (y - b) ** 2 + .0016;
      const weight = 1 / (distance * distance);
      weights[j] = weight;
      total += weight;
      sourceX += a * weight;
      sourceY += b * weight;
      targetX += c * weight;
      targetY += d * weight;
    }
    sourceX /= total;
    sourceY /= total;
    targetX /= total;
    targetY /= total;

    let xx = 0;
    let xy = 0;
    let yy = 0;
    let ux = 0;
    let uy = 0;
    let vx = 0;
    let vy = 0;
    for (let j = 0; j < source.length; j++) {
      const a = source[j][0] - sourceX;
      const b = source[j][1] - sourceY;
      const c = target[j][0] - targetX;
      const d = target[j][1] - targetY;
      const weight = weights[j] / total;
      xx += a * a * weight;
      xy += a * b * weight;
      yy += b * b * weight;
      ux += a * c * weight;
      uy += b * c * weight;
      vx += a * d * weight;
      vy += b * d * weight;
    }
    const det = xx * yy - xy * xy;
    const dx = x - sourceX;
    const dy = y - sourceY;
    const first = (yy * dx - xy * dy) / det;
    const second = (xx * dy - xy * dx) / det;
    result[i] = targetX + ux * first + uy * second;
    result[i + 1] = targetY + vx * first + vy * second;
  }

  // Limit the registration where a feature is tucked out of view. Keep the
  // rows and columns ordered so the same patch of fur cannot turn inside out.
  const stride = (columns + 1) * 2;
  let strength = 1;
  for (let i = 0; i < grid.length; i += 2) {
    const limits = [[i + 2, 0], [i + stride, 1]] as const;
    for (const [neighbor, axis] of limits) {
      if (neighbor >= grid.length) continue;
      const span = grid[neighbor + axis] - grid[i + axis];
      if (span <= 0) continue;
      const change = result[neighbor + axis] - result[i + axis] - span;
      const shear = Math.abs(result[neighbor + 1 - axis] - result[i + 1 - axis]);
      if (change < 0) strength = Math.min(strength, .62 * span / -change);
      if (shear > 0) strength = Math.min(strength, .84 * span / shear);
    }
  }
  for (let i = 0; i < result.length; i++) result[i] = grid[i] + strength * (result[i] - grid[i]);
  return result;
}

/** A turn changes what is visible. Match the eyes with ordered horizontal and
 * vertical coordinates so the body can foreshorten without folding the face. */
export function registerTurn(
  grid: Float32Array,
  from: readonly [Point, Point],
  fromBox: Box,
  to: readonly [Point, Point],
  toBox: Box,
): Float32Array {
  const [left, right] = from.map((point) => normalize(point, fromBox));
  const [nextLeft, nextRight] = to.map((point) => normalize(point, toBox));
  const eyeRow = (left[1] + right[1]) / 2;
  const nextEyeRow = (nextLeft[1] + nextRight[1]) / 2;
  const horizontal: readonly Point[] = [[0, 0], [left[0], nextLeft[0]], [right[0], nextRight[0]], [1, 1]];
  const vertical: readonly Point[] = [[0, 0], [eyeRow, nextEyeRow], [1, 1]];
  const map = (value: number, points: readonly Point[]) => {
    const at = points.findIndex(([x]) => value <= x);
    if (at < 1) return value;
    const [x0, y0] = points[at - 1];
    const [x1, y1] = points[at];
    return y0 + (y1 - y0) * (value - x0) / (x1 - x0);
  };
  return grid.map((value, index) => map(value, index % 2 === 0 ? horizontal : vertical));
}
