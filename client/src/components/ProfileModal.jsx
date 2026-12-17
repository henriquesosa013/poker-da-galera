import React, { useEffect, useRef, useState } from 'react';
import Modal from './Modal';
import { Avatar } from './avatars';
import { AvatarGrid } from './AuthPanel';
import { removePhoto, saveAvatar, savePassword, savePhoto } from '../net/api';
import { cropSquare } from '../lib/reserve';
import { store } from '../state/store';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const OUTPUT = 256;

/** Ajusta a foto no circulo (arrastar e zoom) e devolve um JPEG de 256 x 256. */
function PhotoCropper({ bitmap, busy, onCancel, onDone }) {
  const canvas = useRef(null);
  const drag = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: bitmap.width / 2, y: bitmap.height / 2 });
  const crop = cropSquare(bitmap, zoom, center);

  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    ctx.fillStyle = '#fff'; // PNG e WebP transparentes ganham fundo branco
    ctx.fillRect(0, 0, OUTPUT, OUTPUT);
    ctx.drawImage(bitmap, crop.x, crop.y, crop.size, crop.size, 0, 0, OUTPUT, OUTPUT);
  }, [bitmap, crop.x, crop.y, crop.size]);

  function move(event) {
    if (!drag.current) return;
    const scale = crop.size / canvas.current.getBoundingClientRect().width;
    const { x, y, from } = drag.current;
    const next = { x: from.x - (event.clientX - x) * scale, y: from.y - (event.clientY - y) * scale };
    setCenter(cropSquare(bitmap, zoom, next).center);
  }

  return (
    <div className="cropper" data-testid="photo-cropper">
      <canvas
        ref={canvas}
        width={OUTPUT}
        height={OUTPUT}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, from: crop.center };
        }}
        onPointerMove={move}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      />
      <label className="field">
        <span>Zoom (arraste a foto para ajustar)</span>
        <input type="range" min="1" max="4" step="0.02" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} data-testid="photo-zoom" />
      </label>
      <div className="modal-actions">
        <button type="button" className="gbtn" onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="gbtn green" disabled={busy} onClick={() => canvas.current.toBlob(onDone, 'image/jpeg', 0.9)} data-testid="photo-save">
          Usar foto
        </button>
      </div>
    </div>
  );
}

function PasswordForm({ run, busy }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await savePassword(current, next);
          setCurrent('');
          setNext('');
        }, 'Senha trocada');
      }}
    >
      <label className="field">
        <span>Senha atual</span>
        <input className="text-input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} data-testid="current-password" />
      </label>
      <label className="field">
        <span>Senha nova (8 caracteres ou mais)</span>
        <input className="text-input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} data-testid="new-password" />
      </label>
      <button type="submit" className="gbtn green" disabled={busy || !current || !next} data-testid="save-password">
        Trocar senha
      </button>
    </form>
  );
}

/** Perfil de quem tem conta: foto, personagem e senha. */
export default function ProfileModal({ open, onClose, user }) {
  const [bitmap, setBitmap] = useState(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);

  useEffect(() => {
    if (open) return;
    setBitmap(null);
    setPasswordOpen(false);
    setError('');
  }, [open]);

  async function run(task, done) {
    setBusy(true);
    setError('');
    try {
      await task();
      store.toast(done, 'ok');
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function pick(event) {
    const file = event.target.files[0];
    event.target.value = ''; // deixa escolher o mesmo arquivo de novo
    if (!file) return;
    setError('');
    if (!TYPES.includes(file.type)) {
      setError('Escolha uma imagem JPG, PNG ou WebP.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('A foto pode ter no máximo 5 MB.');
      return;
    }
    try {
      setBitmap(await createImageBitmap(file));
    } catch {
      setError('Não consegui abrir essa imagem. Tente outra.');
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Seu perfil" testid="profile-modal">
      {error && (
        <div className="form-error" role="alert" data-testid="profile-error">
          {error}
        </div>
      )}
      {bitmap ? (
        <PhotoCropper
          bitmap={bitmap}
          busy={busy}
          onCancel={() => setBitmap(null)}
          onDone={async (blob) => {
            if (await run(() => savePhoto(blob), 'Foto nova no perfil!')) setBitmap(null);
          }}
        />
      ) : (
        <>
          <div className="profile-top">
            <div className="account-avatar big">
              <Avatar id={user.avatar} photo={user.photo} size="100%" />
            </div>
            <div className="profile-photo-actions">
              <strong>{user.username}</strong>
              <button type="button" className="gbtn green" disabled={busy} onClick={() => input.current.click()} data-testid="photo-pick">
                {user.photo ? 'Trocar foto' : 'Enviar foto'}
              </button>
              {user.photo && (
                <button type="button" className="gbtn" disabled={busy} onClick={() => run(removePhoto, 'Foto removida')} data-testid="photo-remove">
                  Remover foto
                </button>
              )}
              <input ref={input} type="file" accept={TYPES.join(',')} hidden onChange={pick} data-testid="photo-file" />
            </div>
          </div>
          <div className="field">
            <span>{user.photo ? 'Personagem (aparece se você remover a foto)' : 'Personagem'}</span>
            <AvatarGrid compact value={user.avatar} onChange={(i) => run(() => saveAvatar(i), 'Personagem trocado')} />
          </div>
          <button type="button" className="howto-link" onClick={() => setPasswordOpen((v) => !v)} data-testid="password-toggle">
            Trocar senha {passwordOpen ? '▲' : '▼'}
          </button>
          {passwordOpen && <PasswordForm run={run} busy={busy} />}
        </>
      )}
    </Modal>
  );
}
