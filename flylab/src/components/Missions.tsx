import React, { useState } from 'react';
import { useGame } from '../game/store';
import { MISSIONS, MISSION, missionStars, missionStatus } from '../game/missions';
import { Modal, Stars } from './ui';
import { Fly } from './Fly';
import type { Level } from '../game/types';
import { ProgressPanel } from './Progress';

export function Missions({ goLab }: { goLab: () => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const [open, setOpen] = useState<string | null>(null);
  const total = MISSIONS.reduce((x, m) => x + (s.missions[m.id]?.stars ?? 0), 0);

  const section = (lv: Level, title: string, sub: string) => (
    <section style={{ marginBottom: '2rem' }}>
      <div className="row" style={{ marginBottom: '.75rem' }}>
        <h2 style={{ fontSize: '1.5rem' }}>{title}</h2><span className="muted small">{sub}</span>
      </div>
      <div className="grid g3">
        {MISSIONS.filter((m) => m.level === lv).map((m) => {
          const p = s.missions[m.id];
          const st = missionStatus(s, m.id);
          const doneN = st.goals.filter((g) => g.done).length;
          return (
            <button key={m.id} className={`card mission${s.activeMission === m.id ? ' active' : ''}`} onClick={() => setOpen(m.id)}>
              <div className="row">
                <span className={`num outl${m.icon === '?' ? ' red' : ''}`}>{m.icon}</span>
                <span className="spacer" />
                {p?.done ? <Stars n={p.stars} /> : p?.started ? <span className="chip warn">{doneN}/{st.goals.length}</span> : <span className="chip">{T('nova', 'new', 'nueva')}</span>}
              </div>
              <h3>{a.tl(m.title)}</h3>
              <p className="small muted" style={{ margin: 0 }}>{a.tl(m.concept)}</p>
              {s.activeMission === m.id && <span className="chip red">{T('missão ativa', 'active mission', 'misión activa')}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );

  return (
    <>
      <div className="page-h">
        <div>
          <h1>{T('Missões', 'Missions', 'Misiones')}</h1>
          <p>{T('Cada missão é um experimento clássico de genética de Drosophila. Complete os objetivos e ganhe até 3 estrelas: conclusão, triagem precisa (≥ 95%) e bom protocolo (pais retirados a tempo e fêmeas virgens).',
            'Each mission is a classic Drosophila genetics experiment. Complete the goals and earn up to 3 stars: completion, accurate sorting (≥ 95%) and good protocol (parents removed in time and virgin females).',
            'Cada misión es un experimento clásico de genética de Drosophila. Completa los objetivos y gana hasta 3 estrellas: conclusión, clasificación precisa (≥ 95%) y buen protocolo (padres retirados a tiempo y hembras vírgenes).')}</p>
        </div>
        <span className="spacer" />
        <div className="card flat row"><span className="outl red" style={{ fontSize: '2rem' }}>★ {total}</span><span className="small muted">/ {MISSIONS.length * 3}</span></div>
      </div>
      <ProgressPanel />
      {section('basic', T('Básico', 'Basic', 'Básico'), T('ensino médio, museu e início da graduação', 'high school, museums and intro courses', 'secundaria, museo e inicio de la carrera'))}
      {section('advanced', T('Avançado', 'Advanced', 'Avanzado'), T('graduação: epistasia, ligação, recombinação e mapas', 'undergraduate: epistasis, linkage, recombination and maps', 'grado: epistasia, ligamiento, recombinación y mapas'))}
      <section className="card row" style={{ gap: '1rem' }}>
        <Fly ph={{ sex: 'male', eye: 'red', wing: 'wild', body: 'wild', bristle: 'wild' }} size={70} />
        <div style={{ flex: 1 }}>
          <h3>{T('Laboratório livre', 'Free lab', 'Laboratorio libre')}</h3>
          <p className="small muted" style={{ margin: 0 }}>{T('Sem objetivos: cruze qualquer estoque, invente experimentos e teste suas próprias hipóteses.', 'No goals: cross any stock, design experiments and test your own hypotheses.', 'Sin objetivos: cruza cualquier stock, diseña experimentos y prueba tus propias hipótesis.')}</p>
        </div>
        <button className="bt dark" onClick={() => { a.startMission(undefined); goLab(); }}>{T('Abrir bancada', 'Open bench', 'Abrir mesada')}</button>
      </section>
      {open && <MissionModal id={open} onClose={() => setOpen(null)} goLab={goLab} />}
    </>
  );
}

export function MissionModal({ id, onClose, goLab }: { id: string; onClose: () => void; goLab: () => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const m = MISSION[id];
  const st = missionStatus(s, id);
  const prog = s.missions[id];
  const stars = missionStars(s, id);
  const active = s.activeMission === id;
  const [pick, setPick] = useState<number | null>(null);
  const quizIdx = m.goals.findIndex((g) => g.text.pt.startsWith('Responda'));
  const readyForQuiz = m.quiz && st.goals.every((g, i) => i === quizIdx || g.done);

  return (
    <Modal onClose={onClose} narrow label={a.tl(m.title)}>
      <div className="modal-h">
        <span className={`outl${m.icon === '?' ? ' red' : ''}`} style={{ fontSize: '2.6rem', lineHeight: 1 }}>{m.icon}</span>
        <div><h2>{a.tl(m.title)}</h2><span className="chip">{m.level === 'basic' ? T('Básico', 'Basic', 'Básico') : T('Avançado', 'Advanced', 'Avanzado')}</span> <span className="chip dark">{a.tl(m.concept)}</span></div>
        <span className="spacer" /><button className="bt sm ghost" onClick={onClose}>✕</button>
      </div>
      <p>{a.tl(m.brief)}</p>
      <h3 style={{ margin: '1rem 0 .4rem' }}>{T('Objetivos', 'Goals', 'Objetivos')}</h3>
      <ul className="goals">
        {st.goals.map((g, i) => (
          <li key={i} className={g.done ? 'done' : active && st.next === g ? 'next' : ''}>
            <span className="ck">{g.done ? '✓' : i + 1}</span><span>{a.tl(g.text)}</span>
          </li>
        ))}
      </ul>
      {active && m.quiz && (
        <div className="card flat" style={{ marginTop: '1rem' }}>
          <b>{a.tl(m.quiz.q)}</b>
          {!readyForQuiz && !prog?.quizCorrect && <p className="small muted">{T('Disponível depois dos outros objetivos.', 'Available after the other goals.', 'Disponible tras los demás objetivos.')}</p>}
          {(readyForQuiz || prog?.quizCorrect) && (
            <div className="stack" style={{ marginTop: '.5rem' }}>
              {m.quiz.options.map((o, i) => (
                <button key={i} className="bt" style={{ whiteSpace: 'normal', textAlign: 'left', justifyContent: 'flex-start', borderColor: pick === i ? (i === m.quiz!.correct ? 'var(--ok)' : 'var(--bad)') : undefined }}
                  onClick={() => { setPick(i); a.answerQuiz(id, i === m.quiz!.correct); }}>{a.tl(o)}</button>
              ))}
              {(pick !== null || prog?.quizCorrect) && (
                <div className={`alert ${pick === null || pick === m.quiz.correct ? 'ok' : 'bad'}`}>
                  {pick !== null && pick !== m.quiz.correct ? T('Ainda não. Pense nos seus dados e tente de novo.', 'Not yet. Think about your data and try again.', 'Todavía no. Piensa en tus datos e inténtalo de nuevo.') : a.tl(m.quiz.explain)}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {prog?.done && (
        <div className="alert ok" style={{ marginTop: '1rem' }}>
          <Stars n={prog.stars} /> {T('Missão concluída!', 'Mission complete!', '¡Misión completada!')} {T('Precisão', 'Accuracy', 'Precisión')}: {Math.round(stars.accuracy * 100)}% · {T('Protocolo', 'Protocol', 'Protocolo')}: {stars.protocol ? '✓' : '✗'}
        </div>
      )}
      <div className="row" style={{ marginTop: '1rem' }}>
        {!active
          ? <button className="bt primary" onClick={() => { a.startMission(id); onClose(); goLab(); }}>{prog?.started ? T('Continuar missão', 'Resume mission', 'Continuar misión') : T('Iniciar missão', 'Start mission', 'Iniciar misión')} →</button>
          : <button className="bt primary" onClick={() => { onClose(); goLab(); }}>{T('Ir para a bancada', 'Go to the bench', 'Ir a la mesada')} →</button>}
        {active && <button className="bt ghost" onClick={() => a.startMission(undefined)}>{T('Pausar missão', 'Pause mission', 'Pausar misión')}</button>}
      </div>
    </Modal>
  );
}
