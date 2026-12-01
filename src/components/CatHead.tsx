import type { Coat } from './CatCompanion';

type Point = readonly [number, number];
type Rect = readonly [x: number, y: number, width: number, height: number];
type Layer = { bounds: Rect; pivot: Point };
type HeadArt = {
  face: Rect;
  ears: readonly [Layer, Layer];
  eyes: readonly [Layer & { pupil: Rect }, Layer & { pupil: Rect }];
  mouth: Point;
};

// Bounds and landmarks follow each photograph's features in head-local SVG units.
const ART: Record<Coat, HeadArt> = {
  tabby: {
    face: [-11.625, -41.625, 62.875, 56.125],
    ears: [
      { bounds: [-11.625, -49.75, 29.75, 30.125], pivot: [2.25, -28.875] },
      { bounds: [24.25, -48.5, 27, 25.625], pivot: [37.875, -33.125] },
    ],
    eyes: [
      { bounds: [12.75, -22.125, 13.875, 11.125], pivot: [19.625, -15.5], pupil: [20.25, -17.375, 1.25, 1.875] },
      { bounds: [32.375, -22.5, 10.375, 10.875], pivot: [37.5, -16], pupil: [36.625, -17.375, 0.875, 1.875] },
    ],
    mouth: [32.375, -2.25],
  },
  tuxedo: {
    face: [-12.75, -41.25, 64, 55.75],
    ears: [
      { bounds: [-12.75, -49.5, 27.625, 29], pivot: [0, -29.5] },
      { bounds: [23.25, -49, 28, 25.625], pivot: [37.125, -33.625] },
    ],
    eyes: [
      { bounds: [11.375, -21.25, 13.375, 11.125], pivot: [18, -14.625], pupil: [18.75, -16.25, 1.125, 1.875] },
      { bounds: [31.125, -21.75, 10.375, 11.125], pivot: [36.25, -15.125], pupil: [35.625, -16.75, 1, 1.875] },
    ],
    mouth: [31.25, -1.625],
  },
  ginger: {
    face: [-12.75, -41.375, 63.75, 55.875],
    ears: [
      { bounds: [-12.75, -48.375, 29.5, 28.875], pivot: [1.25, -28.875] },
      { bounds: [22.625, -49.25, 27.125, 26.375], pivot: [35.625, -33.375] },
    ],
    eyes: [
      { bounds: [11.625, -21.375, 13.125, 10.625], pivot: [18.125, -15], pupil: [18.5, -16.375, 1.25, 1.875] },
      { bounds: [30.125, -21.875, 10.125, 10.875], pivot: [35.125, -15.375], pupil: [34.75, -17.25, 0.9375, 1.8125] },
    ],
    mouth: [30.75, -2],
  },
};

const RIBBON = {
  tabby: { light: '#bd8894', shadow: '#70404b' },
  tuxedo: { light: '#925761', shadow: '#4b2932' },
  ginger: { light: '#ba9256', shadow: '#6a482a' },
};
const IMAGES = import.meta.glob<string>('../assets/cats/heads/*.webp', { eager: true, import: 'default', query: '?url' });

interface HeadProps {
  coat: Coat;
  id: string;
  setPart(name: string): (part: SVGElement | null) => void;
  resting?: boolean;
}

interface PhotoLayerProps {
  name: string;
  bounds: Rect;
  offsetX?: number;
  offsetY?: number;
}

function PhotoLayer({ name, bounds: [x, y, width, height], offsetX = 0, offsetY = 0 }: PhotoLayerProps) {
  return (
    <image
      href={IMAGES[`../assets/cats/heads/${name}.webp`]}
      x={x + offsetX}
      y={y + offsetY}
      width={width}
      height={height}
      preserveAspectRatio="none"
    />
  );
}

