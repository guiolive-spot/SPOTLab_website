import React, { useEffect, useMemo, useState } from 'react';
import { useGame } from '../game/store';
import { adultsIn, classKeyOf } from '../game/lab';
import { TRAIT_VALUES, TraitKey, Phenotype } from '../genetics/model';
import { Fly, MiniFly } from './Fly';
import { TRAIT_NAME, VALUE_NAME, classLabel } from '../i18n/labels';
import type { FlyInd, SortRecord } from '../game/types';
import { Modal } from './ui';
import { soundManager } from '../utils/audio';

export function Sorting({ goNotebook, goLab }: { goNotebook: () => void; goLab: () => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const ses = s.session;
  const [result, setResult] = useState<SortRecord | null>(null);

  if (result) return <SortResult rec={result} onNotebook={() => { setResult(null); goNotebook(); }} onLab={() => { setResult(null); goLab(); }} />;
  if (!ses) return <ChooseVial goLab={goLab} />;
  return <Session onDone={setResult} />;
}

function ChooseVial({ goLab }: { goLab: () => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const ready = s.vials.filter((v) => !v.discarded && adultsIn(v, s.clock).some((f) => !f.isParent));
  return (
    <>
      <div className="page-h"><div><h1>{T('Lupa', 'Stereo microscope', 'Lupa')}</h1>
        <p>{T('Escolha um tubo com adultos para anestesiar com CO₂ e classificar as moscas uma a uma.', 'Pick a vial with adults to anesthetize with CO₂ and classify the flies one by one.', 'Elige un tubo con adultos para anestesiar con CO₂ y clasificar las moscas una a una.')}</p></div></div>
      {ready.length === 0 ? (
        <div className="card"><p>{T('Nenhum tubo tem adultos agora. Avance o relógio na bancada até a eclosão.', 'No vial has adults right now. Advance the clock at the bench until eclosion.', 'Ningún tubo tiene adultos ahora. Avanza el reloj en la mesada hasta la eclosión.')}</p>
          <button className="bt primary" onClick={goLab}>{T('Ir para a bancada', 'Go to the bench', 'Ir a la mesada')}</button></div>
      ) : (
        <div className="grid g4">
          {ready.map((v) => (
            <button key={v.id} className="card mission" onClick={() => a.startSort(v.id)}>
              <h3 className="mono">{v.label} <span className="chip dark">{v.gen}</span></h3>
              <p className="small muted">{adultsIn(v, s.clock).length} {T('adultos no tubo', 'adults in the vial', 'adultos en el tubo')}</p>
              <span className="bt sm dark">🔬 {T('Anestesiar e triar', 'Anesthetize & sort', 'Anestesiar y clasificar')}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Session({ onDone }: { onDone: (r: SortRecord) => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const ses = s.session!;
  const vial = s.vials.find((v) => v.id === ses.vialId)!;
  const flyMap = useMemo(() => new Map<string, FlyInd>(adultsIn(vial, s.clock).map((f) => [f.id, f])), [vial, s.clock]);
  const traits = ses.traits;
  const [selected, setSelected] = useState<string | null>(null);
  const [multi, setMulti] = useState<string[]>([]);
  const [band, setBand] = useState<null | { x0: number; y0: number; x1: number; y1: number }>(null);
  const padRef = React.useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'brush' | 'lens'>('lens');
  const [cls, setCls] = useState<Record<string, string>>(() => Object.fromEntries(traits.map((t) => [t, TRAIT_VALUES[t][0]])));
  const [keep, setKeep] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [openTray, setOpenTray] = useState<string | null>(null);
  const [escaped, setEscaped] = useState<string[]>([]);
  const [pos, setPos] = useState<Record<string, { x: number; y: number; rot: number }>>({});

  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(iv); }, []);
  const awake = ses.wakeAt !== null && now > ses.wakeAt;
  const left = ses.wakeAt === null ? null : Math.max(0, Math.round((ses.wakeAt - now) / 1000));

  // moscas acordadas andam e algumas escapam
  useEffect(() => {
    if (!awake) return;
    const unsorted = ses.flies.filter((f) => !f.cls && !escaped.includes(f.id) && !ses.dead.includes(f.id));
    if (!unsorted.length) return;
    setPos((p) => {
      const n = { ...p };
      for (const f of unsorted) {
        if (Math.random() < 0.35) {
          const cur = n[f.id] ?? f;
          const ang = Math.random() * Math.PI * 2;
          n[f.id] = { x: Math.min(.92, Math.max(.08, cur.x + Math.cos(ang) * .04)), y: Math.min(.92, Math.max(.08, cur.y + Math.sin(ang) * .04)), rot: Math.random() * 360 };
        }
      }
      return n;
    });
    if (Math.random() < 0.5) {
      const f = unsorted[Math.floor(Math.random() * unsorted.length)];
      setEscaped((e) => [...e, f.id]);
      soundManager.playFlyBuzz();
    }
  }, [now]);

  const activeKey = traits.map((t) => cls[t]).join('|');
  const padFlies = ses.flies.filter((f) => !f.cls && !escaped.includes(f.id));
  const trays = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const f of ses.flies) if (f.cls) m.set(f.cls, [...(m.get(f.cls) ?? []), f.id]);
    return [...m.entries()].sort((x, y) => y[1].length - x[1].length);
  }, [ses.flies]);
  const sortedN = ses.flies.filter((f) => f.cls).length;
  const sel = selected ? flyMap.get(selected) : undefined;
  const canBrush = !awake;

  const clickFly = (id: string, e?: React.MouseEvent) => {
    setSelected(id);
    if (mode === 'brush' && canBrush) { a.assign([id], activeKey); soundManager.playBrushSwish(); setMulti([]); return; }
    setMulti((m) => (e && (e.shiftKey || e.metaKey || e.ctrlKey)) ? (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]) : [id]);
  };
  const targets = multi.length ? multi : selected ? [selected] : [];
  const assignSel = () => {
    if (!targets.length || !canBrush) return;
    a.assign(targets, activeKey); soundManager.playBrushSwish(); setSelected(null); setMulti([]);
  };
  // arrastar para selecionar várias moscas
  const rel = (e: React.PointerEvent) => {
    const r = padRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.pfly')) return;
    const p = rel(e); setBand({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => { if (band) { const p = rel(e); setBand({ ...band, x1: p.x, y1: p.y }); } };
  const onUp = () => {
    if (!band) return;
    const [xa, xb] = [band.x0, band.x1].sort((m, n) => m - n), [ya, yb] = [band.y0, band.y1].sort((m, n) => m - n);
    setBand(null);
    if (xb - xa < 0.02 && yb - ya < 0.02) return;
    const ids = padFlies.filter((f) => { const q = pos[f.id] ?? f; return q.x >= xa && q.x <= xb && q.y >= ya && q.y <= yb; }).map((f) => f.id);
    if (!ids.length) return;
    if (mode === 'brush' && canBrush) { a.assign(ids, activeKey); soundManager.playBrushSwish(); setMulti([]); }
    else { setMulti(ids); setSelected(ids[0]); }
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { if (selected) { e.preventDefault(); assignSel(); } } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const setFromFly = (ph: Phenotype) => setCls(Object.fromEntries(traits.map((t) => [t, ph[t]])));

  return (
    <>
      <div className="page-h">
        <div>
          <h1>{T('Triagem', 'Sorting', 'Clasificación')} · <span className="mono">{vial.label} {vial.gen}</span></h1>
          <p>{T('Clique numa mosca para vê-la na lupa. Monte a classe à direita e use o pincel para levá-la à bandeja certa. A contagem do caderno será a SUA classificação.',
            'Click a fly to see it under the lens. Build the class on the right and use the brush to move it to the right tray. The notebook counts will be YOUR classification.',
            'Haz clic en una mosca para verla en la lupa. Arma la clase a la derecha y usa el pincel para llevarla a la bandeja correcta. El conteo del cuaderno será TU clasificación.')}</p>
        </div>
        <span className="spacer" />
        {left !== null && (
          <div className="row">
            <span className={`timer${left < 30 ? ' low' : ''}`}>{awake ? T('ACORDANDO!', 'WAKING UP!', '¡DESPERTANDO!') : `CO₂ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</span>
            <button className="bt sm" onClick={a.reanesthetize}>💨 {T('Reanestesiar', 'Re-anesthetize', 'Reanestesiar')}{ses.reanesth >= 2 ? ' ⚠' : ''}</button>
          </div>
        )}
      </div>
      {awake && <div className="alert bad" style={{ marginBottom: '1rem' }}>{T('As moscas estão acordando e fugindo! Reanestesie (exposição demais ao CO₂ mata algumas).', 'The flies are waking up and escaping! Re-anesthetize (too much CO₂ kills some).', '¡Las moscas despiertan y escapan! Reanestesia (demasiado CO₂ mata algunas).')}</div>}

      <div className="split">
        <section className="card">
          <div className="row" style={{ marginBottom: '.6rem' }}>
            <div className="seg">
              <button aria-pressed={mode === 'lens'} onClick={() => setMode('lens')}>🔍 {T('Lupa', 'Lens', 'Lupa')}</button>
              <button aria-pressed={mode === 'brush'} onClick={() => setMode('brush')}>🖌 {T('Pincel', 'Brush', 'Pincel')}</button>
            </div>
            <span className="small muted">{mode === 'brush'
              ? T('Cada clique leva a mosca para a classe ativa.', 'Each click sends the fly to the active class.', 'Cada clic lleva la mosca a la clase activa.')
              : T('Clique para inspecionar (Shift soma); arraste para selecionar várias; Enter leva à classe.', 'Click to inspect (Shift adds); drag to select many; Enter sends to the class.', 'Clic para inspeccionar (Shift suma); arrastra para seleccionar varias; Enter las lleva a la clase.')}</span>
            <span className="spacer" />
            <span className="mono small"><b>{sortedN}</b>/{ses.flies.length - escaped.length} {T('triadas', 'sorted', 'clasificadas')}{escaped.length ? ` · ${escaped.length} ${T('fugiram', 'escaped', 'escaparon')}` : ''}</span>
          </div>
          <div className="pad-wrap" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} style={{ touchAction: band ? 'none' : 'auto' }}>
            <div className="pad" ref={padRef} style={{ cursor: mode === 'brush' ? 'crosshair' : 'zoom-in' }}>
              {padFlies.map((pf) => {
                const f = flyMap.get(pf.id);
                if (!f) return null;
                const p = pos[pf.id] ?? pf;
                const dead = ses.dead.includes(pf.id);
                return (
                  <button key={pf.id} className={`pfly${selected === pf.id || multi.includes(pf.id) ? ' sel' : ''}${dead ? ' dead' : ''}`}
                    style={{ left: `calc(${p.x * 100}% - 17px)`, top: `calc(${p.y * 100}% - 23px)`, transform: `rotate(${p.rot}deg)` }}
                    onClick={(e) => clickFly(pf.id, e)} aria-label={T('mosca', 'fly', 'mosca')}>
                    <MiniFly ph={f.ph} size={34} awake={awake && !dead} />
                  </button>
                );
              })}
              {band && <div style={{ position: 'absolute', left: `${Math.min(band.x0, band.x1) * 100}%`, top: `${Math.min(band.y0, band.y1) * 100}%`, width: `${Math.abs(band.x1 - band.x0) * 100}%`, height: `${Math.abs(band.y1 - band.y0) * 100}%`, border: '2px dashed var(--red)', background: 'rgba(213,0,0,.06)', pointerEvents: 'none' }} />}
              {padFlies.length === 0 && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><b>{T('Placa vazia ✔', 'Pad empty ✔', 'Placa vacía ✔')}</b></div>}
            </div>
          </div>
        </section>

        <aside className="stack">
          <div className="card">
            <div className="lupa">
              {sel ? <Fly ph={sel.ph} size={210} title="" /> : <p className="small muted" style={{ padding: '2rem', textAlign: 'center' }}>{T('Clique numa mosca da placa', 'Click a fly on the pad', 'Haz clic en una mosca de la placa')}</p>}
            </div>
            {sel && s.level === 'basic' && (
              <div className="row" style={{ justifyContent: 'center', marginTop: '.5rem' }}>
                <button className="bt sm ghost" onClick={() => setFromFly(sel.ph)}>{T('Dica: preencher a classe com esta mosca', 'Hint: fill the class from this fly', 'Pista: llenar la clase con esta mosca')}</button>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-h"><span className="dot" /><h3>{T('Classe ativa', 'Active class', 'Clase activa')}</h3></div>
            <div className="traitpick">
              {traits.map((t) => (
                <div key={t}>
                  <div className="lab">{a.tl(TRAIT_NAME[t])}</div>
                  <div className="opts">
                    {TRAIT_VALUES[t].map((v) => (
                      <button key={v} aria-pressed={cls[t] === v} onClick={() => setCls({ ...cls, [t]: v })}>{VALUE_NAME[t][v][s.lang]}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="row" style={{ marginTop: '.75rem' }}>
              <button className="bt primary" disabled={!targets.length || !canBrush} onClick={assignSel}>🖌 {targets.length > 1 ? T(`Levar as ${targets.length} selecionadas`, `Move the ${targets.length} selected`, `Llevar las ${targets.length} seleccionadas`) : T('Levar a mosca selecionada', 'Move the selected fly', 'Llevar la mosca seleccionada')}</button>
            </div>
            {s.level === 'basic' && <p className="small muted" style={{ marginBottom: 0 }}>{T('No modo básico aparecem só os caracteres que variam neste cruzamento. Sexo: fêmeas são maiores, com abdome listrado até a ponta; machos têm a ponta do abdome escura e pentes sexuais nas patas da frente.', 'Basic mode shows only the traits that vary in this cross. Sex: females are larger with a striped abdomen to the tip; males have a dark abdomen tip and sex combs on the front legs.', 'El modo básico muestra solo los caracteres que varían en este cruzamiento. Sexo: las hembras son más grandes, con abdomen rayado hasta la punta; los machos tienen la punta del abdomen oscura y peines sexuales en las patas delanteras.')}</p>}
          </div>

          <div className="card">
            <div className="card-h"><span className="dot" /><h3>{T('Bandejas', 'Trays', 'Bandejas')}</h3></div>
            <div className="trays">
              {trays.length === 0 && <p className="small muted">{T('Ainda vazio.', 'Still empty.', 'Todavía vacío.')}</p>}
              {trays.map(([k, ids]) => (
                <div key={k}>
                  <button className={`tray${k === activeKey ? ' active' : ''}`} onClick={() => setOpenTray(openTray === k ? null : k)}>
                    <span className="small">{classLabel(k, traits, s.lang)}</span><span className="n">{ids.length}</span>
                  </button>
                  {openTray === k && (
                    <div className="row" style={{ padding: '.3rem' }}>
                      {ids.map((id) => {
                        const f = flyMap.get(id);
                        return f ? <button key={id} className="pfly" style={{ border: 0, background: 'none', cursor: 'pointer' }} title={T('Devolver à placa', 'Return to pad', 'Devolver a la placa')} onClick={() => a.assign([id], undefined)}><MiniFly ph={f.ph} size={26} /></button> : null;
                      })}
                      <span className="small muted">{T('clique para devolver', 'click to return', 'clic para devolver')}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <label className="row small" style={{ marginTop: '.75rem' }}>
              <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
              {T('Guardar as moscas triadas na reserva (para novos cruzamentos)', 'Keep sorted flies in holding (for new crosses)', 'Guardar las moscas clasificadas en reserva (para nuevos cruzamientos)')}
            </label>
            <div className="row" style={{ marginTop: '.75rem' }}>
              <button className="bt dark" disabled={!sortedN} onClick={() => { const r = a.finishSort(keep); if (r) onDone(r); }}>✔ {T('Concluir triagem', 'Finish sorting', 'Terminar clasificación')}</button>
              <button className="bt ghost" onClick={a.cancelSort}>{T('Cancelar', 'Cancel', 'Cancelar')}</button>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}

function SortResult({ rec, onNotebook, onLab }: { rec: SortRecord; onNotebook: () => void; onLab: () => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const pct = rec.total ? Math.round((rec.correct / rec.total) * 100) : 0;
  return (
    <Modal onClose={onLab} narrow label={T('Resultado da triagem', 'Sorting result', 'Resultado de la clasificación')}>
      <div className="modal-h"><span className="dot" /><h2>{T('Triagem concluída', 'Sorting done', 'Clasificación terminada')}</h2></div>
      <div className="row" style={{ gap: '1.5rem' }}>
        <div><div className={`outl${pct >= 95 ? ' red' : ''}`} style={{ fontSize: '3.5rem', lineHeight: 1 }}>{pct}%</div><div className="small muted">{T('de acerto', 'correct', 'de acierto')}</div></div>
        <div className="stack small">
          <div><b>{rec.correct}</b> / {rec.total} {T('moscas classificadas corretamente', 'flies classified correctly', 'moscas clasificadas correctamente')}</div>
          {pct < 95 && <div className="alert">{T('Erros de classificação entram nos seus dados e podem distorcer o χ². Revise os critérios no Guia.', 'Classification errors go into your data and can distort χ². Review the criteria in the Guide.', 'Los errores de clasificación entran en tus datos y pueden distorsionar el χ². Revisa los criterios en la Guía.')}</div>}
          {rec.parentsIncluded > 0 && <div className="alert bad">{T(`${rec.parentsIncluded} mosca(s) parental(is) entraram na contagem — os pais não foram retirados a tempo.`, `${rec.parentsIncluded} parental fly(ies) were counted — the parents were not removed in time.`, `${rec.parentsIncluded} mosca(s) parental(es) entraron en el conteo — no se retiraron los padres a tiempo.`)}</div>}
        </div>
      </div>
      <div className="row" style={{ marginTop: '1rem' }}>
        <button className="bt primary" onClick={onNotebook}>{T('Analisar no caderno', 'Analyze in the notebook', 'Analizar en el cuaderno')} →</button>
        <button className="bt" onClick={onLab}>{T('Voltar à bancada', 'Back to the bench', 'Volver a la mesada')}</button>
      </div>
    </Modal>
  );
}

export { classKeyOf };
export type { TraitKey };
