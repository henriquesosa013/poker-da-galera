import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { clampRaise, formatMoney, sliderFraction, sliderMarks, stepRaise } from '../lib/betting';
import { play } from '../audio/sound';
import { CrossIcon } from './icons';

/** Painel de raise: barra que sobe de baixo, com slider, marcas, valor, - / + e CONFIRM. */
export default function RaisePanel({ legal, bigBlind, bank = 0, onClose, onConfirm }) {
  const [basis, setBasis] = useState('bank');
  const range = { min: legal.minRaiseTo, max: legal.maxRaiseTo };
  const marks = useMemo(
    () => sliderMarks({ minRaiseTo: legal.minRaiseTo, maxRaiseTo: legal.maxRaiseTo, pot: legal.pot, currentBet: legal.currentBet, basis, bank }),
    [legal.minRaiseTo, legal.maxRaiseTo, legal.pot, legal.currentBet, basis, bank]
  );
  const [amount, setAmount] = useState(legal.minRaiseTo);
  const fraction = sliderFraction(amount, range);
  const set = (value) => {
    const next = clampRaise(value, range);
    if (next !== amount) play('click', { pitch: 0.12, volume: 0.5 });
    setAmount(next);
  };
  const isAllIn = amount >= legal.maxRaiseTo;

  return (
    <motion.div
      className="raise-panel"
      initial={{ y: '110%' }}
      animate={{ y: 0 }}
      exit={{ y: '110%' }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      data-testid="raise-panel"
    >
      <button type="button" className="raise-close" onClick={onClose} aria-label="Fechar" data-testid="raise-close">
        <CrossIcon />
      </button>
      <div className="basis-tabs">
        {[
          ['bank', 'BANK'],
          ['pot', 'POT'],
        ].map(([key, label]) => (
          <button key={key} type="button" className={basis === key ? 'on' : ''} onClick={() => setBasis(key)} data-testid={`basis-${key}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="raise-main">
        <div className="slider-wrap">
          <div className="slider-track">
            {marks.slice(1, -1).map((m) => (
              <span key={m.key} className="slider-tick" style={{ left: `${sliderFraction(m.value, range) * 100}%` }} />
            ))}
            <div className="slider-thumb" style={{ left: `${fraction * 100}%` }} />
            <input
              className="slider-input"
              type="range"
              min={range.min}
              max={range.max}
              step={1}
              value={amount}
              onChange={(e) => set(Number(e.target.value))}
              aria-label="Valor da aposta"
              data-testid="raise-slider"
            />
          </div>
          <div className="slider-marks">
            {marks.map((m) => (
              <button key={m.key} type="button" className={`mark ${amount === m.value ? 'on' : ''}`} onClick={() => set(m.value)} data-testid={`mark-${m.key}`}>
                {m.key}
              </button>
            ))}
          </div>
        </div>

        <div className="amount-box">
          <button type="button" className="step" onClick={() => set(stepRaise(amount, -1, { ...range, bigBlind }))} data-testid="raise-minus" aria-label="Diminuir">
            -
          </button>
          <div className="amount" data-testid="raise-amount">
            {formatMoney(amount)}
          </div>
          <button type="button" className="step" onClick={() => set(stepRaise(amount, 1, { ...range, bigBlind }))} data-testid="raise-plus" aria-label="Aumentar">
            +
          </button>
        </div>

        <motion.button type="button" className="confirm" onClick={() => onConfirm(amount, isAllIn)} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.92, y: 3 }} data-testid="raise-confirm">
          {isAllIn ? 'ALL IN' : 'CONFIRM'}
        </motion.button>
      </div>
    </motion.div>
  );
}
