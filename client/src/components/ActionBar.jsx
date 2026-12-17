import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import RaisePanel from './RaisePanel';
import { request } from '../net/socket';
import { store } from '../state/store';
import { formatMoney } from '../lib/betting';
import { play } from '../audio/sound';

const PRE_ACTIONS = [
  { key: 'check', label: 'CHECK' },
  { key: 'checkfold', label: 'CHECK/FOLD' },
  { key: 'callany', label: 'CALL ANY' },
];

export function GameButton({ children, onClick, tone = 'blue', testid, disabled, active, className = '' }) {
  return (
    <motion.button
      type="button"
      className={`gbtn ${tone} ${active ? 'active' : ''} ${className}`}
      onClick={() => {
        play('click', { pitch: 0.03 });
        onClick && onClick();
      }}
      disabled={disabled}
      data-testid={testid}
      whileHover={{ scale: 1.07 }}
      whileTap={{ scale: 0.92, y: 3 }}
      transition={{ type: 'spring', stiffness: 500, damping: 18 }}
    >
      {children}
    </motion.button>
  );
}

function send(event, payload) {
  return request(event, payload).catch((error) => store.toast(error.message, 'error'));
}

/** Barra inferior: acoes na minha vez, pre-acoes fora dela, ou os botoes de espectador/showdown. */
export default function ActionBar({ view, myId }) {
  const { table, me, room } = view;
  const [raising, setRaising] = useState(false);
  const player = table.players.find((p) => p.id === myId);
  const legal = table.legal;
  const myTurn = Boolean(legal) && table.toActId === myId;

  // Fecha o painel de raise quando a vez passa.
  useEffect(() => {
    if (!myTurn) setRaising(false);
  }, [myTurn]);

  if (!me) return null;

  // Espectador: pode sentar se houver lugar.
  if (me.role === 'spectator') {
    const full = table.players.length >= 8;
    return (
      <div className="action-bar" data-testid="spectator-bar">
        <GameButton tone="green" testid="join-table" disabled={full} onClick={() => send('room:sitDown')}>
          {full ? 'MESA CHEIA' : 'JOIN TABLE'}
        </GameButton>
      </div>
    );
  }

  if (!player) return null;

  // Fim do showdown: escolher mostrar ou esconder as cartas.
  if (table.pendingRevealIds.includes(myId)) {
    return (
      <div className="action-bar" data-testid="reveal-bar">
        <GameButton tone="green" testid="show-cards" onClick={() => send('game:show', { show: true })}>SHOW CARDS</GameButton>
        <GameButton tone="red" testid="muck-cards" onClick={() => send('game:show', { show: false })}>FOLD</GameButton>
      </div>
    );
  }

  if (player.sittingOut && room.status === 'playing') {
    return (
      <div className="action-bar">
        <GameButton tone="green" testid="sit-in" onClick={() => send('player:sitOut', { value: false })}>VOLTEI</GameButton>
      </div>
    );
  }

  if (room.status === 'playing' && player.chips === 0 && !player.inHand) {
    return (
      <div className="action-bar">
        {room.settings.allowRebuy ? (
          <GameButton tone="gold" testid="rebuy" onClick={() => send('player:rebuy')}>REBUY {formatMoney(room.settings.startingChips)}</GameButton>
        ) : (
          <div className="bar-note">Voce ficou sem fichas. Agora e so torcer!</div>
        )}
      </div>
    );
  }

  const inBetting = ['preflop', 'flop', 'turn', 'river'].includes(table.phase);

  // Na minha vez.
  if (myTurn) {
    const callLabel = legal.canCheck ? 'CHECK' : legal.callAmount >= player.chips ? `ALL IN ${formatMoney(player.chips)}` : `CALL ${formatMoney(legal.callAmount)}`;
    return (
      <>
        <AnimatePresence>
          {raising && (
            <RaisePanel
              key="raise"
              legal={legal}
              bigBlind={table.blinds.bb}
              bank={player.chips}
              onClose={() => setRaising(false)}
              onConfirm={(amount, allIn) => {
                setRaising(false);
                send('game:action', allIn ? { type: 'allin' } : { type: legal.isBet ? 'bet' : 'raise', amount });
              }}
            />
          )}
        </AnimatePresence>
        {!raising && <motion.div className="action-bar" key="turn" initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }} data-testid="action-bar">
          <GameButton tone="blue" testid="call-check" onClick={() => send('game:action', { type: legal.canCheck ? 'check' : 'call' })}>{callLabel}</GameButton>
          <GameButton tone="red" testid="fold" onClick={() => send('game:action', { type: 'fold' })}>FOLD</GameButton>
          {legal.canRaise && (
            <GameButton tone="green" testid="raise" onClick={() => setRaising(true)}>
              {legal.isBet ? 'BET' : 'RAISE'}
            </GameButton>
          )}
        </motion.div>}
      </>
    );
  }

  // Fora da vez, ainda na mao: pre-acoes.
  if (inBetting && player.inHand && !player.folded && !player.allIn) {
    return (
      <motion.div className="action-bar pre" key="pre" initial={{ x: -80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }} data-testid="pre-actions">
        {PRE_ACTIONS.map((pre) => (
          <GameButton
            key={pre.key}
            tone="blue"
            testid={`pre-${pre.key}`}
            active={me.preAction === pre.key}
            onClick={() => send('game:preAction', { value: me.preAction === pre.key ? null : pre.key })}
          >
            {pre.label}
          </GameButton>
        ))}
      </motion.div>
    );
  }

  return <div className="action-bar" />;
}
