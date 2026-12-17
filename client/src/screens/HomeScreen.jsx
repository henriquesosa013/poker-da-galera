import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Background from '../components/Background';
import AuthPanel, { AccountCard } from '../components/AuthPanel';
import ProfileModal from '../components/ProfileModal';
import { GameButton } from '../components/ActionBar';
import { createRoom } from '../net/socket';
import { myRooms, signOut } from '../net/api';
import { formatReserve, timeLeft } from '../lib/reserve';
import { store, useStore } from '../state/store';

/** Salas Ranqueadas de quem tem conta, com a reserva em cada uma e o prazo para sumirem. */
function MyRooms({ user, navigate }) {
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    myRooms()
      .then((list) => alive && setRooms(list))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [user.id]);

  if (error) return <p className="muted">{error}</p>;
  if (rooms.length === 0) return <p className="muted">Suas salas Ranqueadas aparecem aqui.</p>;
  return (
    <div className="field">
      <span>Suas salas Ranqueadas</span>
      <ul className="my-rooms" data-testid="my-rooms">
        {rooms.map((room) => (
          <li key={room.code}>
            <button type="button" onClick={() => navigate(`/sala/${room.code}`)} data-testid={`my-room-${room.code}`}>
              <span className="code-tag">{room.code}</span>
              <span className={`rmoney ${room.reserve < 0 ? 'debt' : ''}`}>{formatReserve(room.reserve)}</span>
              <small>{room.online > 0 ? `${room.online} na sala agora` : timeLeft(room.expiresAt, Date.now())}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tela inicial: convidado ou conta, depois "Criar sala" ou "Entrar com codigo". */
export default function HomeScreen({ navigate, presetCode = '' }) {
  const profile = useStore((s) => s.profile);
  const account = useStore((s) => s.account);
  const [code, setCode] = useState(presetCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const { user } = account;

  function requireName() {
    if (!user && !profile.name.trim()) {
      setError('Escolha um nome para entrar na mesa.');
      return false;
    }
    setError('');
    return true;
  }

  async function create() {
    if (!requireName()) return;
    setBusy(true);
    try {
      const session = await createRoom({ name: profile.name.trim(), avatar: profile.avatar });
      navigate(`/sala/${session.code}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function join() {
    if (!requireName()) return;
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) {
      setError('Digite o código da sala (6 letras e números).');
      return;
    }
    navigate(`/sala/${clean}`);
  }

  const actions = (
    <>
      {error && (
        <div className="form-error" role="alert" data-testid="form-error">
          {error}
        </div>
      )}
      <div className="home-actions">
        <GameButton tone="green" testid="create-room" disabled={busy} onClick={create}>
          Criar sala
        </GameButton>
        <div className="join-row">
          <input
            className="text-input code"
            value={code}
            maxLength={8}
            placeholder="CÓDIGO"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && join()}
            data-testid="code-input"
          />
          <GameButton tone="blue" testid="join-room" onClick={join}>
            Entrar com código
          </GameButton>
        </div>
      </div>
    </>
  );

  return (
    <div className="scene home">
      <Background />
      <motion.div className="home-card" initial={{ y: 60, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 16 }} data-testid="home">
        <motion.h1 className="logo" initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 10 }}>
          <span className="logo-suit">♠</span> Poker da Galera <span className="logo-suit red">♥</span>
        </motion.h1>
        <p className="tagline">Texas Hold&apos;em com os amigos, direto no navegador</p>

        {account.loading ? (
          <p className="muted center">Carregando…</p>
        ) : user ? (
          <>
            <AccountCard user={user} onEdit={() => setProfileOpen(true)} onSignOut={() => signOut().catch((e) => store.toast(e.message, 'error'))} />
            <MyRooms user={user} navigate={navigate} />
            {actions}
          </>
        ) : (
          <AuthPanel>{actions}</AuthPanel>
        )}
      </motion.div>
      {user && <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} user={user} />}
    </div>
  );
}
