import React from 'react';
import type { Lang } from '../game/types';

export function Flag({ c }: { c: Lang }) {
  if (c === 'pt') return (
    <svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#009c3b" /><path d="M15 2.6 27.4 10 15 17.4 2.6 10z" fill="#ffdf00" /><circle cx="15" cy="10" r="4.6" fill="#002776" /><path d="M10.6 9.1c2.9-.5 6.1.2 8.7 1.9" stroke="#fff" strokeWidth=".9" fill="none" /></svg>
  );
  if (c === 'en') return (
    <svg viewBox="0 0 60 40" aria-hidden="true"><clipPath id="ukc"><rect width="60" height="40" /></clipPath><g clipPath="url(#ukc)"><rect width="60" height="40" fill="#012169" /><path d="M0 0l60 40M60 0 0 40" stroke="#fff" strokeWidth="8" /><path d="M0 0l60 40M60 0 0 40" stroke="#C8102E" strokeWidth="3" /><path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="12" /><path d="M30 0v40M0 20h60" stroke="#C8102E" strokeWidth="7" /></g></svg>
  );
  return <svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#AA151B" /><rect y="5" width="30" height="10" fill="#F1BF00" /></svg>;
}

export function Stars({ n, max = 3 }: { n: number; max?: number }) {
  return (
    <span className="stars" aria-label={`${n}/${max}`}>
      {Array.from({ length: max }, (_, i) => <span key={i} className={i < n ? '' : 'off'}>★</span>)}
    </span>
  );
}

export function Modal({ children, onClose, narrow, label }: { children: React.ReactNode; onClose: () => void; narrow?: boolean; label: string }) {
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal${narrow ? ' narrow' : ''}`} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>
  );
}

export function fmtClock(h: number, lang: Lang) {
  const day = Math.floor(h / 24) + 1;
  const hr = Math.floor(h % 24);
  const d = { pt: 'Dia', en: 'Day', es: 'Día' }[lang];
  return `${d} ${day} · ${String(hr).padStart(2, '0')}h`;
}

export function fmtDur(h: number, lang: Lang) {
  if (h < 24) return `${Math.round(h)} h`;
  const d = h / 24;
  return `${d.toFixed(d < 10 ? 1 : 0)} ${{ pt: 'dias', en: 'days', es: 'días' }[lang]}`;
}

export function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  React.useEffect(() => { const t = setTimeout(onDone, 2600); return () => clearTimeout(t); }, [text, onDone]);
  return <div className="toast" role="status">{text}</div>;
}

/** Botão que pede um segundo clique para confirmar (sem window.confirm). */
export function ConfirmButton({ label, confirm, onConfirm, className = 'bt sm ghost' }: { label: string; confirm: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = React.useState(false);
  React.useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3500); return () => clearTimeout(t); }, [armed]);
  return armed
    ? <button className="bt sm primary" onClick={() => { setArmed(false); onConfirm(); }}>{confirm}</button>
    : <button className={className} onClick={() => setArmed(true)}>{label}</button>;
}
