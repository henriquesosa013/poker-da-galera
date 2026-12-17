import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

// Mascote: guaxinim proprio (cabeca, mascara, focinho e gravata-borboleta), dentro de uma esfera de vidro
// encaixada no topo da mesa. Neutro, feliz (quando alguem ganha) e piscando. Dele saem as cartas e para ele
// elas voltam (data-anchor="mascot").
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
          {/* orelhas */}
          <circle cx="25" cy="33" r="15" fill="#5b6396" />
          <circle cx="99" cy="33" r="15" fill="#5b6396" />
          <circle cx="26" cy="35" r="8" fill="#2f3561" />
          <circle cx="98" cy="35" r="8" fill="#2f3561" />
          {/* cabeca e faixa da testa */}
          <ellipse cx="62" cy="70" rx="47" ry="41" fill="#8f97c6" />
          <path d="M52 30 Q62 27 72 30 L66 52 Q62 55 58 52Z" fill="#5b6396" />
          {/* mascara em volta dos olhos */}
          <path d="M14 70 Q20 56 38 60 Q54 63 58 74 Q52 86 36 84 Q20 83 14 70Z" fill="#2a2f55" />
          <path d="M110 70 Q104 56 86 60 Q70 63 66 74 Q72 86 88 84 Q104 83 110 70Z" fill="#2a2f55" />
          {happy || blink ? (
            <>
              <path d={happy ? 'M31 74 Q37 67 43 74' : 'M31 72 H43'} stroke="#f6f58a" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d={happy ? 'M81 74 Q87 67 93 74' : 'M81 72 H93'} stroke="#f6f58a" strokeWidth="3" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              <circle cx="37" cy="72" r="4.600" fill="#f6f58a" />
              <circle cx="87" cy="72" r="4.600" fill="#f6f58a" />
            </>
          )}
          {/* focinho, nariz, bochechas e boca */}
          <ellipse cx="62" cy="91" rx="21" ry="15" fill="#eef0ff" />
          <ellipse cx="62" cy="84" rx="6" ry="4" fill="#1d2140" />
          <ellipse cx="24" cy="92" rx="6" ry="3" fill="#ff8fab" opacity="0.6" />
          <ellipse cx="100" cy="92" rx="6" ry="3" fill="#ff8fab" opacity="0.6" />
          {happy ? (
            <path d="M54 91 Q62 104 70 91Z" fill="#1d2140" />
          ) : (
            <path d="M55 92 Q62 98 69 92" stroke="#1d2140" strokeWidth="2.200" strokeLinecap="round" fill="none" />
          )}
          {/* gravata-borboleta */}
          <path d="M62 113 L46 105 L46 121Z M62 113 L78 105 L78 121Z" fill="#4fd66a" stroke="#2f9e4a" strokeWidth="1.500" strokeLinejoin="round" />
          <rect x="57.500" y="108.500" width="9" height="9" rx="2.500" fill="#2f9e4a" />
        </motion.g>
        <rect x="93" y="23" width="9" height="13" rx="3" fill="#fff" transform="rotate(28 97 29)" />
        <circle cx="91.500" cy="39" r="3.200" fill="#fff" />
      </svg>
    </div>
  );
}
