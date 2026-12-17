import React, { useState } from 'react';

// 12 personagens originais em SVG (frutas e bichinhos fofos, rosto simples).
const INK = '#2a1a4a';

function Face({ y = 56, spread = 12, blush = '#ff8fab', mouth = 'smile' }) {
  return (
    <g>
      <circle cx={50 - spread} cy={y} r="4.2" fill={INK} />
      <circle cx={50 + spread} cy={y} r="4.2" fill={INK} />
      <circle cx={50 - spread + 1.4} cy={y - 1.5} r="1.4" fill="#fff" />
      <circle cx={50 + spread + 1.4} cy={y - 1.5} r="1.4" fill="#fff" />
      <ellipse cx={50 - spread - 7} cy={y + 7} rx="4.5" ry="2.8" fill={blush} opacity="0.7" />
      <ellipse cx={50 + spread + 7} cy={y + 7} rx="4.5" ry="2.8" fill={blush} opacity="0.7" />
      {mouth === 'smile' && <path d={`M${44} ${y + 7} Q50 ${y + 14} ${56} ${y + 7}`} stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />}
      {mouth === 'open' && <path d={`M${44} ${y + 6} Q50 ${y + 18} ${56} ${y + 6}Z`} fill={INK} />}
    </g>
  );
}

