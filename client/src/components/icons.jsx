import React from 'react';

// Icones e naipes desenhados em SVG: ficam iguais em qualquer sistema (emoji e simbolos de texto mudam).

const SUIT_PATHS = {
  h: 'M50 92 C20 66 4 50 4 31 C4 16 15 7 27 7 C37 7 45 12 50 22 C55 12 63 7 73 7 C85 7 96 16 96 31 C96 50 80 66 50 92Z',
  d: 'M50 4 L92 50 L50 96 L8 50Z',
  s: 'M50 4 C62 22 94 38 94 60 C94 73 84 81 73 81 C65 81 58 77 54 70 C55 82 59 90 70 96 L30 96 C41 90 45 82 46 70 C42 77 35 81 27 81 C16 81 6 73 6 60 C6 38 38 22 50 4Z',
  c: 'M50 4 C63 4 73 14 73 26 C73 32 71 37 67 41 C69 40.500 71 40 74 40 C87 40 96 49 96 61 C96 73 87 82 74 82 C65 82 58 78 54 70 C55 82 59 90 70 96 L30 96 C41 90 45 82 46 70 C42 78 35 82 26 82 C13 82 4 73 4 61 C4 49 13 40 26 40 C29 40 31 40.500 33 41 C29 37 27 32 27 26 C27 14 37 4 50 4Z',
};

export function Suit({ suit, className = '' }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <path d={SUIT_PATHS[suit]} fill="currentColor" />
    </svg>
  );
}

export function SmileIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#fff" />
      <circle cx="10.500" cy="13.500" r="2.300" fill="#56639c" />
      <circle cx="21.500" cy="13.500" r="2.300" fill="#56639c" />
      <path d="M8.500 19.500 Q16 28 23.500 19.500" stroke="#56639c" strokeWidth="2.600" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function QuestionIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#fff" />
      <path d="M11 12.500 C11 5.500 21.500 5.800 21.500 12 C21.500 16 16.300 16 16.300 20" stroke="#56639c" strokeWidth="3.600" strokeLinecap="round" fill="none" />
      <circle cx="16.300" cy="25.500" r="2.300" fill="#56639c" />
    </svg>
  );
}

export function PencilIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M4 28 L6.500 19.500 L21.500 4.500 C22.700 3.300 24.600 3.300 25.800 4.500 L27.500 6.200 C28.700 7.400 28.700 9.300 27.500 10.500 L12.500 25.500Z" fill="#fff" />
      <path d="M19 7 L25 13" stroke="#56639c" strokeWidth="2.200" />
      <path d="M4 28 L5.300 23.600 L8.400 26.700Z" fill="#56639c" />
    </svg>
  );
}

export function GearIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <g fill="#fff">
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <rect key={angle} x="13" y="0.500" width="6" height="9" rx="1.600" transform={`rotate(${angle + 30} 16 16)`} />
        ))}
        <circle cx="16" cy="16" r="11" />
      </g>
      <circle cx="16" cy="16" r="5.600" fill="#56639c" />
    </svg>
  );
}

export function TrophyIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M8 3 H24 V12 C24 17.500 20.500 21 16 21 C11.500 21 8 17.500 8 12Z" fill="#fff" />
      <path d="M8 6 H3 C3 12 5 15 9 15.500 M24 6 H29 C29 12 27 15 23 15.500" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" />
      <path d="M14 20 H18 V25 H22 C23 25 23.500 25.700 23.500 26.500 V29 H8.500 V26.500 C8.500 25.700 9 25 10 25 H14Z" fill="#fff" />
    </svg>
  );
}

export function PersonPlusIcon() {
  return (
    <svg viewBox="0 0 34 28" aria-hidden="true" fill="#3f4d85">
      <circle cx="12.500" cy="9" r="6" />
      <path d="M1 27 C1 19.500 6 17 12.500 17 C19 17 24 19.500 24 27Z" />
      <path d="M27 1 V13 M21 7 H33" stroke="#3f4d85" strokeWidth="2.400" strokeLinecap="round" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="14" fill="#c8ff90" />
      <path d="M14 6.500 V21.500 M6.500 14 H21.500" stroke="#10183f" strokeWidth="3.400" strokeLinecap="round" />
    </svg>
  );
}

export function CrossIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 5 L15 15 M15 5 L5 15" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
