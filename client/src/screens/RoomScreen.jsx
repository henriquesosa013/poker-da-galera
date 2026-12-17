import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import Background from '../components/Background';
import TableScene from '../components/TableScene';
import { Avatar, AVATARS } from '../components/avatars';
import { GameButton } from '../components/ActionBar';
import { joinRoom, rejoinRoom, socket } from '../net/socket';
import { loadSession, store, useStore } from '../state/store';

/** /sala/ABC123: reconecta pelo token salvo, ou pede nome e avatar para entrar. */
export default function RoomScreen({ code, navigate }) {
  const view = useStore((s) => s.view);
  const session = useStore((s) => s.session);
  const profile = useStore((s) => s.profile);
  const connected = useStore((s) => s.connected);
  const [phase, setPhase] = useState('checking'); // checking | form | ready
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const tried = useRef('');

  const upper = code.toUpperCase();
  const inThisRoom = session && session.code === upper && view && view.room.code === upper;

  useEffect(() => {
    if (!connected) return;
    if (inThisRoom) {
      setPhase('ready');
      return;
    }
    if (tried.current === upper) return;
    tried.current = upper;
    const saved = loadSession(upper);
    if (!saved) {
      setPhase('form');
      return;
    }
    rejoinRoom(upper, saved.token)
      .then(() => setPhase('ready'))
      .catch(() => setPhase('form'));
  }, [connected, upper, inThisRoom]);

  async function enter(spectate) {
    if (!profile.name.trim()) {
      setError('Escolha um nome para entrar.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await joinRoom(upper, { name: profile.name.trim(), avatar: profile.avatar }, spectate);
      setPhase('ready');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (inThisRoom) return <TableScene view={view} myId={session.memberId} />;

  if (!connected) {
    return (
      <div className="scene home">
        <Background />
        <div className="home-card small" data-testid="connecting">
          <h2>Conectando ao servidor…</h2>
          <p className="muted">Se demorar, o servidor pode estar acordando. Isso leva alguns segundos.</p>
        </div>
      </div>
    );
  }

  if (phase === 'checking') {
    return (
      <div className="scene home">
        <Background />
        <div className="home-card small">
          <h2>Entrando na sala {upper}…</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="scene home">
      <Background />
      <motion.div className="home-card small" initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 18 }} data-testid="join-form">
        <h2>
          Sala <span className="code-tag">{upper}</span>
        </h2>
        <label className="field">
          <span>Seu nome</span>
          <input className="text-input" value={profile.name} maxLength={16} placeholder="Como a galera te chama?" onChange={(e) => store.setProfile({ name: e.target.value })} data-testid="name-input" />
        </label>
        <div className="avatar-grid compact">
          {AVATARS.map((a, i) => (
            <button key={a.name} type="button" className={`avatar-pick ${profile.avatar === i ? 'on' : ''}`} onClick={() => store.setProfile({ avatar: i })} aria-label={a.name} data-testid={`avatar-${i}`}>
              <Avatar id={i} size="100%" />
            </button>
          ))}
        </div>
        {error && (
          <div className="form-error" role="alert" data-testid="form-error">
            {error}
          </div>
        )}
        <div className="home-actions">
          <GameButton tone="green" testid="enter-room" disabled={busy} onClick={() => enter(false)}>
            Entrar na mesa
          </GameButton>
          <GameButton tone="gray" testid="enter-spectate" disabled={busy} onClick={() => enter(true)}>
            Só assistir
          </GameButton>
          <GameButton tone="gray" testid="back-home" onClick={() => navigate('/')}>
            Voltar
          </GameButton>
        </div>
      </motion.div>
    </div>
  );
}

// Reconecta ao voltar para a aba (celulares suspendem a conexao em segundo plano).
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !socket.connected) socket.connect();
});
