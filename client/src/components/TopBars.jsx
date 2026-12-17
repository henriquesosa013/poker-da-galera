import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { request } from '../net/socket';
import { store } from '../state/store';
import { play } from '../audio/sound';
import { GearIcon, PencilIcon, PersonPlusIcon, PlusIcon, QuestionIcon, SmileIcon } from './icons';

const EMOJIS = ['😀', '😂', '😎', '😭', '😡', '👍', '👏', '🔥', '🎉', '🤔', '😱', '💰'];

function send(event, payload) {
  return request(event, payload).catch((error) => store.toast(error.message, 'error'));
}

async function copyInvite(code) {
  const link = `${window.location.origin}/sala/${code}`;
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    const area = document.createElement('textarea');
    area.value = link;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
  store.toast('Link da sala copiado!', 'ok');
}

function Pill({ children, onClick, testid, tone = '', active = false }) {
  return (
    <motion.button
      type="button"
      className={`pill ${tone} ${active ? 'active' : ''}`}
      onClick={() => {
        play('click', { pitch: 0.03 });
        onClick();
      }}
      whileHover={{ scale: 1.07 }}
      whileTap={{ scale: 0.92, y: 2 }}
      transition={{ type: 'spring', stiffness: 500, damping: 18 }}
      data-testid={testid}
    >
      {children}
    </motion.button>
  );
}

function RoundButton({ children, onClick, label, testid, active }) {
  return (
    <motion.button
      type="button"
      className={`round-btn ${active ? 'active' : ''}`}
      aria-pressed={active}
      onClick={() => {
        play('click', { pitch: 0.03 });
        onClick();
      }}
      whileHover={{ scale: 1.12, rotate: 6 }}
      whileTap={{ scale: 0.9 }}
      aria-label={label}
      data-testid={testid}
    >
      {children}
    </motion.button>
  );
}

export default function TopBars({ view, myId, onHelp, onSettings, pencil, onPencil }) {
  const { me, room, table } = view;
  const [botMenu, setBotMenu] = useState(false);
  const [emojiMenu, setEmojiMenu] = useState(false);
  const isPlayer = me && me.role === 'player';
  const seated = table.players.length;
  const canAddBot = me && me.isHost && seated < 8;
  const mySeat = table.players.find((p) => p.id === myId);

  return (
    <>
      <div className="top-left">
        {isPlayer ? (
          <Pill testid="spectate" onClick={() => send('room:spectate')}>
            <span className="dot" />
            <span className="pill-text">SPECTATE</span>
          </Pill>
        ) : (
          <Pill testid="spectating" tone="on" active onClick={() => send('room:sitDown')}>
            <span className="dot on" />
            <span className="pill-text">ASSISTINDO</span>
          </Pill>
        )}
        <Pill testid="invite" tone="invite" onClick={() => copyInvite(room.code)}>
          <span className="invite-icon">
            <PersonPlusIcon />
          </span>
          <span className="pill-text">INVITE</span>
        </Pill>
        {canAddBot && (
          <div className="menu-anchor">
            <Pill testid="add-bot" tone="ghost" onClick={() => setBotMenu((v) => !v)}>
              <PlusIcon />
              <span className="pill-text">Add Bot</span>
            </Pill>
            <AnimatePresence>
              {botMenu && (
                <motion.div className="popover" initial={{ opacity: 0, y: -8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                  {[
                    ['easy', 'Fácil'],
                    ['medium', 'Médio'],
                    ['hard', 'Difícil'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className="popover-item"
                      data-testid={`bot-${value}`}
                      onClick={() => {
                        setBotMenu(false);
                        send('room:addBot', { difficulty: value });
                      }}
                    >
                      Bot {label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
        {isPlayer && mySeat && room.status === 'playing' && !mySeat.sittingOut && (
          <Pill testid="sit-out" tone="ghost" onClick={() => send('player:sitOut', { value: true })}>
            <span className="pill-text">Sit Out</span>
          </Pill>
        )}
      </div>

      <div className="top-right">
        {isPlayer && (
          <RoundButton label="Desenhar na mesa" testid="pencil-btn" active={pencil} onClick={onPencil}>
            <PencilIcon />
          </RoundButton>
        )}
        <div className="menu-anchor">
          <RoundButton label="Emojis" testid="emoji-btn" onClick={() => setEmojiMenu((v) => !v)}>
            <SmileIcon />
          </RoundButton>
          <AnimatePresence>
            {emojiMenu && (
              <motion.div className="popover emoji-grid" initial={{ opacity: 0, y: -8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className="emoji-item"
                    data-testid={`emoji-${emoji}`}
                    onClick={() => {
                      setEmojiMenu(false);
                      send('game:emoji', { emoji });
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <RoundButton label="Ajuda" testid="help-btn" onClick={onHelp}>
          <QuestionIcon />
        </RoundButton>
        <RoundButton label="Configuracoes" testid="settings-btn" onClick={onSettings}>
          <GearIcon />
        </RoundButton>
      </div>
    </>
  );
}