function Collar({ coat, id }: Pick<HeadProps, 'coat' | 'id'>) {
  const color = RIBBON[coat];
  const satin = `${id}-collar-satin`;
  const brass = `${id}-collar-brass`;
  return (
    <g>
      <defs>
        <linearGradient id={satin} x1="0" y1="0" x2="0.25" y2="1">
          <stop stopColor={color.shadow} />
          <stop offset=".32" stopColor={color.light} />
          <stop offset=".58" stopColor={color.light} />
          <stop offset="1" stopColor={color.shadow} />
        </linearGradient>
        <radialGradient id={brass} cx=".36" cy=".27" r=".72">
          <stop stopColor="#f0d9a3" />
          <stop offset=".45" stopColor="#b89051" />
          <stop offset="1" stopColor="#554022" />
        </radialGradient>
      </defs>
      <path d="M-2 4C5 8 17 12 30 9L29 12C16 15 5 10 0 8Z" fill={`url(#${satin})`} />
      <g transform="translate(23 12)">
        {coat === 'tabby' && (
          <>
            <path d="M-1 1l-4 7 2.6-.9L-.9 8l2.2-7M1 1l2.7 7 1.1-1.1 2.5.7L2.5.2" fill={`url(#${satin})`} />
            <path d="M.3-.5C-3.6-4.2-9-4.2-8.7 0c.2 4 4.8 3.2 9-.5C4.2-4.2 9.5-4 9 0c-.5 3.7-5.2 2.7-8.7-.5Z" fill={`url(#${satin})`} />
            <path d="M-6.5-.9C-4.4-1.4-2-.7-1.1.1m3-.3C3.4-1.3 5.5-1.5 7-1" fill="none" stroke={color.shadow} strokeWidth=".55" opacity=".8" />
            <ellipse cy=".1" rx="1.65" ry="1.5" fill={color.light} />
          </>
        )}
        {coat === 'tuxedo' && (
          <>
            <path d="M0-1v2" stroke="#a48349" strokeWidth="1.3" />
            <circle cy="3.2" r="3.35" fill={`url(#${brass})`} />
            <path d="M-1.75 4.5Q0 4.85 1.75 4.5m-1.75.6v.6" fill="none" stroke="#48341d" strokeWidth=".7" strokeLinecap="round" />
          </>
        )}
        {coat === 'ginger' && (
          <>
            <path d="M0-1v2" stroke="#a48349" strokeWidth="1.3" />
            <path d="M0 6.8C-2.2 5.4-4 3.7-4 2.3C-4 .6-1.3-.1 0 2.1C1.3-.1 4 .6 4 2.3C4 3.7 2.2 5.4 0 6.8Z" fill={`url(#${brass})`} />
          </>
        )}
      </g>
    </g>
  );
}

export default function CatHead({ coat, id, setPart, resting = false }: HeadProps) {
  const art = ART[coat];
  const [mouthX, mouthY] = art.mouth;

  return (
    <g ref={setPart('head')}>
      {art.ears.map(({ bounds, pivot: [x, y] }, index) => {
        const near = index === 0;
        const rigX = near ? 33 : 8;
        return (
          <g key={index} transform={`translate(${x - rigX} ${y + 30})`}>
            <g ref={setPart(near ? 'earNear' : 'earFar')}>
              <PhotoLayer name={`${coat}-ear-${index}`} bounds={bounds} offsetX={rigX - x} offsetY={-30 - y} />
            </g>
          </g>
        );
      })}
      <PhotoLayer name={`${coat}-face`} bounds={art.face} />
      {/* The base photograph has relaxed, closed lids. Each eye opens toward its own lower lid. */}
      {art.eyes.map(({ bounds, pivot: [x, y], pupil: [px, py, rx, ry] }, index) => {
        const rigX = index === 0 ? 12 : 29;
        return (
          <g key={index} transform={`translate(${x - rigX} ${y + 16})`}>
            <g ref={setPart(`eye${index}`)} transform={`translate(${rigX} -16)`} opacity={resting ? 0 : undefined}>
              <PhotoLayer name={`${coat}-eye-${index}`} bounds={bounds} offsetX={-x} offsetY={-y} />
              <g transform={`translate(${px - x} ${py - y})`}>
                <g ref={setPart(`pupil${index}`)} transform="scale(1.4 1)">
                  <ellipse rx={rx / 1.4} ry={ry} fill="#15110c" />
                </g>
                <ellipse cx="-.38" cy="-1.14" rx=".55" ry=".61" fill="#fff8db" opacity=".9" />
                <circle cx=".25" cy="-.42" r=".17" fill="#fff8db" opacity=".72" />
              </g>
            </g>
          </g>
        );
      })}
      <g transform={`translate(${mouthX - 22} ${mouthY + 2})`}>
        <g ref={setPart('mouthOpen')} opacity="0">
          <path d="M-3.9 .1C-1.8-.9 1.8-.9 3.9 0C4.2 2.2 2.9 6.2.2 6.7C-2.5 6.2-4.4 3-3.9 .1Z" fill="#442421" />
          <path d="M-2.65 4.7C-1.35 3.45 1.28 3.23 2.56 4.45C1.87 5.65.98 6.24.22 6.29C-1.02 6.18-1.96 5.7-2.65 4.7Z" fill="#a86669" />
          <path d="M-2.6 0l.6 1.6.59-1.76M2.65-.05l-.5 1.6L1.65-.3" fill="#e1ceb8" />
        </g>
      </g>
      <g transform={`translate(${mouthX - 24.3} ${mouthY + 1.8})`}>
        <g ref={setPart('tongue')} opacity="0">
          <path d="M-2 0C-2 3 .1 5.9 1.6 4.82C3.13 3.65 2.65 1.33 1.5-.15Z" fill="#b8797c" />
          <path d="M.16 .87C.26 2.33.84 3.36 1.2 3.71" fill="none" stroke="#905257" strokeWidth=".38" />
        </g>
      </g>
      <Collar coat={coat} id={id} />
    </g>
  );
}
