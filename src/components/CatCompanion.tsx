import { forwardRef, useImperativeHandle, useRef } from 'react';
import { applyPose, pawOutline, type Pose, type RigParts } from '../cats/catRig';
import gingerBib from '../assets/cats/ginger-bib.webp';
import gingerCoat from '../assets/cats/ginger-coat.webp';
import gingerFront from '../assets/cats/ginger-front.webp';
import tabbyBib from '../assets/cats/tabby-bib.webp';
import tabbyCoat from '../assets/cats/tabby-coat.webp';
import tabbyFront from '../assets/cats/tabby-front.webp';
import tuxedoBib from '../assets/cats/tuxedo-bib.webp';
import tuxedoCoat from '../assets/cats/tuxedo-coat.webp';
import tuxedoFront from '../assets/cats/tuxedo-front.webp';
import CatHead from './CatHead';

export type Coat = 'tabby' | 'tuxedo' | 'ginger';

const COATS = {
  tabby: { fur: tabbyCoat, bib: tabbyBib, front: tabbyFront, edge: '#3c291c', light: '#ffe3b4', rings: '#342219' },
  tuxedo: { fur: tuxedoCoat, bib: tuxedoBib, front: tuxedoFront, edge: '#1e1712', light: '#dfbea0', rings: null },
  ginger: { fur: gingerCoat, bib: gingerBib, front: gingerFront, edge: '#733e24', light: '#ffe5bf', rings: '#8c471f' },
};

const TORSO = 'M49 81 C56 70 66 66 80 65 C93 63 104 65 114 64 C125 63 135 64 145 69 C155 73 160 84 157 96 C154 109 149 117 136 118 C124 119 113 119 102 118 C90 118 79 117 68 115 C55 113 45 106 44 96 C44 90 46 85 49 81Z';
const BIB = 'M141 71 C151 71 159 79 157 94 C154 107 149 116 140 118 C132 120 126 116 122 111 C127 107 129 100 132 95 C130 92 133 87 135 83 C137 80 141 76 141 71Z';
const PAW = pawOutline((x, y) => `${x} ${y}`);

export interface CatHandle {
  apply(p: Pose, heading: number): void;
  svg(): SVGSVGElement | null;
  headElement(): SVGGElement | null;
}

interface Props {
  coat: Coat;
  id: string;
  label: string;
  action: string;
  onTap(): void;
}

