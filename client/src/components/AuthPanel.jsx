import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Avatar, AVATARS } from './avatars';
import { GameButton } from './ActionBar';
import { signIn, signUp } from '../net/api';
import { store, useStore } from '../state/store';
import { play } from '../audio/sound';

/** Os 12 personagens para escolher. */
export function AvatarGrid({ value, onChange, compact = false }) {
  return (
    <div className={`avatar-grid ${compact ? 'compact' : ''}`} data-testid="avatar-grid">
      {AVATARS.map((a, i) => (
        <motion.button
          key={a.name}
          type="button"
          className={`avatar-pick ${value === i ? 'on' : ''}`}
          onClick={() => {
            play('click', { pitch: 0.1 });
            onChange(i);
          }}
          whileHover={{ scale: 1.12, rotate: -4 }}
          whileTap={{ scale: 0.9 }}
          aria-label={a.name}
          aria-pressed={value === i}
          data-testid={`avatar-${i}`}
        >
          <Avatar id={i} size="100%" />
        </motion.button>
      ))}
    </div>
  );
}

function AccountForm({ mode }) {
  const avatar = useStore((s) => s.profile.avatar);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const creating = mode === 'signup';

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (creating) await signUp(username.trim(), password, avatar);
      else await signIn(username.trim(), password);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} data-testid={creating ? 'signup-form' : 'signin-form'}>
      <label className="field">
        <span>Usuário</span>
        <input className="text-input" name="username" autoComplete="username" autoCapitalize="none" spellCheck="false" maxLength={16} value={username} onChange={(e) => setUsername(e.target.value)} data-testid="username-input" />
        {creating && <small>De 3 a 16 letras, números ou _. É o nome que aparece na mesa.</small>}
      </label>
      <label className="field">
        <span>Senha</span>
        <input className="text-input" name="password" type="password" autoComplete={creating ? 'new-password' : 'current-password'} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} data-testid="password-input" />
        {creating && <small>Pelo menos 8 caracteres. Guarde bem: não dá para recuperar depois.</small>}
      </label>
      {creating && (
        <div className="field">
          <span>Escolha seu personagem</span>
          <AvatarGrid compact value={avatar} onChange={(i) => store.setProfile({ avatar: i })} />
        </div>
      )}
      {error && (
        <div className="form-error" role="alert" data-testid="auth-error">
          {error}
        </div>
      )}
      <div className="home-actions">
        <button type="submit" className="gbtn green" disabled={busy || !username.trim() || !password} data-testid="auth-submit">
          {busy ? 'Um instante…' : creating ? 'Criar conta' : 'Entrar na conta'}
        </button>
      </div>
    </form>
  );
}

const TABS = [
  ['guest', 'Convidado'],
  ['signin', 'Entrar'],
  ['signup', 'Criar conta'],
];

/** Quem ainda nao entrou: jogar como convidado, entrar ou criar conta. `children` sao os botoes do convidado. */
export default function AuthPanel({ children }) {
  const profile = useStore((s) => s.profile);
  const account = useStore((s) => s.account);
  const [tab, setTab] = useState('guest');

  return (
    <>
      {account.enabled && (
        <div className="seg auth-tabs" role="tablist">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)} data-testid={`tab-${key}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      {tab === 'guest' ? (
        <>
          <label className="field">
            <span>Seu nome</span>
            <input className="text-input" value={profile.name} maxLength={16} placeholder="Como a galera te chama?" onChange={(e) => store.setProfile({ name: e.target.value })} data-testid="name-input" />
          </label>
          <div className="field">
            <span>Escolha seu personagem</span>
            <AvatarGrid value={profile.avatar} onChange={(i) => store.setProfile({ avatar: i })} />
          </div>
          {children}
        </>
      ) : (
        <AccountForm key={tab} mode={tab} />
      )}
    </>
  );
}

/** Cartao de quem ja entrou: foto ou personagem, nome e os botoes do perfil. */
export function AccountCard({ user, onEdit, onSignOut }) {
  return (
    <div className="account-card" data-testid="account-card">
      <div className="account-avatar">
        <Avatar id={user.avatar} photo={user.photo} size="100%" />
      </div>
      <div className="account-name">{user.username}</div>
      {onEdit && (
        <GameButton testid="edit-profile" onClick={onEdit}>
          Perfil
        </GameButton>
      )}
      {onSignOut && (
        <GameButton testid="sign-out" onClick={onSignOut}>
          Sair
        </GameButton>
      )}
    </div>
  );
}
