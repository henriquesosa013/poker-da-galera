import React from 'react';
import { motion } from 'framer-motion';
import { Suit } from './icons';

const RED = new Set(['h', 'd']);

function rankText(rank) {
  return rank === 'T' ? '10' : rank;
}

/** Carta estatica: frente (card = "As") ou verso (card = null). */
export function PlayingCard({ card, className = '', glow = null, dim = false, style }) {
  const classes = ['pcard', className, glow ? `glow-${glow}` : '', dim ? 'dim' : '', card ? '' : 'pcard-back'].filter(Boolean).join(' ');
  if (!card) return <div className={classes} style={style} data-testid="card-back" />;
  const suit = card[1];
  return (
    <div className={`${classes} ${RED.has(suit) ? 'red' : 'black'}`} style={style} data-testid={`card-${card}`}>
      <span className="pcard-rank">{rankText(card[0])}</span>
      <Suit suit={suit} className="pcard-suit-small" />
      <Suit suit={suit} className="pcard-suit-big" />
    </div>
  );
}

/**
 * Carta que vira em 3D (flip) ao aparecer. `faceUp` false mostra o verso; trocar para true vira a carta.
 */
export function FlipCard({ card, faceUp = true, className = '', glow = null, dim = false, delay = 0, fromY = 0, duration = 0.5 }) {
  return (
    <motion.div
      className={`flip-card ${className}`}
      initial={{ rotateY: 180, y: fromY, opacity: fromY ? 0 : 1, scale: fromY ? 0.7 : 1 }}
      animate={{ rotateY: faceUp ? 0 : 180, y: 0, opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 170, damping: 15, delay, duration }}
      style={{ transformStyle: 'preserve-3d' }}
    >
      <div className="flip-face front">
        <PlayingCard card={card} glow={glow} dim={dim} />
      </div>
      <div className="flip-face back">
        <PlayingCard card={null} />
      </div>
    </motion.div>
  );
}
