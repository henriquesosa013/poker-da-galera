import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GameButton } from './ActionBar';
import { PlayingCard } from './PlayingCard';
import { request } from '../net/socket';
import { store } from '../state/store';
import { formatMoney } from '../lib/betting';
import { formatReserve } from '../lib/reserve';

const MODES = {
  CASUAL: { name: 'CASUAL', sub: 'Mesa de amigos', detail: 'Com bots e convidados. Não mexe na reserva.' },
  RANKED: { name: 'RANQUEADA', sub: 'Vale a reserva', detail: 'Só contas, sem bots. Cada entrada tira $1,000 da sua reserva na sala.' },
};

/** Modo no centro da mesa. O host clica para trocar entre Casual e Ranqueada. */
function ModeChip({ room, canChange }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const mode = MODES[room.mode];

  async function choose(value) {
    setOpen(false);
    if (value === room.mode) return;
    setBusy(true);
    try {
      await request('room:mode', { mode: value });
    } catch (error) {
      store.toast(error.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="menu-anchor">
      <button type="button" className={`mode-chip ${room.mode.toLowerCase()}`} disabled={!canChange || busy} onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} data-testid="mode-chip">
        <div className="mode-cards">
          <PlayingCard card={room.mode === 'RANKED' ? 'Ks' : 'Ah'} />
          <PlayingCard card={room.mode === 'RANKED' ? 'As' : 'Ad'} />
        </div>
        <div className="mode-name">{mode.name}</div>
        <div className="mode-sub">
          {mode.sub}
          {canChange && ' ▾'}
        </div>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="popover mode-menu" role="menu" initial={{ opacity: 0, y: -8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
            {Object.entries(MODES).map(([value, item]) => (
              <button key={value} type="button" role="menuitem" className={`popover-item ${value === room.mode ? 'on' : ''}`} onClick={() => choose(value)} data-testid={`mode-${value.toLowerCase()}`}>
                {item.name}
                <small>{item.detail}</small>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Mesa antes de comecar: modo no centro, START GAME para o host e as configuracoes no canto. */
export default function LobbyOverlay({ view, onEditSettings }) {
  const { room, me, table } = view;
  const isHost = Boolean(me && me.isHost);
  const seated = table.players.length;
  const s = room.settings;
  const ranked = room.mode === 'RANKED';

  async function start() {
    try {
      await request('room:start');
    } catch (error) {
      store.toast(error.message, 'error');
    }
  }

  return (
    <>
      <motion.div className="lobby-center" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 16 }} data-testid="lobby-center">
        <ModeChip room={room} canChange={isHost && !room.modeLocked} />
        {isHost ? (
          <GameButton tone="blue" testid="start-game" disabled={seated < 2} onClick={start}>
            START GAME
          </GameButton>
        ) : (
          <div className="wait-note">Esperando o host começar…</div>
        )}
        {isHost && seated < 2 && <div className="wait-note small">{ranked ? 'Chame alguém com conta pelo INVITE.' : 'Chame alguém pelo INVITE ou adicione um bot.'}</div>}
        {ranked && me && me.role === 'player' && (
          <div className="wait-note small" data-testid="buyin-note">
            Ao começar, saem {formatReserve(room.buyIn)} da sua reserva: {formatReserve(me.reserve)} → {formatReserve(me.reserve - room.buyIn)}
          </div>
        )}
      </motion.div>

      <div className="lobby-settings" data-testid="lobby-settings">
        {isHost && (
          <GameButton tone="blue" testid="edit-settings" onClick={onEditSettings} className="edit-settings">
            Edit Table Settings
          </GameButton>
        )}
        <ul>
          <li>
            <b>TURN TIME</b> {s.turnTime}s
          </li>
          <li>
            <b>STARTING CHIPS</b> {formatMoney(s.startingChips)}
          </li>
          <li>
            <b>BIG BLIND</b> {formatMoney(s.bigBlind)}
          </li>
          <li>
            <b>SMALL BLIND</b> {formatMoney(s.smallBlind)}
          </li>
          {s.blindIncreaseMinutes > 0 && (
            <li>
              <b>BLINDS x2</b> a cada {s.blindIncreaseMinutes} min
            </li>
          )}
          {s.allowRebuy && (
            <li>
              <b>REBUY</b> permitido
            </li>
          )}
        </ul>
      </div>
    </>
  );
}
