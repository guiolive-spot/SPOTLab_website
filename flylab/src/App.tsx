import React, { useState } from 'react';
import { GameProvider, useGame } from './game/store';
import { MISSION, missionStatus } from './game/missions';
import { Lab, ClockControls } from './components/Lab';
import { Sorting } from './components/Sorting';
import { Notebook } from './components/Notebook';
import { Missions, MissionModal } from './components/Missions';
import { Guide } from './components/Guide';
import { ConfirmButton, Flag, Modal, Stars } from './components/ui';
import { Fly } from './components/Fly';
import { soundManager } from './utils/audio';
import type { Lang } from './game/types';

type Tab = 'missions' | 'lab' | 'sort' | 'notebook' | 'guide';

/** Quando o jogo roda dentro do site do SPOT (em /flylab/), mostra o caminho de volta. */
const inSite = typeof window !== 'undefined' && /\/flylab\/?/.test(window.location.pathname);
const siteHome = (l: Lang) => ({ pt: '../index.html', en: '../en/index.html', es: '../es/index.html' }[l]);

function Shell() {
  const { s, a } = useGame();
  const T = a.T;
  const [tab, setTab] = useState<Tab>(s.seenIntro ? 'lab' : 'missions');
  const [missionOpen, setMissionOpen] = useState(false);
  const go = (t: Tab) => { soundManager.playClick(); setTab(t); window.scrollTo({ top: 0 }); };
  const m = s.activeMission ? MISSION[s.activeMission] : undefined;
  const ms = m ? missionStatus(s, m.id) : undefined;
  const doneN = ms ? ms.goals.filter((g) => g.done).length : 0;

  const tabs: [Tab, string, string][] = [
    ['missions', '★', T('Missões', 'Missions', 'Misiones')],
    ['lab', '🧪', T('Bancada', 'Bench', 'Mesada')],
    ['sort', '🔬', T('Lupa', 'Microscope', 'Lupa')],
    ['notebook', '📓', T('Caderno', 'Notebook', 'Cuaderno')],
    ['guide', '📖', T('Guia', 'Guide', 'Guía')],
  ];

  return (
    <>
      <header className="top">
        <div className="top-in">
          <button className="brand" onClick={() => go('missions')} aria-label="FlyLab SPOT">
            <img src="./img/spot-fly.png" alt="" />
            <div><b><span className="outl">Fly</span><span className="outl">L</span><span className="outl red">a</span><span className="outl">b</span></b><small>SPOT · IB · UNICAMP</small></div>
          </button>
          <nav className="tabs" aria-label="menu">
            {tabs.map(([k, ic, l]) => (
              <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>
                <span aria-hidden="true">{ic}</span>{l}{k === 'sort' && s.session && <span className="badge">●</span>}
              </button>
            ))}
          </nav>
          <span className="spacer" />
          <div className="seg" role="group" aria-label={T('Nível', 'Level', 'Nivel')}>
            <button aria-pressed={s.level === 'basic'} onClick={() => a.set({ level: 'basic' })}>{T('Básico', 'Basic', 'Básico')}</button>
            <button aria-pressed={s.level === 'advanced'} onClick={() => a.set({ level: 'advanced' })}>{T('Avançado', 'Advanced', 'Avanzado')}</button>
          </div>
          <div className="flags" role="group" aria-label="language">
            {(['pt', 'en', 'es'] as Lang[]).map((l) => (
              <button key={l} aria-pressed={s.lang === l} onClick={() => a.set({ lang: l })} title={{ pt: 'Português', en: 'English', es: 'Español' }[l]}><Flag c={l} />{l.toUpperCase()}</button>
            ))}
          </div>
          <button className="bt sm ghost" onClick={() => a.set({ sound: !s.sound })} aria-label="sound">{s.sound ? '🔊' : '🔇'}</button>
          {inSite && <a className="bt sm" href={siteHome(s.lang)}>← {T('Site do SPOT', 'SPOT website', 'Sitio de SPOT')}</a>}
        </div>
        <div className="strip"><div className="strip-in"><ClockControls /></div></div>
      </header>
      {m && ms && (
        <div className="missionbar">
          <div className="missionbar-in">
            <span className="chip red">M{m.icon}</span>
            <b>{a.tl(m.title)}</b>
            <div className="progress" aria-label={`${doneN}/${ms.goals.length}`}><i style={{ width: `${(doneN / ms.goals.length) * 100}%` }} /></div>
            <span className="small">{ms.done ? <><Stars n={s.missions[m.id]?.stars ?? 1} /> {T('concluída!', 'complete!', '¡completada!')}</> : <>→ {ms.next ? a.tl(ms.next.text) : ''}</>}</span>
            <span className="spacer" />
            <button className="bt sm" onClick={() => setMissionOpen(true)}>{T('Objetivos', 'Goals', 'Objetivos')}</button>
          </div>
        </div>
      )}
      <main>
        {tab === 'missions' && <Missions goLab={() => go('lab')} />}
        {tab === 'lab' && <Lab goSort={() => go('sort')} />}
        {tab === 'sort' && <Sorting goNotebook={() => go('notebook')} goLab={() => go('lab')} />}
        {tab === 'notebook' && <Notebook goLab={() => go('lab')} />}
        {tab === 'guide' && <Guide />}
      </main>
      <footer style={{ borderTop: '2px solid var(--ink)', background: '#fff' }}>
        <div className="row" style={{ maxWidth: 1320, margin: '0 auto', padding: '1rem', fontSize: '.85rem' }}>
          <img src="./img/spot-labtag.png" alt="SPOT" style={{ height: 34 }} />
          <span className="muted">FlyLab · {T('Simulador de genética de Drosophila', 'Drosophila genetics simulator', 'Simulador de genética de Drosophila')} · Prof. Guilherme Oliveira Barbosa · IB/UNICAMP</span>
          <span className="spacer" />
          {inSite && <a href={siteHome(s.lang)}>{T('Site do SPOT', 'SPOT website', 'Sitio de SPOT')}</a>}
          <ConfirmButton label={T('Recomeçar do zero', 'Reset progress', 'Reiniciar progreso')} confirm={T('Apagar todo o progresso?', 'Erase all progress?', '¿Borrar todo el progreso?')} onConfirm={a.reset} />
        </div>
      </footer>
      {missionOpen && m && <MissionModal id={m.id} onClose={() => setMissionOpen(false)} goLab={() => go('lab')} />}
      {!s.seenIntro && <Intro onStart={(t) => { a.set({ seenIntro: true }); go(t); }} />}
    </>
  );
}

