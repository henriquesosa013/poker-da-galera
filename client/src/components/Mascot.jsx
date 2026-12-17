import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

// Mascote: bolinha azul-noite dentro de uma esfera de vidro, encaixada no topo da mesa. O rosto
// (olhos redondos, bochechas e boca) e desenho proprio. Neutro, feliz (quando alguem ganha) e
// piscando. Dele saem as cartas e para ele elas voltam (data-anchor="mascot").
export default function Mascot({ mood = 'neutral' }) {
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    let timeout;
    const loop = () => {
      timeout = setTimeout(() => {
        setBlink(true);
        timeout = setTimeout(() => {
          setBlink(false);
          loop();
        }, 140);
      }, 2200 + Math.random() * 2600);
    };
    loop();
    return () => clearTimeout(timeout);
  }, []);

  const happy = mood === 'happy';

  return (
    <div className="mascot" data-anchor="mascot" data-testid="mascot">
      <svg viewBox="0 0 124 124" width="100%" height="100%">
        <defs>
          <clipPath id="glassTop">
            <path d="M0 0 H124 V52 Q62 34 0 52Z" />
          </clipPath>
          <radialGradient id="orb" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#2c3a5f" />
            <stop offset="80%" stopColor="#26345a" />
            <stop offset="100%" stopColor="#17233f" />
          </radialGradient>
        </defs>
        <circle cx="62" cy="62" r="62" fill="#aab4ff" opacity="0.28" />
        <circle cx="62" cy="62" r="58" fill="#5264a0" />
        <circle cx="62" cy="62" r="58" fill="#9399e2" clipPath="url(#glassTop)" />
        <motion.g
          animate={happy ? { y: [0, -5, 0, -3, 0] } : { y: [0, -1, 0] }}
          transition={happy ? { duration: 0.8, ease: 'easeOut' } : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <circle cx="62" cy="69" r="48" fill="url(#orb)" />
          {happy || blink ? (
            <>
              <path d={happy ? 'M27 78 Q33 71 39 78' : 'M27 76 H39'} stroke="#f6f58a" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d={happy ? 'M85 78 Q91 71 97 78' : 'M85 76 H97'} stroke="#f6f58a" strokeWidth="3" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              <circle cx="33" cy="76" r="4.600" fill="#f6f58a" />
              <circle cx="91" cy="76" r="4.600" fill="#f6f58a" />
            </>
          )}
          <ellipse cx="33" cy="87" rx="5" ry="2.600" fill="#ff8fab" opacity="0.55" />
          <ellipse cx="91" cy="87" rx="5" ry="2.600" fill="#ff8fab" opacity="0.55" />
          {happy ? (
            <path d="M52 84 Q62 99 72 84Z" fill="#fff" />
          ) : (
            <path d="M55 86 Q62 92 69 86" stroke="#e6e9f5" strokeWidth="2.200" strokeLinecap="round" fill="none" />
          )}
        </motion.g>
        <rect x="93" y="23" width="9" height="13" rx="3" fill="#fff" transform="rotate(28 97 29)" />
        <circle cx="91.500" cy="39" r="3.200" fill="#fff" />
      </svg>
    </div>
  );
}
