import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import Background from './Background';
import Mascot from './Mascot';
import Seat from './Seat';
import MyHand from './MyHand';
import PotDisplay from './PotDisplay';
import ActionBar from './ActionBar';
import TopBars from './TopBars';
import LobbyOverlay from './LobbyOverlay';
import WinnerScreen from './WinnerScreen';
import { FlipCard } from './PlayingCard';
import { DrawCanvas, DrawPad } from './DrawLayer';
import { HelpModal, SettingsModal, TableSettingsModal } from './Modals';
import { BuyInModal, RankingModal } from './RankedModals';
import { relativeSeat, seatPositions } from '../lib/betting';
import { store, useStore } from '../state/store';
import { setSpeed } from '../anim/fx';
import { leaveRoom, request } from '../net/socket';

/**
 * Mesa em SVG, com medidas tiradas das imagens de referencia (1300 x 720): aro azul-acinzentado com
 * espessura, sombra interna, faixa lilas, linha branca e feltro. No topo, o feltro sobe ate o aro e
 * abre o encaixe do mascote.
 */
function TableSvg() {
  return (
    <svg viewBox="288 120 706 550" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">
      <defs>
        <clipPath id="bowl">
          <ellipse cx="641.5" cy="381" rx="313" ry="233" />
        </clipPath>
      </defs>
      <ellipse cx="641" cy="409" rx="353" ry="258" fill="#333b76" />
      <ellipse cx="641" cy="381" rx="353" ry="258" fill="#505893" />
      <ellipse cx="641.5" cy="381" rx="315" ry="235" fill="#2b336f" />
      <g clipPath="url(#bowl)">
        <ellipse cx="642" cy="392" rx="313" ry="235" fill="#8f9ee4" />
        <ellipse cx="640.5" cy="386" rx="297.5" ry="215" fill="#fff" />
        <path d="M500 214 C528 190 560 190 560 160 V130 H722 V160 C722 190 754 190 782 214Z" fill="#fff" />
        <ellipse cx="640.5" cy="386" rx="292.5" ry="210" fill="#75bb89" />
        <path d="M496 224 C534 194 566 196 566 162 V130 H716 V162 C716 196 748 194 786 224 L700 300 H580Z" fill="#75bb89" />
      </g>
    </svg>
  );
}

