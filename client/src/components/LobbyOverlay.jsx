import React from 'react';
import { motion } from 'framer-motion';
import { GameButton } from './ActionBar';
import { PlayingCard } from './PlayingCard';
import { request } from '../net/socket';
import { store } from '../state/store';
import { formatMoney } from '../lib/betting';

/** Mesa antes de comecar: modo no centro, START GAME para o host e as configuracoes no canto. */
export default function LobbyOverlay({ view, onEditSettings }) {
  const { room, me, table } = view;
  const isHost = Boolean(me && me.isHost);
  const seated = table.players.length;
  const s = room.settings;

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
        <div className="mode-chip">
          <div className="mode-cards">
            <PlayingCard card="Ah" />
            <PlayingCard card="Ad" />
          </div>
          <div>
            <div className="mode-name">CASUAL</div>
            <div className="mode-sub">Mesa de amigos</div>
          </div>
        </div>
        {isHost ? (
          <GameButton tone="blue" testid="start-game" disabled={seated < 2} onClick={start}>
            START GAME
          </GameButton>
        ) : (
          <div className="wait-note">Esperando o host começar…</div>
        )}
        {isHost && seated < 2 && <div className="wait-note small">Chame alguém pelo INVITE ou adicione um bot.</div>}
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
