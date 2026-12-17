import React, { useState } from 'react';
import { motion } from 'framer-motion';
import Background from '../components/Background';
import { Avatar, AVATARS } from '../components/avatars';
import { GameButton } from '../components/ActionBar';
import { createRoom } from '../net/socket';
import { store, useStore } from '../state/store';
import { play } from '../audio/sound';

/** Tela inicial: nome + avatar, depois "Criar sala" ou "Entrar com codigo". */
export default function HomeScreen({ navigate, presetCode = '' }) {
  const profile = useStore((s) => s.profile);
  const [code, setCode] = useState(presetCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const valid = profile.name.trim().length > 0;

  function requireName() {
    if (!valid) {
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

  return (
    <div className="scene home">
      <Background />
      <motion.div className="home-card" initial={{ y: 60, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 16 }} data-testid="home">
        <motion.h1 className="logo" initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 10 }}>
          <span className="logo-suit">♠</span> Poker da Galera <span className="logo-suit red">♥</span>
        </motion.h1>
        <p className="tagline">Texas Hold&apos;em com os amigos, direto no navegador</p>

        <label className="field">
          <span>Seu nome</span>
          <input
            className="text-input"
            value={profile.name}
            maxLength={16}
            placeholder="Como a galera te chama?"
            onChange={(e) => store.setProfile({ name: e.target.value })}
            data-testid="name-input"
          />
        </label>

        <div className="field">
          <span>Escolha seu personagem</span>
          <div className="avatar-grid" data-testid="avatar-grid">
            {AVATARS.map((a, i) => (
              <motion.button
                key={a.name}
                type="button"
                className={`avatar-pick ${profile.avatar === i ? 'on' : ''}`}
                onClick={() => {
                  play('click', { pitch: 0.1 });
                  store.setProfile({ avatar: i });
                }}
                whileHover={{ scale: 1.12, rotate: -4 }}
                whileTap={{ scale: 0.9 }}
                aria-label={a.name}
                aria-pressed={profile.avatar === i}
                data-testid={`avatar-${i}`}
              >
                <Avatar id={i} size="100%" />
              </motion.button>
            ))}
          </div>
        </div>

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
      </motion.div>
    </div>
  );
}