/** true quando a tela e vertical (celular): a mesa vira em pe e os botoes ficam maiores. */
function usePortrait() {
  const query = '(max-aspect-ratio: 4/5)';
  const [portrait, setPortrait] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setPortrait(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return portrait;
}

export default function TableScene({ view, myId }) {
  const display = useStore((s) => s.display);
  const clockOffset = useStore((s) => s.clockOffset);
  const settings = useStore((s) => s.settings);
  const portrait = usePortrait();
  const [pencil, setPencil] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tableSettingsOpen, setTableSettingsOpen] = useState(false);

  const [rankingOpen, setRankingOpen] = useState(false);
  const [buyIn, setBuyIn] = useState(null); // pedido esperando a confirmacao: 'room:sitDown' ou 'player:rebuy'

  const { table, room, me } = view;
  const ranked = room.mode === 'RANKED';
  const send = (event) => request(event).catch((e) => store.toast(e.message, 'error'));
  // Com a partida andando, sentar ou recomecar tira dinheiro da reserva na hora: confirma antes.
  const sit = () => (ranked && me && me.hasAccount && room.status === 'playing' ? setBuyIn('room:sitDown') : send('room:sitDown'));
  const rebuy = () => (ranked ? setBuyIn('player:rebuy') : send('player:rebuy'));
  const photos = Object.fromEntries(view.members.map((m) => [m.id, m.photo]));
  const mySeat = table.players.find((p) => p.id === myId);
  const positions = useMemo(() => seatPositions(portrait), [portrait]);

  useEffect(() => {
    setSpeed(settings.speed);
  }, [settings.speed]);

  const lobby = room.status === 'lobby';
  const gameOver = room.status === 'gameOver';
  const community = display.community;
  const myMade = new Set((me && table.me && table.me.bestCards) || []);
  const sidePot = display.potShown > 0 && table.pots.length > 1 ? table.pots.slice(1).reduce((a, b) => a + b, 0) : 0;
  const mainPot = Math.max(0, display.potShown - sidePot);

  const seatPos = (player) => positions[relativeSeat(player.seat, mySeat ? mySeat.seat : 0)];
  const myPos = positions[0];

  const glowFor = (card) => {
    if (display.dim) return display.winBest.includes(card) ? 'win' : null;
    return myMade.has(card) ? 'green' : null;
  };

  return (
    <div className={`scene ${portrait ? 'portrait' : 'landscape'}`}>
      <Background />
      <div className="stage" data-testid="stage">
        <TopBars view={view} myId={myId} onHelp={() => setHelpOpen(true)} onSettings={() => setSettingsOpen(true)} pencil={pencil} onPencil={() => setPencil((on) => !on)} onRanking={() => setRankingOpen(true)} onSit={sit} />

        <div className="table-wrap">
          <div className="table-oval" data-testid="table">
            <TableSvg />
            <DrawCanvas />
          </div>
          <div className="mascot-wrap">
            <Mascot mood={display.mascot} />
          </div>
          <div className="card-slot" />

          {!lobby && (
            <>
              <PotDisplay pot={mainPot} sidePot={sidePot} />
              <div className="community" data-testid="community">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="community-slot">
                    {community[i] && (
                      <FlipCard
                        key={community[i]}
                        card={community[i]}
                        faceUp
                        fromY={-120}
                        glow={glowFor(community[i])}
                        dim={display.dim && !display.winBest.includes(community[i])}
                      />
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {pencil && me && me.role === 'player' && !gameOver && <DrawPad myId={myId} />}

        {table.players.map((player) => (
          <Seat
            key={player.id}
            player={player}
            photo={photos[player.id]}
            position={seatPos(player)}
            isMe={player.id === myId}
            table={table}
            display={display}
            clockOffset={clockOffset}
            flip={seatPos(player).x > 55}
            handLabel={player.id === myId && table.me ? table.me.handLabel : null}
            onRemove={me && me.isHost && player.id !== myId ? () => request('room:removeMember', { id: player.id }).catch((e) => store.toast(e.message, 'error')) : null}
          />
        ))}

        {!lobby && <MyHand me={table.me && { ...table.me, id: myId }} display={display} position={myPos} folded={Boolean(mySeat && mySeat.folded)} shown={Boolean(mySeat && mySeat.shown && ['showdown', 'handOver'].includes(table.phase))} />}

        {lobby && <LobbyOverlay view={view} onEditSettings={() => setTableSettingsOpen(true)} />}

        {!lobby && !gameOver && <ActionBar view={view} myId={myId} onSit={sit} onRebuy={rebuy} />}
        {lobby && me && me.role === 'spectator' && <ActionBar view={view} myId={myId} onSit={sit} onRebuy={rebuy} />}
      </div>

      <AnimatePresence>{gameOver && <WinnerScreen key="winner" view={view} />}</AnimatePresence>

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onLeave={async () => {
          setSettingsOpen(false);
          await leaveRoom();
          window.history.pushState({}, '', '/');
          window.dispatchEvent(new PopStateEvent('popstate'));
        }}
      />
      <TableSettingsModal open={tableSettingsOpen} onClose={() => setTableSettingsOpen(false)} settings={room.settings} ranked={ranked} />
      {ranked && <RankingModal open={rankingOpen} onClose={() => setRankingOpen(false)} ranking={view.ranking} code={room.code} />}
      {ranked && me && me.hasAccount && (
        <BuyInModal
          open={buyIn !== null}
          onClose={() => setBuyIn(null)}
          onConfirm={() => send(buyIn)}
          title={buyIn === 'player:rebuy' ? 'Recomeçar' : 'Entrar na mesa'}
          reserve={me.reserve}
          buyIn={room.buyIn}
        />
      )}
    </div>
  );
}
