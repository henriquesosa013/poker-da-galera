import React from 'react';
import { FlipCard } from './PlayingCard';

/**
 * Minhas 2 cartas, saindo de tras da minha placa. No showdown elas abrem em leque simetrico, e sobem um pouco
 * quando eu as mostro aos outros (`shown`).
 */
export default function MyHand({ me, display, position, folded, shown }) {
  if (!me) return null;
  const arrived = (display.dealt[me.id] || 0) >= 2 && me.cards.length === 2;
  if (!arrived) return null;
  const made = new Set(me.bestCards || []);
  const showDim = display.dim;

  const glowFor = (card) => {
    if (showDim) return display.winBest.includes(card) ? 'win' : null;
    return made.has(card) ? 'green' : null;
  };

  return (
    <div className={`my-hand ${folded ? 'folded' : ''} ${showDim ? 'fan' : ''} ${shown ? 'shown' : ''}`} style={{ left: `${position.x}%`, top: `${position.y}%` }} data-testid="my-hand">
      {me.cards.map((card, i) => (
        <div key={card} className={`my-card ${i === 0 ? 'left' : 'right'}`}>
          <FlipCard card={card} faceUp delay={i * 0.12} fromY={-90} dim={showDim && !display.winBest.includes(card)} glow={glowFor(card)} />
        </div>
      ))}
    </div>
  );
}
