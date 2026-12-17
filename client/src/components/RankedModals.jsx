import React from 'react';
import Modal from './Modal';
import { Avatar } from './avatars';
import { formatReserve } from '../lib/reserve';

/** Ranking da sala: quem tem mais dinheiro na reserva. */
export function RankingModal({ open, onClose, ranking, code }) {
  return (
    <Modal open={open} onClose={onClose} title="Ranking da sala" testid="ranking-modal">
      <p className="muted">
        Reserva de cada um na sala <span className="code-tag">{code}</span>. As fichas que estão na mesa só entram na conta quando voltam para a reserva.
      </p>
      {ranking.length === 0 ? (
        <p className="muted" data-testid="ranking-empty">
          Ninguém jogou valendo aqui ainda.
        </p>
      ) : (
        <ol className="ranking" data-testid="ranking-list">
          {ranking.map((r) => (
            <li key={r.name} className={r.isMe ? 'me' : ''}>
              <span className="pos">{r.position}º</span>
              <span className="mini-avatar">
                <Avatar id={r.avatar} photo={r.photo} size="100%" />
              </span>
              <span className="rname">
                <span className="rname-text">{r.name}</span>
                {r.playing && <span className="bot-tag">NA MESA</span>}
              </span>
              <span className={`rmoney ${r.reserve < 0 ? 'debt' : ''}`}>{formatReserve(r.reserve)}</span>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}

/** Avisa quanto sai da reserva e como ela fica, antes de entrar ou recomecar. */
export function BuyInModal({ open, onClose, onConfirm, title, reserve, buyIn }) {
  return (
    <Modal open={open} onClose={onClose} title={title} testid="buyin-modal">
      <p>
        Você começa com <b>{formatReserve(buyIn)}</b>, que saem da sua reserva nesta sala.
      </p>
      <p className="buyin-sum" data-testid="buyin-sum">
        Reserva: <b>{formatReserve(reserve)}</b> → <b className={reserve - buyIn < 0 ? 'debt' : ''}>{formatReserve(reserve - buyIn)}</b>
      </p>
      <div className="modal-actions">
        <button type="button" className="gbtn" onClick={onClose}>
          Agora não
        </button>
        <button
          type="button"
          className="gbtn green"
          onClick={() => {
            onClose();
            onConfirm();
          }}
          data-testid="buyin-confirm"
        >
          Entrar
        </button>
      </div>
    </Modal>
  );
}
