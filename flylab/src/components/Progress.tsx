import React, { useRef, useState } from 'react';
import { useGame, parseSave, storageOk } from '../game/store';
import { MISSIONS } from '../game/missions';
import { ConfirmButton } from './ui';

/** Painel de progresso: salvo neste navegador, exportar/importar e recomeçar. */
export function ProgressPanel() {
  const { s, a } = useGame();
  const T = a.T;
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<null | { ok: boolean; text: string }>(null);
  const done = MISSIONS.filter((m) => s.missions[m.id]?.done).length;
  const stars = MISSIONS.reduce((x, m) => x + (s.missions[m.id]?.stars ?? 0), 0);
  const sorted = s.sorts.reduce((x, r) => x + r.total, 0);

  const exportSave = () => {
    const blob = new Blob([JSON.stringify({ ...s, running: false, session: undefined }, null, 0)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const el = document.createElement('a');
    el.href = url;
    el.download = `flylab-progresso-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(el); el.click(); el.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const importSave = async (f: File) => {
    const st = parseSave(await f.text());
    if (!st) { setMsg({ ok: false, text: T('Arquivo inválido.', 'Invalid file.', 'Archivo no válido.') }); return; }
    a.importSave(st);
    setMsg({ ok: true, text: T('Progresso importado.', 'Progress imported.', 'Progreso importado.') });
  };

  return (
    <section className="card" style={{ marginBottom: '1.5rem' }}>
      <div className="row" style={{ gap: '1.25rem', alignItems: 'center' }}>
        <div className="card-h" style={{ margin: 0 }}><span className="dot" /><h3>{T('Seu progresso', 'Your progress', 'Tu progreso')}</h3></div>
        <span className="chip">{done}/{MISSIONS.length} {T('missões', 'missions', 'misiones')}</span>
        <span className="chip red">★ {stars}</span>
        <span className="chip">{s.vials.length} {T('tubos', 'vials', 'tubos')}</span>
        <span className="chip">{sorted} {T('moscas triadas', 'flies sorted', 'moscas clasificadas')}</span>
        <span className="spacer" />
        <button className="bt sm" onClick={exportSave}>⬇ {T('Exportar', 'Export', 'Exportar')}</button>
        <button className="bt sm" onClick={() => file.current?.click()}>⬆ {T('Importar', 'Import', 'Importar')}</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importSave(f); e.target.value = ''; }} />
        <ConfirmButton className="bt sm" label={`↺ ${T('Recomeçar do zero', 'Start over', 'Empezar de cero')}`}
          confirm={T('Apagar todo o progresso? Clique para confirmar', 'Erase all progress? Click to confirm', '¿Borrar todo el progreso? Clic para confirmar')} onConfirm={() => { a.reset(); setMsg(null); }} />
      </div>
      <p className="small muted" style={{ margin: '.6rem 0 0' }}>
        {storageOk
          ? T('O progresso fica salvo automaticamente neste computador e navegador (missões, estrelas, tubos e caderno). Para continuar em outro computador, exporte e importe o arquivo. "Recomeçar do zero" apaga tudo deste navegador.',
            'Progress is saved automatically on this computer and browser (missions, stars, vials and notebook). To continue on another computer, export and import the file. "Start over" erases everything in this browser.',
            'El progreso se guarda automáticamente en esta computadora y navegador (misiones, estrellas, tubos y cuaderno). Para continuar en otra computadora, exporta e importa el archivo. "Empezar de cero" borra todo en este navegador.')
          : T('Este navegador não permite salvar (modo anônimo?). O progresso será perdido ao fechar a página — use Exportar.', 'This browser does not allow saving (private mode?). Progress will be lost when the page closes — use Export.', 'Este navegador no permite guardar (¿modo incógnito?). El progreso se perderá al cerrar la página: usa Exportar.')}
      </p>
      {msg && <div className={`alert ${msg.ok ? 'ok' : 'bad'}`} style={{ marginTop: '.5rem' }}>{msg.text}</div>}
    </section>
  );
}
