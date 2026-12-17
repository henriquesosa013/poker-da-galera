import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { formatMoney } from '../lib/betting';

/** Numero que conta subindo (ou descendo) ate o novo valor. */
export function AnimatedNumber({ value }) {
  const ref = useRef(null);
  const current = useRef({ v: value });
  useEffect(() => {
    const tween = gsap.to(current.current, {
      v: value,
      duration: 0.65,
      ease: 'power2.out',
      onUpdate: () => {
        if (ref.current) ref.current.textContent = formatMoney(current.current.v);
      },
    });
    return () => tween.kill();
  }, [value]);
  return <span ref={ref}>{formatMoney(value)}</span>;
}

const STEP = 3.4; // altura de cada ficha na pilha

/** Pilhas de fichas claras com o topo colorido. Crescem com o pote e ganham novas cores. */
function ChipStacks({ value }) {
  if (value <= 0) return null;
  const size = Math.max(1, Math.min(26, Math.round(Math.sqrt(value) * 0.75)));
  const stacks = [
    { x: 22, base: 92, color: '#e0001f', count: size, from: 0 },
    { x: 41, base: 95, color: '#2f2926', count: Math.round(size * 0.85), from: 1500 },
    { x: 14, base: 102, color: '#4a0fd8', count: Math.round(size * 0.8), from: 300 },
    { x: 37, base: 106, color: '#5fdcdf', count: Math.max(1, Math.round(size * 0.55)), from: 0 },
  ].filter((s) => value >= s.from);
  const sway = (i) => Math.sin(i * 1.7) * 0.7;
  return (
    <svg className="chip-stacks" viewBox="0 0 60 116" aria-hidden="true">
      {stacks.map((s) => (
        <g key={s.color}>
          {Array.from({ length: s.count }).map((_, i) => (
            <motion.ellipse
              key={i}
              cx={s.x + sway(i)}
              cy={s.base - i * STEP}
              rx={9}
              ry={8.2}
              fill="#e6e3e5"
              stroke="#98939a"
              strokeWidth={1}
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
            />
          ))}
          <ellipse cx={s.x + sway(s.count - 1)} cy={s.base - (s.count - 1) * STEP} rx={6.2} ry={5.5} fill={s.color} />
        </g>
      ))}
    </svg>
  );
}

export default function PotDisplay({ pot, sidePot }) {
  const split = sidePot > 0;
  return (
    <div className={`pot-area ${split ? 'split' : ''}`} data-anchor="pot" data-testid="pot">
      {split && (
        <div className="pot-box side" data-testid="side-pot">
          <div className="pot-title">SIDE POT</div>
          <div className="pot-value">
            <AnimatedNumber value={sidePot} />
          </div>
        </div>
      )}
      <div className="pot-box main">
        <div className="pot-title">POT</div>
        <div className="pot-value" data-testid="pot-value">
          <AnimatedNumber value={pot} />
          <span className="pot-arrow" aria-hidden="true" />
        </div>
        <ChipStacks value={pot + sidePot} />
      </div>
    </div>
  );
}
