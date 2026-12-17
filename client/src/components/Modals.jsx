import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import { PlayingCard } from './PlayingCard';
import { request, leaveRoom } from '../net/socket';
import { store, useStore } from '../state/store';
import { play } from '../audio/sound';

const RANKINGS = [
  ['ROYAL FLUSH', 'As Ks Qs Js Ts', 'De 10 a Ás, todas do mesmo naipe'],
  ['STRAIGHT FLUSH', '9h 8h 7h 6h 5h', 'Cinco em sequência do mesmo naipe'],
  ['FOUR OF A KIND', 'Qs Qh Qd Qc 4s', 'Quatro cartas do mesmo valor'],
  ['FULL HOUSE', 'Js Jh Jd 8c 8s', 'Uma trinca e um par'],
  ['FLUSH', 'Ad 9d 7d 4d 2d', 'Cinco cartas do mesmo naipe'],
  ['STRAIGHT', '9s 8h 7d 6c 5s', 'Cinco cartas em sequência'],
  ['THREE OF A KIND', '7s 7h 7d Kc 2s', 'Três cartas do mesmo valor'],
  ['TWO PAIR', 'Ks Kh 5d 5c As', 'Dois pares diferentes'],
  ['ONE PAIR', 'As Ah 9d 6c 3s', 'Duas cartas do mesmo valor'],
  ['HIGH CARD', 'As Jh 8d 5c 2s', 'Nenhuma combinação: vale a carta mais alta'],
];

export function HelpModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Ranking das mãos" wide testid="help-modal">
      <p className="muted">Da mais forte para a mais fraca. Em caso de empate, valem as cartas de desempate (kickers).</p>
      <ol className="rank-list">
        {RANKINGS.map(([name, cards, text]) => (
          <li key={name} className="rank-row">
            <div className="rank-name">
              <strong>{name}</strong>
              <span>{text}</span>
            </div>
            <div className="rank-cards">
              {cards.split(' ').map((c) => (
                <PlayingCard key={c} card={c} className="mini" />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

const HOW_TO = [
  'Cada jogador recebe 2 cartas. Cinco cartas comunitárias vão para a mesa: 3 (flop), 1 (turn) e 1 (river).',
  'Na sua vez, você escolhe: CHECK (passar) ou CALL (pagar a aposta), FOLD (desistir) ou RAISE/BET (aumentar).',
  'Fora da sua vez, use as pré-ações: CHECK, CHECK/FOLD ou CALL ANY.',
  'Depois da última rodada de apostas, quem perdeu escolhe, um de cada vez, mostrar as cartas (SHOW CARDS) ou esconder (FOLD). O vencedor mostra as dele por último. Ganha a melhor mão de 5 cartas.',
  'O botão de lápis deixa você desenhar no feltro; todo mundo vê, e a mesa é limpa quando a mão termina. Com o lápis ligado, segure o botão direito do mouse para apagar por onde passar, como a borracha do Paint.',
  'O jogo continua até alguém ficar com todas as fichas da mesa. Veja o ranking das mãos no botão ? do topo.',
  'No modo Ranqueada, cada entrada tira $1,000 da sua reserva na sala e, ao sair, suas fichas voltam para ela. Veja o ranking no troféu do topo.',
  'O host usa Add Bot para completar a mesa, passa o mouse no avatar de um bot ou jogador e clica no X para remover, e usa Edit Table Settings para mudar as regras.',
];

export function SettingsModal({ open, onClose, onLeave }) {
  const settings = useStore((s) => s.settings);
  const [howTo, setHowTo] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Configurações" testid="settings-modal">
      <label className="field">
        <span>Volume geral: {Math.round(settings.master * 100)}%</span>
        <input type="range" min="0" max="1" step="0.05" value={settings.master} onChange={(e) => store.setSettings({ master: Number(e.target.value) })} data-testid="volume-master" />
      </label>
      <label className="field">
        <span>Efeitos: {Math.round(settings.effects * 100)}%</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={settings.effects}
          onChange={(e) => store.setSettings({ effects: Number(e.target.value) })}
          onPointerUp={() => play('chipBet')}
          data-testid="volume-effects"
        />
      </label>
      <label className="field check">
        <input type="checkbox" checked={settings.muted} onChange={(e) => store.setSettings({ muted: e.target.checked })} data-testid="mute" />
        <span>Mudo</span>
      </label>
      <div className="field">
        <span>Velocidade das animações</span>
        <div className="seg">
          {[0.75, 1, 1.5, 2].map((speed) => (
            <button key={speed} type="button" className={settings.speed === speed ? 'on' : ''} onClick={() => store.setSettings({ speed })} data-testid={`speed-${speed}`}>
              {speed}x
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="howto-link" onClick={() => setHowTo((v) => !v)} data-testid="how-to">
        How To {howTo ? '▲' : '▼'}
      </button>
      {howTo && (
        <ol className="howto-list" data-testid="how-to-list">
          {HOW_TO.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      <button type="button" className="danger-link" onClick={onLeave} data-testid="leave-room">
        Sair da sala
      </button>
    </Modal>
  );
}

export function TableSettingsModal({ open, onClose, settings, ranked }) {
  const [form, setForm] = useState(settings);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setForm(settings);
  }, [open, settings]);
  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const number = (key, label, min, max, suffix = '') => (
    <label className="field" key={key}>
      <span>
        {label}
        {suffix}
      </span>
      <input type="number" min={min} max={max} value={form[key]} onChange={(e) => update(key, e.target.value === '' ? '' : Number(e.target.value))} data-testid={`setting-${key}`} />
    </label>
  );

  async function save() {
    setBusy(true);
    try {
      const { smallBlind, ...patch } = form; // o small blind e calculado pelo servidor
      await request('room:settings', { patch });
      store.toast('Configurações salvas', 'ok');
      onClose();
    } catch (error) {
      store.toast(error.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Configurações da mesa" testid="table-settings-modal">
      {ranked && <p className="muted">Na Ranqueada todos começam com $1,000 e podem recomeçar.</p>}
      {!ranked && number('startingChips', 'Banco inicial', 100, 10000, ' ($100 a $10.000)')}
      {number('bigBlind', 'Big blind', 5, ranked ? 200 : 500, ` ($5 a $${ranked ? 200 : 500}; o small blind é a metade)`)}
      {number('turnTime', 'Temporizador', 15, 90, ' (15 a 90 segundos)')}
      {number('blindIncreaseMinutes', 'Dobrar blinds a cada', 0, 60, ' (minutos, 0 = desligado)')}
      {!ranked && (
        <label className="field check">
          <input type="checkbox" checked={Boolean(form.allowRebuy)} onChange={(e) => update('allowRebuy', e.target.checked)} data-testid="setting-allowRebuy" />
          <span>Permitir rebuy</span>
        </label>
      )}
      <div className="modal-actions">
        <button type="button" className="gbtn gray" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="gbtn green" onClick={save} disabled={busy} data-testid="save-settings">
          Change Settings
        </button>
      </div>
    </Modal>
  );
}

export { leaveRoom };
