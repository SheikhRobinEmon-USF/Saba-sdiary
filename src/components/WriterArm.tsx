import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { COATS, type Coat } from './CatCompanion';

export interface WriterArmHandle {
  /** reach up and take the quill (true) or let go and draw the paw back (false) */
  setHeld(held: boolean): void;
}

interface Props {
  coat: Coat;
  /** writer cat's shoulder in layer px, with her drawing scale */
  shoulder(): { x: number; y: number; scale: number } | null;
  /** where the paw holds the quill, in layer px */
  grip(): { x: number; y: number; visible: boolean } | null;
}

const f = (n: number) => n.toFixed(1);

/**
 * The writer cat's foreleg: a long, fluffy, slightly bent limb from her
 * shoulder up to the quill, with her paw curled round the barrel. It follows
 * the quill every frame, reaches out when she picks the pen up and draws back
 * when she puts it down.
 */
const WriterArm = forwardRef<WriterArmHandle, Props>(function WriterArm({ coat, shoulder, grip }, ref) {
  const c = COATS[coat];
  const svgRef = useRef<SVGSVGElement>(null);
  const armRef = useRef<SVGPathElement>(null);
  const shadeRef = useRef<SVGPathElement>(null);
  const furRef = useRef<SVGPathElement>(null);
  const ringsRef = useRef<SVGPathElement>(null);
  const pawRef = useRef<SVGGElement>(null);
  const state = useRef({ held: false, reach: 0, raf: 0, last: 0 });
  const props = useRef({ shoulder, grip });
  props.current = { shoulder, grip };

  const draw = () => {
    const st = state.current;
    const svg = svgRef.current;
    const s0 = props.current.shoulder();
    const g = props.current.grip();
    if (!svg || !s0 || !g || st.reach <= 0.001 || !g.visible) {
      if (svg) svg.style.opacity = '0';
      return;
    }
    svg.style.opacity = '1';
    const e = 1 - Math.pow(1 - st.reach, 3);
    const px = s0.x + (g.x - s0.x) * e;
    const py = s0.y + (g.y - s0.y) * e;
    const dx = px - s0.x;
    const dy = py - s0.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    // normal pointing to the cat's outer side (to the right of the limb)
    const nx = -uy;
    const ny = ux;
    const s = s0.scale;
    const w0 = 6 * s;
    const w1 = 4.4 * s;
    // an elbow: the limb bows outward a little, more when it is short
    const bow = Math.min(len * 0.12, 22 * s) + 4 * s;
    const mx = s0.x + dx * 0.5 + nx * bow;
    const my = s0.y + dy * 0.5 + ny * bow;
    const wm = (w0 + w1) / 2 + 0.6 * s;
    const outline =
      `M${f(s0.x + nx * w0)} ${f(s0.y + ny * w0)}` +
      `Q${f(mx + nx * wm)} ${f(my + ny * wm)} ${f(px + nx * w1)} ${f(py + ny * w1)}` +
      `L${f(px - nx * w1)} ${f(py - ny * w1)}` +
      `Q${f(mx - nx * wm)} ${f(my - ny * wm)} ${f(s0.x - nx * w0)} ${f(s0.y - ny * w0)}Z`;
    armRef.current?.setAttribute('d', outline);
    const sh = 0.45;
    shadeRef.current?.setAttribute(
      'd',
      `M${f(s0.x + nx * w0)} ${f(s0.y + ny * w0)}Q${f(mx + nx * wm)} ${f(my + ny * wm)} ${f(px + nx * w1)} ${f(py + ny * w1)}` +
        `L${f(px + nx * w1 * sh)} ${f(py + ny * w1 * sh)}Q${f(mx + nx * wm * sh)} ${f(my + ny * wm * sh)} ${f(s0.x + nx * w0 * sh)} ${f(s0.y + ny * w0 * sh)}Z`,
    );
    // fur tufts along the outer edge and tabby rings across the limb
    let fur = '';
    let rings = '';
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const bx = (1 - t) * (1 - t) * s0.x + 2 * (1 - t) * t * mx + t * t * px;
      const by = (1 - t) * (1 - t) * s0.y + 2 * (1 - t) * t * my + t * t * py;
      const w = w0 + (w1 - w0) * t;
      fur += `M${f(bx + nx * w)} ${f(by + ny * w)}l${f(nx * 2.4 * s - ux * 3 * s)} ${f(ny * 2.4 * s - uy * 3 * s)}`;
      if (i % 3 === 0) rings += `M${f(bx + nx * w * 0.95)} ${f(by + ny * w * 0.95)}Q${f(bx + ux * 2.5 * s)} ${f(by + uy * 2.5 * s)} ${f(bx - nx * w * 0.95)} ${f(by - ny * w * 0.95)}`;
    }
    furRef.current?.setAttribute('d', fur);
    ringsRef.current?.setAttribute('d', rings);
    const ang = (Math.atan2(uy, ux) * 180) / Math.PI;
    pawRef.current?.setAttribute('transform', `translate(${f(px)} ${f(py)}) rotate(${f(ang)}) scale(${(s * 0.66).toFixed(3)})`);
    // curl the toes round the barrel once she has hold of it
    pawRef.current?.setAttribute('data-grip', e > 0.92 ? 'closed' : 'open');
  };

  const loop = (now: number) => {
    const st = state.current;
    const dt = Math.min(64, now - st.last);
    st.last = now;
    const target = st.held ? 1 : 0;
    const speed = st.held ? dt / 260 : dt / 380;
    st.reach = target > st.reach ? Math.min(1, st.reach + speed) : Math.max(0, st.reach - speed);
    draw();
    if (st.held || st.reach > 0) st.raf = requestAnimationFrame(loop);
    else st.raf = 0;
  };

  useImperativeHandle(ref, () => ({
    setHeld(held: boolean) {
      const st = state.current;
      st.held = held;
      if (!st.raf) {
        st.last = performance.now();
        st.raf = requestAnimationFrame(loop);
      }
    },
  }));

  useEffect(() => () => cancelAnimationFrame(state.current.raf), []);

  return (
    <svg ref={svgRef} className="writer-arm" aria-hidden="true" focusable="false" style={{ opacity: 0 }}>
      <path ref={armRef} fill={c.fur} stroke={c.line} strokeWidth="1.6" strokeLinejoin="round" />
      <path ref={shadeRef} fill={c.shade} opacity=".35" />
      {c.stripe && <path ref={ringsRef} fill="none" stroke={c.stripe} strokeWidth="2.6" strokeLinecap="round" opacity=".4" />}
      <path ref={furRef} fill="none" stroke={c.line} strokeWidth=".8" strokeLinecap="round" opacity=".5" />
      <g ref={pawRef} className="writer-paw">
        {/* the paw, seen from the back, wrapped round the quill */}
        <path d="M-9 -8 C-3 -12.5 7 -12 11 -6 C14 -1 14 4 11 8 C7 12.5 -3 12.5 -9 8 C-11.5 4 -11.5 -4 -9 -8 Z" fill={c.paw} stroke={c.line} strokeWidth="1.5" />
        <g className="paw-toes" fill="none" stroke={c.line} strokeWidth="1.1" strokeLinecap="round">
          <path d="M6 -9.5 C9 -8 10.5 -5.5 10.6 -3.4 M7.8 -2.6 C11 -1.6 12.4 1 12.2 3.4 M6.6 4.2 C9.6 5.6 10.6 8 10 10" />
        </g>
        <path d="M-6 -5 C-2 -8 3 -8 6 -6" stroke="#fff" strokeWidth="1.3" fill="none" opacity=".6" strokeLinecap="round" />
      </g>
    </svg>
  );
});

export default WriterArm;
