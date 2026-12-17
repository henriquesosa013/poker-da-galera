import {
  SEAT_COUNT,
  seatPositions,
  relativeSeat,
  sliderMarks,
  clampRaise,
  stepRaise,
  sliderFraction,
  actionLabel,
  formatMoney,
  timerFraction,
} from './betting';

describe('painel de raise (FR7.7)', () => {
  const limits = { minRaiseTo: 40, maxRaiseTo: 1000, pot: 200, currentBet: 20 };

  test('as marcas sao MIN, 1/4, 1/2, 3/4 e ALL IN, em ordem crescente e dentro dos limites', () => {
    const marks = sliderMarks(limits);
    expect(marks.map((m) => m.key)).toEqual(['MIN', '1/4', '1/2', '3/4', 'ALL IN']);
    expect(marks[0].value).toBe(40);
    expect(marks[1].value).toBe(70); // 20 + 200/4
    expect(marks[2].value).toBe(120);
    expect(marks[3].value).toBe(170);
    expect(marks[4].value).toBe(1000);
    const values = marks.map((m) => m.value);
    expect([...values].sort((a, b) => a - b)).toEqual(values);
  });

  test('no modo BANK as fracoes saem das minhas fichas, nao do pote', () => {
    const marks = sliderMarks({ ...limits, basis: 'bank', bank: 400 });
    expect(marks[1].value).toBe(120); // 20 + 400/4
    expect(marks[2].value).toBe(220);
    expect(marks[3].value).toBe(320);
  });

  test('um pote pequeno nunca gera valor abaixo do minimo e um pote enorme nunca passa do all-in', () => {
    const small = sliderMarks({ minRaiseTo: 40, maxRaiseTo: 500, pot: 10, currentBet: 20 });
    expect(Math.min(...small.map((m) => m.value))).toBe(40);
    const huge = sliderMarks({ minRaiseTo: 40, maxRaiseTo: 500, pot: 100000, currentBet: 20 });
    expect(Math.max(...huge.map((m) => m.value))).toBe(500);
  });

  test('o botao - e + andam um big blind e respeitam o minimo e o maximo', () => {
    const range = { min: 40, max: 100, bigBlind: 20 };
    expect(stepRaise(60, 1, range)).toBe(80);
    expect(stepRaise(60, -1, range)).toBe(40);
    expect(stepRaise(40, -1, range)).toBe(40);
    expect(stepRaise(100, 1, range)).toBe(100);
    expect(clampRaise(NaN, { min: 40, max: 100 })).toBe(40);
    expect(clampRaise(7.6, { min: 5, max: 10 })).toBe(8);
  });

  test('a posicao do slider vai de 0 (minimo) a 1 (all-in)', () => {
    expect(sliderFraction(40, { min: 40, max: 140 })).toBe(0);
    expect(sliderFraction(140, { min: 40, max: 140 })).toBe(1);
    expect(sliderFraction(90, { min: 40, max: 140 })).toBe(0.5);
    expect(sliderFraction(5, { min: 10, max: 10 })).toBe(1);
  });
});

describe('assentos e etiquetas (FR7.3, FR9.4)', () => {
  test('existem 8 posicoes para cada orientacao, todas dentro do palco', () => {
    for (const portrait of [false, true]) {
      const positions = seatPositions(portrait);
      expect(positions).toHaveLength(SEAT_COUNT);
      for (const p of positions) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(100);
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(100);
      }
    }
  });

  test('o jogador local sempre fica no indice 0 (embaixo), e os outros giram em volta', () => {
    expect(relativeSeat(3, 3)).toBe(0);
    expect(relativeSeat(4, 3)).toBe(1);
    expect(relativeSeat(2, 3)).toBe(7);
    expect(relativeSeat(5, null)).toBe(5);
  });

  test('as etiquetas de acao seguem o formato da especificacao', () => {
    expect(actionLabel({ type: 'check', amount: 0 })).toBe('CHECK');
    expect(actionLabel({ type: 'call', amount: 154 })).toBe('CALL $154');
    expect(actionLabel({ type: 'bet', amount: 10 })).toBe('BET $10');
    expect(actionLabel({ type: 'raise', amount: 374 })).toBe('RAISE $374');
    expect(actionLabel({ type: 'allin', amount: 1000 })).toBe('ALL IN');
    expect(actionLabel({ type: 'fold', amount: 0 })).toBe('FOLD');
    expect(actionLabel(null)).toBeNull();
    expect(formatMoney(6216)).toBe('$6,216');
  });

  test('o timer da vez esvazia de 1 ate 0', () => {
    expect(timerFraction(31000, 30, 1000)).toBe(1);
    expect(timerFraction(31000, 30, 16000)).toBe(0.5);
    expect(timerFraction(31000, 30, 99000)).toBe(0);
    expect(timerFraction(null, 30, 0)).toBe(0);
  });
});
