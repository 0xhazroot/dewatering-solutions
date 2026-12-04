import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function FormDialog({ title, onClose, children, busy = false }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className="card form-dialog" aria-label={title} onCancel={event => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      <header className="section-toolbar">
        <h2>{title}</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy} aria-label="Cerrar"><X size={20} /></button>
      </header>
      {children}
    </dialog>
  );
}
