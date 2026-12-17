import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Avatar } from './avatars';
import { GameButton } from './ActionBar';
import { confetti } from '../anim/fx';
import { request } from '../net/socket';
import { store } from '../state/store';

function Trophy() {
  return (
    <motion.svg viewBox="0 0 120 120" className="trophy" initial={{ scale: 0, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 10, delay: 0.1 }}>
      <path d="M34 20 H86 V50 C86 68 74 78 60 78 C46 78 34 68 34 50Z" fill="#ffd23f" stroke="#e8a400" strokeWidth="4" />
      <path d="M34 28 H18 C18 48 26 58 38 60 M86 28 H102 C102 48 94 58 82 60" fill="none" stroke="#e8a400" strokeWidth="6" strokeLinecap="round" />
      <rect x="52" y="78" width="16" height="16" fill="#e8a400" />
      <rect x="38" y="94" width="44" height="12" rx="5" fill="#8a5a2b" />
      <path d="M60 30 L64 42 L77 43 L67 51 L70 63 L60 56 L50 63 L53 51 L43 43 L56 42Z" fill="#fff4b0" />
    </motion.svg>
  );
}

/** Tela final: troféu, confete e o ranking. O host volta ao lobby da mesa (ou volta sozinho). */
export default function WinnerScreen({ view }) {
  const result = view.table.gameResult;
  const isHost = Boolean(view.me && view.me.isHost);

  useEffect(() => {
    const stop = confetti({ count: 110 });
    return stop;
  }, []);

  if (!result) return null;
  const winner = result.ranking[0];
  const photoOf = (id) => (view.members.find((m) => m.id === id) || {}).photo;

  return (
    <motion.div className="winner-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="winner-screen">
      <motion.div className="winner-card" initial={{ y: 80, scale: 0.8 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}>
        <Trophy />
        <h1>{winner ? `${winner.name} venceu!` : 'Fim da partida'}</h1>
        {winner && (
          <div className="winner-avatar">
            <Avatar id={winner.avatar} photo={photoOf(winner.id)} size="100%" />
          </div>
        )}
        <ol className="ranking">
          {result.ranking.map((r, i) => (
            <motion.li key={r.id} initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.3 + i * 0.1 }}>
              <span className="pos">{i + 1}º</span>
              <span className="mini-avatar">
                <Avatar id={r.avatar} photo={photoOf(r.id)} size="100%" />
              </span>
              <span className="rname">
                {r.name}
                {r.isBot && <span className="bot-tag">BOT</span>}
              </span>
              <span className="rchips">{i === 0 ? '🏆' : ''}</span>
            </motion.li>
          ))}
        </ol>
        {isHost ? (
          <GameButton
            tone="green"
            testid="back-to-lobby"
            onClick={() => request('room:backToLobby').catch((error) => store.toast(error.message, 'error'))}
          >
            Voltar ao lobby
          </GameButton>
        ) : (
          <div className="wait-note small">Voltando ao lobby da mesa…</div>
        )}
      </motion.div>
    </motion.div>
  );
}
