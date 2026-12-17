import React from 'react';

// Fundo de teatro: sala escura vinho com dois feixes de luz vermelha caindo dos cantos de cima,
// e vinheta preta nas bordas (como na referencia). Tudo em SVG, sem imagens externas.
export default function Background() {
  return (
    <svg className="bg-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="room" cx="50%" cy="42%" r="75%">
          <stop offset="0%" stopColor="#4a0e1f" />
          <stop offset="55%" stopColor="#2a0813" />
          <stop offset="100%" stopColor="#0b0206" />
        </radialGradient>
        <linearGradient id="beamL" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0%" stopColor="#d4122f" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#a30e28" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#6d0a1d" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="beamR" x1="1" y1="0" x2="0.65" y2="1">
          <stop offset="0%" stopColor="#d4122f" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#a30e28" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#6d0a1d" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="floorFade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.75" />
        </linearGradient>
        <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
      </defs>

      <rect width="1600" height="900" fill="url(#room)" />

      {/* feixes de luz vermelha dos cantos de cima */}
      <g filter="url(#soft)">
        <polygon points="-40,-20 560,-20 420,560 -40,420" fill="url(#beamL)" />
        <polygon points="1640,-20 1040,-20 1180,560 1640,420" fill="url(#beamR)" />
      </g>
      <g opacity="0.55" filter="url(#soft)">
        <polygon points="40,-20 360,-20 300,360 40,300" fill="#ff2a4a" opacity="0.35" />
        <polygon points="1560,-20 1240,-20 1300,360 1560,300" fill="#ff2a4a" opacity="0.35" />
      </g>

      {/* vinheta: parte de baixo e laterais mais escuras */}
      <rect y="450" width="1600" height="450" fill="url(#floorFade)" />
      <rect width="1600" height="900" fill="none" stroke="#000" strokeOpacity="0.5" strokeWidth="60" />
    </svg>
  );
}
