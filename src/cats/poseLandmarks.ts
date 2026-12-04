type PoseLandmark = readonly [x: number, y: number];

/** Matching landmarks in each illustration's original 220 × 150 art space. */
const landmarks = [
  // Landmark          Standing    Sitting     Resting
  ['nearEarTip',        [149, 38], [123, 21], [135, 59]],
  ['farEarTip',         [186, 34], [165, 17], [187, 58]],
  ['forehead',         [173, 52], [144, 42], [161, 76]],
  ['nearEye',           [169, 64], [142, 53], [154, 88]],
  ['farEye',            [184, 63], [159, 52], [174, 88]],
  ['nose',              [179, 73], [154, 62], [166, 99]],
  ['chin',              [170, 84], [147, 75], [160, 110]],
  ['collar',            [161, 94], [143, 84], [162, 123]],
  ['withers',           [141, 70], [117, 69], [128, 82]],
  ['nearShoulder',      [139, 94], [123, 94], [131, 115]],
  ['midBack',           [108, 71], [97, 85], [102, 79]],
  ['nearHip',           [78, 84], [95, 108], [66, 101]],
  ['belly',             [111, 111], [116, 116], [105, 119]],
  ['nearForeWrist',     [139, 128], [131, 126], [136, 130]],
  ['nearForePaw',       [145, 138], [132, 137], [150, 136]],
  ['farForePaw',        [167, 137], [149, 137], [175, 135]],
  ['nearHindPaw',       [71, 138], [114, 137], [68, 133]],
  ['farHindPaw',        [101, 137], [102, 134], [90, 134]],
  ['tailRoot',          [68, 81], [79, 126], [51, 117]],
] as const satisfies ReadonlyArray<readonly [string, PoseLandmark, PoseLandmark, PoseLandmark]>;

// A tucked or obscured feature retains a projected position inside the body.
export const POSE_LANDMARKS = {
  stand: landmarks.map((entry) => entry[1]),
  sit: landmarks.map((entry) => entry[2]),
  rest: landmarks.map((entry) => entry[3]),
} as const;
