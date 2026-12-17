import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Avatar } from './avatars';
import { CrossIcon } from './icons';
import { PlayingCard } from './PlayingCard';
import { actionLabel, formatMoney, timerFraction } from '../lib/betting';
import { play } from '../audio/sound';

/** Fracao restante da vez (1 = cheio), atualizada a cada quadro enquanto for a vez do jogador. */
function useTurnTimer(active, deadline, timeLimit, clockOffset) {
  const [fraction, setFraction] = useState(1);
  useEffect(() => {
    if (!active || !deadline) {
      setFraction(1);
      return undefined;
    }
    let raf;
    const tick = () => {
      setFraction(timerFraction(deadline, timeLimit, Date.now() + clockOffset));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [active, deadline, timeLimit, clockOffset]);
  return fraction;
}

/** Roseta do vencedor: anel dourado em volta do avatar, com as duas fitas embaixo. */
function Medal() {
  return (
    <motion.div className="medal" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
      <svg viewBox="0 0 120 152" width="100%" height="100%">
        <g fill="#c29558" stroke="#f3d272" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M22 92 L4 126 L24 124 L36 144 L56 110Z" />
          <path d="M98 92 L116 126 L96 124 L84 144 L64 110Z" />
        </g>
        <circle cx="60" cy="60" r="49" fill="none" stroke="#c29558" strokeWidth="13" />
        <circle cx="60" cy="60" r="46" fill="none" stroke="#f3cf6b" strokeWidth="9" />
      </svg>
    </motion.div>
  );
}

/** "CALL $10": a palavra em verde-limao e o valor em branco. */
function ActionText({ label }) {
  const at = label.indexOf(' $');
  if (at === -1) return <span className="word">{label}</span>;
  return (
    <>
      <span className="word">{label.slice(0, at)}</span> {label.slice(at + 1)}
    </>
  );
}

const POP = { type: 'spring', stiffness: 420, damping: 16 };

/**
 * Assento. O ponto (left, top) e o centro do avatar; placa, etiquetas e cartas sao posicionadas
 * a partir dele. `flip` espelha tudo para os assentos da direita.
 */
export default function Seat({ player, position, isMe, table, display, clockOffset, flip, handLabel, onRemove, photo }) {
  const frac = useTurnTimer(player.isTurn, table.turnDeadline, table.turnTime, clockOffset);
  const lastTickRef = useRef(null);

  // Tique-taque nos ultimos 5 segundos da minha vez.
  const secondsLeft = Math.ceil(frac * table.turnTime);
  useEffect(() => {
    if (!isMe || !player.isTurn) return;
    if (secondsLeft <= 5 && secondsLeft > 0 && lastTickRef.current !== secondsLeft) {
      lastTickRef.current = secondsLeft;
      play('tick', { pitch: 0.02 });
    }
  }, [isMe, player.isTurn, secondsLeft]);

  const hasCards = player.inHand && (display.dealt[player.id] || 0) > 0;
  const showFaceUp = !isMe && player.shown && display.showdownVisible && player.cards.length > 0 && player.cards[0];
  const winnerLabel = display.winnerLabels[player.id];
  const label = winnerLabel ? null : actionLabel(player.lastAction);
  const showHand = isMe && handLabel && !player.folded && !winnerLabel;
  const chips = display.stackHold[player.id] !== undefined ? display.stackHold[player.id] : player.chips;
  const out = player.busted || (player.chips === 0 && !player.inHand);
  const elapsed = Math.round((1 - frac) * 360);

  const classes = ['seat'];
  if (flip) classes.push('flip');
  if (isMe) classes.push('me');
  if (player.folded) classes.push('folded');
  if (out || player.sittingOut) classes.push('out');

  return (
    <div className={classes.join(' ')} style={{ left: `${position.x}%`, top: `${position.y}%` }} data-seat-id={player.id} data-testid={`seat-${player.id}`}>
      {hasCards && !showFaceUp && !isMe && (
        <div className="seat-cards backs">
          <PlayingCard card={null} />
          <PlayingCard card={null} />
        </div>
      )}
      {showFaceUp && (
        <motion.div className="seat-cards shown" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}>
          {player.cards.map((card) => (
            <PlayingCard key={card} card={card} dim={display.dim && !display.winBest.includes(card)} glow={display.dim && display.winBest.includes(card) ? 'win' : null} />
          ))}
        </motion.div>
      )}

      <div className="seat-plate">
        <div className="seat-name" title={player.name}>
          {player.name}
        </div>
        <div className="seat-chips">{player.sittingOut ? 'SIT OUT' : formatMoney(chips)}</div>
        {player.isDealer && (
          <div className="dealer-badge" data-testid="dealer-badge">
            D
          </div>
        )}
      </div>

      <div className="seat-labels">
        <AnimatePresence mode="popLayout">
          {label && (
            <motion.div key={label} className={`seat-tag action ${player.lastAction.type}`} initial={{ scale: 0.3, y: -16 }} animate={{ scale: 1, y: 0 }} exit={{ opacity: 0 }} transition={POP}>
              <ActionText label={label} />
            </motion.div>
          )}
          {winnerLabel && (
            <motion.div key="winner" className="seat-tag navy" initial={{ scale: 0.3, y: -16 }} animate={{ scale: 1, y: 0 }} exit={{ opacity: 0 }} transition={POP}>
              {winnerLabel}
            </motion.div>
          )}
          {showHand && (
            <motion.div key={`hand-${handLabel}`} className="seat-tag navy" initial={{ scale: 0.5, y: -10 }} animate={{ scale: 1, y: 0 }} exit={{ opacity: 0 }} transition={POP} data-testid="hand-label">
              {handLabel}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className={`seat-avatar-wrap ${player.isTurn || (table.phase === 'showdown' && table.pendingRevealIds.includes(player.id)) ? 'glow' : ''}`}>
        <div className="seat-avatar">
          <Avatar id={player.avatar} photo={photo} size="100%" />
        </div>
        {player.isTurn && (
          <div
            className={`turn-pie ${frac < 0.3 ? 'urgent' : ''}`}
            style={{ background: `conic-gradient(from 0deg, var(--spent) 0deg ${elapsed}deg, var(--pie) ${elapsed}deg 360deg)` }}
            data-testid="turn-timer"
          />
        )}
        <AnimatePresence>{display.medals[player.id] && <Medal key="medal" />}</AnimatePresence>
        {onRemove && (
          <button type="button" className="seat-remove" onClick={onRemove} aria-label={`Remover ${player.name}`} data-testid={`remove-${player.id}`}>
            <CrossIcon />
          </button>
        )}
        {player.isBot && <div className="bot-badge">BOT</div>}
      </div>
    </div>
  );
}