/** The textured body and head share the same joints as the action director. */
const CatCompanion = forwardRef<CatHandle, Props>(function CatCompanion({ coat, id, label, action, onTap }, ref) {
  const c = COATS[coat];
  const r = useRef<Partial<Record<string, SVGElement | null>>>({});
  const svgRef = useRef<SVGSVGElement>(null);
  const set = (key: string) => (el: SVGElement | null) => {
    r.current[key] = el;
  };

  useImperativeHandle(ref, () => {
    const g = r.current as Record<string, SVGElement>;
    const legs = (key: string) => ({
      top: g[`${key}Top`] as SVGGElement,
      shape: g[`${key}Shape`] as SVGPathElement,
      paw: g[`${key}Paw`] as SVGGElement,
    });
    const parts: RigParts = {
      root: g.root as SVGGElement,
      shadow: g.shadow as SVGGElement,
      profile: g.profile as SVGGElement,
      front: g.front as SVGGElement,
      body: g.body as SVGGElement,
      torso: g.torso as SVGGElement,
      head: g.head as SVGGElement,
      earFar: g.earFar as SVGGElement,
      earNear: g.earNear as SVGGElement,
      eyes: [g.eye0 as SVGGElement, g.eye1 as SVGGElement],
      pupils: [g.pupil0, g.pupil1],
      mouthOpen: g.mouthOpen as SVGGElement,
      tongue: g.tongue as SVGGElement,
      legs: { fn: legs('fn'), ff: legs('ff'), hn: legs('hn'), hf: legs('hf') },
      tail: {
        shape: g.tailShape as SVGPathElement,
        volume: g.tailVolume as SVGPathElement,
        fur: (g.tailFur as SVGPathElement) ?? null,
        rings: (g.tailRings as SVGPathElement) ?? null,
      },
    };
    return {
      apply: (p, heading) => applyPose(parts, p, heading),
      svg: () => svgRef.current,
      headElement: () => parts.frontDominant ? g.frontHead as SVGGElement : parts.head,
    };
  }, [coat]);

  const paint = (name: string) => `url(#${id}-${name})`;
  const edge = { stroke: c.edge, strokeWidth: 0.65, strokeOpacity: 0.28 };
  const tuxedo = coat === 'tuxedo';
  const leg = (k: 'fn' | 'ff' | 'hn' | 'hf') => {
    const front = k === 'fn' || k === 'ff';
    const far = k === 'ff' || k === 'hf';
    const whiteLeg = front && tuxedo;
    const shapeId = `${id}-${k}`;
    return (
      <g ref={set(`${k}Top`)} opacity={far ? 0.94 : 1}>
        <defs><path id={shapeId} ref={set(`${k}Shape`)} /></defs>
        <g mask={far ? undefined : paint('limb-fade')}>
          <use href={`#${shapeId}`} fill={paint(whiteLeg ? 'bib' : 'limb')} />
          <use href={`#${shapeId}`} fill={paint(far ? 'recede' : 'round')} />
        </g>
        <g ref={set(`${k}Paw`)}>
          {!whiteLeg && (
            <g mask={paint('sock-fade')} opacity={tuxedo ? 0.96 : 0.49}>
              <path d={PAW} fill={paint('bib')} />
              <path d={PAW} fill={paint(far ? 'recede' : 'paw-shade')} />
            </g>
          )}
          <path d="M2.5 4.2Q3.4 5 3.3 6.5M6 3.9Q6.8 4.9 6.6 6.2" fill="none" stroke={c.edge} strokeWidth=".55" opacity=".23" strokeLinecap="round" />
        </g>
      </g>
    );
  };

  return (
    <button type="button" className={`cat cat-${coat}`} data-action={action} aria-label={label} onClick={onTap}>
      <svg ref={svgRef} viewBox="0 0 220 150" width="220" height="150" aria-hidden="true" focusable="false">
        <defs>
          {([
            ['coat', c.fur, '14 42 330 267'],
            ['limb', c.fur, '108 64 116 238'],
            ['tail', c.fur, '28 55 294 237'],
            ['bib', c.bib, '100 32 160 282'],
          ] as const).map(([name, image, crop]) => (
            <pattern key={name} id={`${id}-${name}`} width="1" height="1" viewBox={crop} preserveAspectRatio="none">
              <image href={image} width="360" height="360" />
            </pattern>
          ))}
          <linearGradient id={`${id}-torso-light`} x2=".33" y2="1">
            <stop stopColor={c.light} stopOpacity=".26" />
            <stop offset=".42" stopColor={c.light} stopOpacity="0" />
            <stop offset=".75" stopColor={c.edge} stopOpacity=".04" />
            <stop offset="1" stopColor={c.edge} stopOpacity=".49" />
          </linearGradient>
          <linearGradient id={`${id}-round`}>
            <stop stopColor={c.edge} stopOpacity=".38" />
            <stop offset=".38" stopColor={c.edge} stopOpacity=".1" />
            <stop offset=".69" stopColor={c.light} stopOpacity=".14" />
            <stop offset="1" stopColor={c.edge} stopOpacity=".18" />
          </linearGradient>
          <linearGradient id={`${id}-recede`}>
            <stop stopColor={c.edge} stopOpacity=".66" />
            <stop offset="1" stopColor={c.edge} stopOpacity=".32" />
          </linearGradient>
          <linearGradient id={`${id}-paw-shade`} x2=".2" y2="1">
            <stop stopColor={c.edge} stopOpacity=".32" />
            <stop offset=".4" stopColor={c.light} stopOpacity=".08" />
            <stop offset="1" stopColor={c.edge} stopOpacity=".23" />
          </linearGradient>
          <radialGradient id={`${id}-shadow`}>
            <stop stopColor="#2e2019" stopOpacity=".46" />
            <stop offset=".46" stopColor="#33231b" stopOpacity=".28" />
            <stop offset="1" stopColor="#352820" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-bib-fade`} cx=".76" cy=".67" r=".72">
            <stop offset=".16" stopColor="white" />
            <stop offset=".69" stopColor="white" stopOpacity=".86" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-limb-alpha`} gradientUnits="userSpaceOnUse" x1="0" y1="-20" x2="0" y2="11">
            <stop stopColor="white" stopOpacity="0" />
            <stop offset=".4" stopColor="white" stopOpacity=".18" />
            <stop offset="1" stopColor="white" />
          </linearGradient>
          <mask id={`${id}-limb-fade`} maskUnits="userSpaceOnUse" x="-70" y="-40" width="140" height="116">
            <rect x="-70" y="-40" width="140" height="116" fill={paint('limb-alpha')} />
          </mask>
          <linearGradient id={`${id}-sock-alpha`} x1="0" y1="0" x2=".15" y2="1">
            <stop offset=".12" stopColor="white" stopOpacity="0" />
            <stop offset=".58" stopColor="white" stopOpacity=".46" />
            <stop offset=".9" stopColor="white" />
          </linearGradient>
          <mask id={`${id}-sock-fade`}>
            <path d={PAW} fill={paint('sock-alpha')} />
          </mask>
          <mask id={`${id}-bib-mask`} mask-type="alpha">
            <path d={BIB} fill={paint('bib-fade')} />
          </mask>
          <clipPath id={`${id}-torso-clip`}>
            <path d={TORSO} />
          </clipPath>
        </defs>
        <g ref={set('shadow')} className="cat-shadow">
          <ellipse cx="106" cy="139" rx="71" ry="11" fill={paint('shadow')} />
          <ellipse cx="109" cy="139" rx="57" ry="3.2" fill={paint('shadow')} opacity=".82" />
        </g>
        <g ref={set('root')} className="cat-figure">
          <g ref={set('profile')}>
            <g ref={set('body')}>
              {leg('hf')}
              {leg('ff')}
              <path ref={set('tailShape')} fill={paint('tail')} {...edge} />
              <path ref={set('tailVolume')} fill={paint('round')} />
              {c.rings && <path ref={set('tailRings')} fill="none" stroke={c.rings} strokeWidth="2.8" strokeLinecap="round" opacity=".19" />}
              <path ref={set('tailFur')} fill="none" stroke={c.edge} strokeWidth=".62" strokeLinecap="round" opacity=".3" />
              <g ref={set('torso')}>
                <path d={TORSO} fill={paint('coat')} {...edge} />
                <path d={BIB} fill={paint('bib')} mask={paint('bib-mask')} clipPath={paint('torso-clip')} opacity={tuxedo ? 1 : 0.64} />
                <path d={TORSO} fill={paint('torso-light')} />
                <path d="M54 79q8-8 17-10m-10 7q8-7 15-8m8-2q7-1 13 0m21 0q10-2 19 0m-1 1q7 0 12 5"
                  fill="none" stroke={c.light} strokeWidth=".44" strokeLinecap="round" opacity=".29" />
              </g>
              {leg('hn')}
              {leg('fn')}
              <CatHead coat={coat} id={id} setPart={set} />
            </g>
          </g>
          <g ref={set('front')} className="cat-front" visibility="hidden">
            <image href={c.front} x="-32" y="25" width="64" height="114" preserveAspectRatio="none" />
            <g ref={set('frontHead')} aria-hidden="true">
              <rect x="-24" y="27" width="48" height="48" fill="none" pointerEvents="none" />
            </g>
          </g>
        </g>
      </svg>
    </button>
  );
});

export default CatCompanion;