function Intro({ onStart }: { onStart: (t: Tab) => void }) {
  const { s, a } = useGame();
  const T = a.T;
  return (
    <Modal onClose={() => onStart('missions')} narrow label="FlyLab">
      <div className="row" style={{ gap: '1rem', marginBottom: '1rem' }}>
        <Fly ph={{ sex: 'female', eye: 'red', wing: 'wild', body: 'wild', bristle: 'wild' }} size={90} />
        <div>
          <h2 style={{ fontSize: '2rem' }}><span className="outl">Fly</span><span className="outl">L</span><span className="outl red">a</span><span className="outl">b</span></h2>
          <p className="muted" style={{ margin: 0 }}>{T('O laboratório de genética de Drosophila do SPOT', 'SPOT\'s Drosophila genetics lab', 'El laboratorio de genética de Drosophila de SPOT')}</p>
        </div>
      </div>
      <div className="flags" style={{ marginBottom: '1rem' }}>
        {(['pt', 'en', 'es'] as Lang[]).map((l) => <button key={l} aria-pressed={s.lang === l} onClick={() => a.set({ lang: l })}><Flag c={l} />{l.toUpperCase()}</button>)}
      </div>
      <ol className="small" style={{ paddingLeft: '1.2rem' }}>
        <li>{T('Escolha uma missão e monte cruzamentos com os estoques.', 'Pick a mission and set up crosses with the stocks.', 'Elige una misión y monta cruzamientos con los stocks.')}</li>
        <li>{T('Acompanhe o ciclo de vida e retire os pais a tempo.', 'Follow the life cycle and remove the parents in time.', 'Sigue el ciclo de vida y retira los padres a tiempo.')}</li>
        <li>{T('Anestesie e classifique cada mosca na lupa — você faz a contagem.', 'Anesthetize and classify each fly under the microscope — you do the counting.', 'Anestesia y clasifica cada mosca en la lupa — tú haces el conteo.')}</li>
        <li>{T('Teste suas hipóteses com χ², mapeie genes e resolva moscas misteriosas.', 'Test your hypotheses with χ², map genes and solve mystery flies.', 'Pon a prueba tus hipótesis con χ², mapea genes y resuelve moscas misteriosas.')}</li>
      </ol>
      <h3 style={{ margin: '1rem 0 .5rem' }}>{T('Nível', 'Level', 'Nivel')}</h3>
      <div className="grid g2" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <button className="card mission" aria-pressed={s.level === 'basic'} style={s.level === 'basic' ? { boxShadow: '0 0 0 4px var(--red)' } : undefined} onClick={() => a.set({ level: 'basic' })}>
          <h3>{T('Básico', 'Basic', 'Básico')}</h3><p className="small muted" style={{ margin: 0 }}>{T('Só os caracteres em jogo, sem cronômetro na lupa, virgens garantidas.', 'Only the traits in play, no timer at the microscope, guaranteed virgins.', 'Solo los caracteres en juego, sin cronómetro en la lupa, vírgenes garantizadas.')}</p>
        </button>
        <button className="card mission" aria-pressed={s.level === 'advanced'} style={s.level === 'advanced' ? { boxShadow: '0 0 0 4px var(--red)' } : undefined} onClick={() => a.set({ level: 'advanced' })}>
          <h3>{T('Avançado', 'Advanced', 'Avanzado')}</h3><p className="small muted" style={{ margin: 0 }}>{T('Todos os caracteres, CO₂ com tempo, janela de virgens de 8 h, recombinação.', 'All traits, timed CO₂, 8-h virgin window, recombination.', 'Todos los caracteres, CO₂ con tiempo, ventana de vírgenes de 8 h, recombinación.')}</p>
        </button>
      </div>
      <div className="row" style={{ marginTop: '1rem' }}>
        <button className="bt primary" onClick={() => onStart('missions')}>{T('Começar', 'Start', 'Empezar')} →</button>
      </div>
    </Modal>
  );
}

export default function App() {
  return <GameProvider><Shell /></GameProvider>;
}
