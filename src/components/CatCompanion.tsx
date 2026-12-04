import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { Pose } from '../cats/catRig';
import { CAT_VIEW, CatSurface, type Coat } from '../cats/catSurface';

export type { Coat } from '../cats/catSurface';

export interface CatHandle {
  apply(p: Pose, heading: number): void;
  resize(scale: number): void;
  headElement(): SVGGElement | null;
}

interface Props {
  coat: Coat;
  id: string;
  label: string;
  action: string;
  onTap(): void;
}

const canvasStyle = { left: CAT_VIEW.x, top: CAT_VIEW.y, width: CAT_VIEW.width, height: CAT_VIEW.height };

/** The body is deformed on one textured surface, with a separate floor shadow. */
const CatCompanion = forwardRef<CatHandle, Props>(function CatCompanion({ coat, id, label, action, onTap }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const backup = useRef<HTMLCanvasElement>(null);
  const hit = useRef<SVGPathElement>(null);
  const head = useRef<SVGGElement>(null);
  const shadow = useRef<SVGGElement>(null);
  const surface = useRef<CatSurface | null>(null);
  const backingScale = useRef(1);

  useLayoutEffect(() => {
    if (!canvas.current || !backup.current) return;
    const next = new CatSurface(canvas.current, backup.current, coat);
    next.resize(backingScale.current);
    surface.current = next;
    return () => {
      next.dispose();
      surface.current = null;
    };
  }, [coat]);

  useImperativeHandle(ref, () => ({
    apply(p, heading) {
      const frame = surface.current?.paint(p, heading);
      if (!frame) return;
      if (hit.current?.getAttribute('d') !== frame.hit) hit.current?.setAttribute('d', frame.hit);
      hit.current?.setAttribute('transform', frame.transform);
      head.current?.setAttribute('transform', `translate(${frame.head.join(' ')})`);
      shadow.current?.setAttribute('opacity', (1 / (1 + Math.max(0, -p.y) / 28)).toFixed(2));
    },
    resize(scale) {
      backingScale.current = scale;
      surface.current?.resize(scale);
    },
    headElement: () => head.current,
  }), []);

  return (
    <button type="button" className={`cat cat-${coat}`} data-action={action} aria-label={label} onClick={onTap}>
      <svg className="cat-shadow" viewBox="0 0 220 150" width="220" height="150" aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-shadow`}>
            <stop stopColor="#2e2019" stopOpacity=".42" />
            <stop offset=".45" stopColor="#33231b" stopOpacity=".25" />
            <stop offset="1" stopColor="#352820" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g ref={shadow}>
          <ellipse cx="110" cy="138" rx="72" ry="8" fill={`url(#${id}-shadow)`} />
          <ellipse cx="110" cy="138" rx="51" ry="2.8" fill={`url(#${id}-shadow)`} />
        </g>
      </svg>
      <canvas ref={canvas} className="cat-surface" width={CAT_VIEW.width} height={CAT_VIEW.height} style={canvasStyle} aria-hidden="true" />
      <canvas ref={backup} className="cat-surface" width={CAT_VIEW.width} height={CAT_VIEW.height} style={canvasStyle} aria-hidden="true" />
      <svg className="cat-hit" viewBox="0 0 220 150" width="220" height="150" aria-hidden="true">
        <path className="cat-hit-shape" ref={hit} fill="transparent" />
        <g ref={head}><rect x="-12" y="-12" width="24" height="24" fill="none" /></g>
      </svg>
    </button>
  );
});

export default CatCompanion;
