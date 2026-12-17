import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/** Janela por cima da mesa: fundo escuro, entra com "pop" e fecha com Esc ou clicando fora. */
export default function Modal({ open, onClose, title, children, wide = false, testid }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className={`modal ${wide ? 'wide' : ''}`}
            initial={{ scale: 0.6, y: 40, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={title}
            data-testid={testid}
          >
            <div className="modal-head">
              <h2>{title}</h2>
              <button type="button" className="modal-x" onClick={onClose} aria-label="Fechar">
                ✕
              </button>
            </div>
            <div className="modal-body">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