export const AVATARS = [
  {
    name: 'Morango',
    bg: '#ffd1dc',
    draw: () => (
      <>
        <path d="M50 90 C24 80 16 52 22 40 C28 28 72 28 78 40 C84 52 76 80 50 90Z" fill="#ff4d6d" />
        <path d="M30 34 L41 24 L50 33 L59 24 L70 34 L50 42Z" fill="#3fbf6b" />
        {[[34, 52], [66, 52], [30, 66], [70, 66], [42, 78], [58, 78], [50, 48]].map(([x, y]) => (
          <ellipse key={`${x}${y}`} cx={x} cy={y} rx="1.6" ry="2.4" fill="#ffe3a3" />
        ))}
        <Face y={60} />
      </>
    ),
  },
  {
    name: 'Banana',
    bg: '#fff3b0',
    draw: () => (
      <>
        <g transform="rotate(-14 50 52)">
          <rect x="28" y="14" width="44" height="76" rx="22" fill="#ffd93d" />
          <rect x="42" y="8" width="16" height="12" rx="4" fill="#8a5a2b" />
          <path d="M33 30 Q31 52 36 74" stroke="#f2b705" strokeWidth="3" fill="none" strokeLinecap="round" />
          <Face y={54} spread={10} />
        </g>
      </>
    ),
  },
  {
    name: 'Melancia',
    bg: '#d7f5dd',
    draw: () => (
      <>
        <path d="M10 50 A40 40 0 0 0 90 50Z" fill="#2fa84f" />
        <path d="M16 50 A34 34 0 0 0 84 50Z" fill="#ff5470" />
        {[[34, 60], [50, 66], [66, 60], [42, 74], [58, 74]].map(([x, y]) => (
          <ellipse key={`${x}${y}`} cx={x} cy={y} rx="2" ry="3" fill={INK} />
        ))}
        <rect x="10" y="46" width="80" height="6" rx="3" fill="#fff6f8" />
        <g transform="translate(0 -6)">
          <Face y={64} spread={13} />
        </g>
      </>
    ),
  },
  {
    name: 'Laranja',
    bg: '#ffe2b8',
    draw: () => (
      <>
        <circle cx="50" cy="56" r="34" fill="#ff9f1c" />
        <path d="M30 38 Q36 30 46 32" stroke="#ffc766" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M50 22 Q60 10 72 18 Q62 30 50 22Z" fill="#3fbf6b" />
        <rect x="48" y="18" width="4" height="9" rx="2" fill="#6b4226" />
        <Face y={58} />
      </>
    ),
  },
  {
    name: 'Abacaxi',
    bg: '#fff0b8',
    draw: () => (
      <>
        <path d="M30 28 L38 10 L45 24 L50 6 L55 24 L62 10 L70 28Z" fill="#2fa84f" />
        <ellipse cx="50" cy="60" rx="26" ry="32" fill="#ffc933" />
        <path d="M32 40 L68 78 M68 40 L32 78 M26 56 L74 56" stroke="#f0a500" strokeWidth="2" opacity="0.6" />
        <Face y={58} spread={10} />
      </>
    ),
  },
  {
    name: 'Gato',
    bg: '#e3d9ff',
    draw: () => (
      <>
        <path d="M22 42 L24 14 L44 30Z M78 42 L76 14 L56 30Z" fill="#ffb347" />
        <path d="M27 34 L28 22 L37 30Z M73 34 L72 22 L63 30Z" fill="#ff9eb5" />
        <circle cx="50" cy="56" r="33" fill="#ffb347" />
        <path d="M44 28 L46 38 M50 26 L50 38 M56 28 L54 38" stroke="#e8892a" strokeWidth="3" strokeLinecap="round" />
        <Face y={56} />
        <path d="M18 58 L32 60 M18 66 L32 64 M82 58 L68 60 M82 66 L68 64" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M47 64 L53 64 L50 68Z" fill="#ff7a93" />
      </>
    ),
  },
  {
    name: 'Cachorro',
    bg: '#d6ecff',
    draw: () => (
      <>
        <ellipse cx="22" cy="50" rx="11" ry="24" fill="#8a5a3b" transform="rotate(12 22 50)" />
        <ellipse cx="78" cy="50" rx="11" ry="24" fill="#8a5a3b" transform="rotate(-12 78 50)" />
        <circle cx="50" cy="54" r="31" fill="#e0a96d" />
        <ellipse cx="50" cy="66" rx="15" ry="11" fill="#f8dcb4" />
        <ellipse cx="50" cy="60" rx="6" ry="4.5" fill={INK} />
        <Face y={50} spread={13} mouth="none" />
        <path d="M44 70 Q50 76 56 70" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: 'Pinguim',
    bg: '#cdeeff',
    draw: () => (
      <>
        <ellipse cx="50" cy="56" rx="30" ry="36" fill="#3b3b6b" />
        <ellipse cx="50" cy="64" rx="20" ry="26" fill="#f6f6ff" />
        <ellipse cx="50" cy="50" rx="16" ry="12" fill="#f6f6ff" />
        <circle cx="42" cy="46" r="3.6" fill={INK} />
        <circle cx="58" cy="46" r="3.6" fill={INK} />
        <circle cx="43" cy="45" r="1.2" fill="#fff" />
        <circle cx="59" cy="45" r="1.2" fill="#fff" />
        <path d="M44 54 L56 54 L50 62Z" fill="#ff9f1c" />
        <ellipse cx="38" cy="56" rx="4" ry="2.5" fill="#ff8fab" opacity="0.7" />
        <ellipse cx="62" cy="56" rx="4" ry="2.5" fill="#ff8fab" opacity="0.7" />
      </>
    ),
  },
  {
    name: 'Raposa',
    bg: '#ffe0cc',
    draw: () => (
      <>
        <path d="M20 44 L22 12 L44 30Z M80 44 L78 12 L56 30Z" fill="#f47c2a" />
        <path d="M26 34 L27 20 L38 30Z M74 34 L73 20 L62 30Z" fill="#3b2a2a" />
        <path d="M17 52 Q50 24 83 52 Q80 82 50 88 Q20 82 17 52Z" fill="#f47c2a" />
        <path d="M30 64 Q50 92 70 64 Q50 56 30 64Z" fill="#fff6ec" />
        <ellipse cx="50" cy="70" rx="5" ry="3.6" fill={INK} />
        <Face y={54} spread={14} mouth="none" />
        <path d="M45 75 Q50 79 55 75" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: 'Coelho',
    bg: '#ffe3f1',
    draw: () => (
      <>
        <ellipse cx="38" cy="22" rx="8" ry="22" fill="#f4f0fa" />
        <ellipse cx="62" cy="22" rx="8" ry="22" fill="#f4f0fa" />
        <ellipse cx="38" cy="24" rx="4" ry="15" fill="#ffb3cd" />
        <ellipse cx="62" cy="24" rx="4" ry="15" fill="#ffb3cd" />
        <circle cx="50" cy="60" r="29" fill="#f4f0fa" />
        <Face y={58} />
        <path d="M47 66 L53 66 L50 70Z" fill="#ff7a93" />
      </>
    ),
  },
  {
    name: 'Sapo',
    bg: '#dcf7d0',
    draw: () => (
      <>
        <circle cx="33" cy="30" r="12" fill="#5ac35a" />
        <circle cx="67" cy="30" r="12" fill="#5ac35a" />
        <ellipse cx="50" cy="60" rx="35" ry="29" fill="#5ac35a" />
        <circle cx="33" cy="30" r="7" fill="#fff" />
        <circle cx="67" cy="30" r="7" fill="#fff" />
        <circle cx="34" cy="31" r="3.6" fill={INK} />
        <circle cx="66" cy="31" r="3.6" fill={INK} />
        <ellipse cx="28" cy="60" rx="5" ry="3" fill="#ff8fab" opacity="0.7" />
        <ellipse cx="72" cy="60" rx="5" ry="3" fill="#ff8fab" opacity="0.7" />
        <path d="M32 62 Q50 78 68 62" stroke={INK} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <circle cx="46" cy="52" r="1.4" fill="#3b8f3b" />
        <circle cx="54" cy="52" r="1.4" fill="#3b8f3b" />
      </>
    ),
  },
  {
    name: 'Urso',
    bg: '#f0dccb',
    draw: () => (
      <>
        <circle cx="25" cy="28" r="11" fill="#8a5a3b" />
        <circle cx="75" cy="28" r="11" fill="#8a5a3b" />
        <circle cx="25" cy="28" r="5.5" fill="#e0a96d" />
        <circle cx="75" cy="28" r="5.5" fill="#e0a96d" />
        <circle cx="50" cy="56" r="33" fill="#a8693f" />
        <ellipse cx="50" cy="66" rx="14" ry="11" fill="#f1cfa5" />
        <ellipse cx="50" cy="62" rx="5.5" ry="4" fill={INK} />
        <Face y={50} spread={14} mouth="none" />
        <path d="M45 70 Q50 75 55 70" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </>
    ),
  },
];

export const AVATAR_COUNT = AVATARS.length;

/** Foto de perfil, se houver; sem foto (ou se ela nao carregar), o personagem. */
export function Avatar({ id = 0, size = 64, className = '', photo = null }) {
  const [failed, setFailed] = useState(null);
  if (photo && failed !== photo) {
    return <img className={`avatar-svg avatar-photo ${className}`} src={photo} alt="" width={size} height={size} draggable="false" onError={() => setFailed(photo)} />;
  }
  const avatar = AVATARS[((id % AVATAR_COUNT) + AVATAR_COUNT) % AVATAR_COUNT];
  return (
    <svg className={`avatar-svg ${className}`} viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={avatar.name}>
      <circle cx="50" cy="50" r="49" fill={avatar.bg} />
      {avatar.draw()}
    </svg>
  );
}
