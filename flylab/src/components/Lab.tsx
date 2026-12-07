import React, { useMemo, useState } from 'react';
import { useGame } from '../game/store';
import type { Group, Source, Vial } from '../game/types';
import {
  MAX_VIALS, adultsIn, ageDays, classKeyOf, eclosionStart, groupClasses, moldAt, pupaeLeft, sourceLabel, stageOf, virginWindowH,
} from '../game/lab';
import { STOCKS, stockPheno } from '../genetics/strains';
import { phenotypeOf } from '../genetics/model';
import { Fly } from './Fly';
import { VialArt } from './VialArt';
import { ConfirmButton, Modal, fmtClock, fmtDur } from './ui';
import { phenoLabel, STAGE_NAME, GENE_NAME } from '../i18n/labels';
import { MISSION } from '../game/missions';

const STAGES = ['eggs', 'larvae', 'wandering', 'pupae', 'eclosion'] as const;

export function ClockControls() {
  const { s, a } = useGame();
  const T = a.T;
  const next = useMemo(() => {
    const evs: number[] = [];
    for (const v of s.vials) {
      if (v.discarded) continue;
      const e = eclosionStart(v);
      if (e > s.clock) evs.push(e);
      const pupaeStart = v.createdAt + 6.5 * 24 * (v.temp === 25 ? 1 : 1.9);
      if (pupaeStart > s.clock && v.parentsRemovedAt === undefined) evs.push(pupaeStart);
    }
    return evs.length ? Math.min(...evs) : null;
  }, [s.vials, s.clock]);
  const speeds: [number, string][] = [[1, T('1 h/s', '1 h/s', '1 h/s')], [6, T('6 h/s', '6 h/s', '6 h/s')], [24, T('1 dia/s', '1 day/s', '1 día/s')]];
  return (
    <div className="row">
      <span className="clock" aria-live="polite">{fmtClock(s.clock, s.lang)}</span>
      <button className="bt sm dark" onClick={() => a.set({ running: !s.running })}>
        {s.running ? T('❚❚ Pausar', '❚❚ Pause', '❚❚ Pausar') : T('▶ Rodar', '▶ Run', '▶ Correr')}
      </button>
      <div className="seg" role="group" aria-label={T('Velocidade', 'Speed', 'Velocidad')}>
        {speeds.map(([v, l]) => (
          <button key={v} aria-pressed={s.speed === v} onClick={() => a.set({ speed: v, running: true })}>{l}</button>
        ))}
      </div>
      <button className="bt sm" disabled={next === null} onClick={() => next !== null && a.skipTo(next + 0.5)}
        title={T('Avança até a próxima fase importante de um tubo', 'Jump to the next important stage in any vial', 'Avanza hasta la próxima fase importante de un tubo')}>
        ⏭ {T('Próximo evento', 'Next event', 'Próximo evento')}
      </button>
      <button className="bt sm" onClick={() => a.skipTo(s.clock + 8)}>+8 h</button>
    </div>
  );
}

function StageBar({ v, now }: { v: Vial; now: number }) {
  const st = stageOf(v, now);
  const idx = st === 'mold' ? 5 : STAGES.indexOf(st as never);
  return (
    <div className="timeline" aria-hidden="true">
      {STAGES.map((x, i) => <i key={x} className={i < idx ? 'on' : i === idx ? 'now' : ''} />)}
    </div>
  );
}

function VialCard({ v, onSort }: { v: Vial; onSort: (id: string) => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const now = s.clock;
  const st = stageOf(v, now);
  const adults = adultsIn(v, now);
  const kids = adults.filter((f) => !f.isParent);
  const parentsIn = v.parentsRemovedAt === undefined;
  const d = ageDays(v, now);
  const ecl = eclosionStart(v);
  const lateParents = parentsIn && now >= ecl;
  const warnParents = parentsIn && !lateParents && d >= 6.5;
  const win = virginWindowH(v.temp, s.level);
  const sinceClear = v.clearedAt !== undefined ? now - v.clearedAt : Infinity;
  const moldSoon = st !== 'mold' && moldAt(v) - now < 4 * 24;

  return (
    <article className="card vialcard">
      <div className="row">
        <h3 className="mono">{v.label}</h3>
        <span className="chip dark">{v.gen === 'F1' ? `P → F1` : `→ ${v.gen}`}</span>
        <span className="chip">{v.temp}°C</span>
        {v.missionId && <span className="chip red" title={a.tl(MISSION[v.missionId].title)}>M{MISSION[v.missionId].icon}</span>}
      </div>
      <div className="small mono">♀ {sourceLabel(v.momSrc, s.lang, s)}{!v.momVirgin && <span className="chip bad" style={{ marginLeft: 4 }}>{T('não virgem', 'not virgin', 'no virgen')}</span>}<br />♂ {sourceLabel(v.dadSrc, s.lang, s)}</div>
      <div className="vial-art"><VialArt v={v} now={now} w={92} /></div>
      <StageBar v={v} now={now} />
      <div className="row small">
        <b>{a.tl(STAGE_NAME[st])}</b>
        <span className="muted">· {T('dia', 'day', 'día')} {Math.max(0, d).toFixed(1)}</span>
        <span className="spacer" />
        {st === 'eclosion' && <span>{kids.length} {T('adultos', 'adults', 'adultos')} · {pupaeLeft(v, now)} {T('pupas', 'pupae', 'pupas')}</span>}
        {st !== 'eclosion' && st !== 'mold' && <span className="muted">{T('eclosão em', 'eclosion in', 'eclosión en')} {fmtDur(ecl - now, s.lang)}</span>}
      </div>
      {warnParents && <div className="alert">⚠ {T('Larvas já viraram pupas: retire os pais antes da eclosão!', 'Larvae are pupating: remove the parents before eclosion!', 'Las larvas ya son pupas: ¡retira los padres antes de la eclosión!')}</div>}
      {lateParents && <div className="alert bad">✖ {T('Os pais ainda estão no tubo e vão se misturar à prole.', 'The parents are still in the vial and will mix with the progeny.', 'Los padres siguen en el tubo y se mezclarán con la progenie.')}</div>}
      {st === 'eclosion' && s.level === 'advanced' && (
        <div className={`alert ${sinceClear <= win ? 'ok' : 'info'}`}>
          {sinceClear <= win
            ? `♀ ${T('Fêmeas virgens: colete em até', 'Virgin females: collect within', 'Hembras vírgenes: recoge en hasta')} ${fmtDur(win - sinceClear, s.lang)}`
            : T('Para virgens: esvazie os adultos e colete até 8 h depois (16 h a 18 °C).', 'For virgins: clear the adults and collect within 8 h (16 h at 18 °C).', 'Para vírgenes: vacía los adultos y recoge en hasta 8 h (16 h a 18 °C).')}
        </div>
      )}
      {moldSoon && <div className="alert">🍄 {T('Tubo velho: vai mofar em breve.', 'Old vial: it will go moldy soon.', 'Tubo viejo: pronto se enmohecerá.')}</div>}
      {st === 'mold' && <div className="alert bad">{T('Mofou. Descarte o tubo.', 'Moldy. Discard the vial.', 'Enmohecido. Descarta el tubo.')}</div>}
      <div className="row">
        {parentsIn && st !== 'mold' && <button className="bt sm primary" onClick={() => a.removeParents(v.id)}>{T('Retirar pais', 'Remove parents', 'Retirar padres')}</button>}
        {kids.length > 0 && <button className="bt sm dark" onClick={() => onSort(v.id)}>🔬 {T('Anestesiar e triar', 'Anesthetize & sort', 'Anestesiar y clasificar')}</button>}
        {kids.length > 0 && <button className="bt sm" onClick={() => a.clearAdults(v.id)} title={T('Descarta os adultos atuais (início da janela de virgens)', 'Discards current adults (starts the virgin window)', 'Descarta los adultos actuales (inicia la ventana de vírgenes)')}>{T('Esvaziar adultos', 'Clear adults', 'Vaciar adultos')}</button>}
        <ConfirmButton label={T('Descartar', 'Discard', 'Descartar')} confirm={T('Confirmar descarte', 'Confirm discard', 'Confirmar descarte')} onConfirm={() => a.discardVial(v.id)} />
      </div>
    </article>
  );
}


function GroupCard({ g }: { g: Group }) {
  const { s, a } = useGame();
  const T = a.T;
  const fem = groupClasses(g, 'female');
  const mal = groupClasses(g, 'male');
  const virg = g.flies.filter((f) => f.ph.sex === 'female' && !f.sperm).length;
  const nf = g.flies.filter((f) => f.ph.sex === 'female').length;
  return (
    <div className="stockrow" style={{ alignItems: 'flex-start', flexDirection: 'column' }}>
      <div className="row" style={{ width: '100%' }}>
        <b>{g.label}</b>
        <span className="small muted">{fem.reduce((x, c) => x + c.n, 0)}♀ · {mal.reduce((x, c) => x + c.n, 0)}♂</span>
        <span className="spacer" />
        {nf > 0 && <span className={`chip ${virg === nf ? 'ok' : virg === 0 ? 'bad' : 'warn'}`}>{virg}/{nf} {T('virgens', 'virgins', 'vírgenes')}</span>}
        <button className="bt sm ghost" onClick={() => a.deleteGroup(g.id)} aria-label={T('Descartar', 'Discard', 'Descartar')}>✕</button>
      </div>
      <div className="small muted">{[...fem, ...mal].slice(0, 6).map((c) => `${c.n} ${phenoLabel(c.ph, s.lang)}`).join(' · ')}</div>
    </div>
  );
}

export function Lab({ goSort }: { goSort: () => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const [cross, setCross] = useState(false);
  const live = s.vials.filter((v) => !v.discarded);
  const onSort = (id: string) => { if (a.startSort(id)) goSort(); };
  const mission = s.activeMission ? MISSION[s.activeMission] : undefined;

  return (
    <>
      <div className="page-h">
        <div>
          <h1>{T('Bancada', 'Bench', 'Mesada')}</h1>
          <p>{T('Monte cruzamentos, acompanhe o ciclo de vida, retire os pais a tempo e colete virgens para a próxima geração.',
            'Set up crosses, follow the life cycle, remove parents in time and collect virgins for the next generation.',
            'Monta cruzamientos, sigue el ciclo de vida, retira los padres a tiempo y recoge vírgenes para la siguiente generación.')}</p>
        </div>
      </div>

      <div className="split">
        <section>
          <div className="rack">
            {live.map((v) => <VialCard key={v.id} v={v} onSort={onSort} />)}
            <button className="card" onClick={() => setCross(true)} disabled={live.length >= MAX_VIALS}
              style={{ display: 'grid', placeItems: 'center', minHeight: 260, cursor: 'pointer', borderStyle: 'dashed', textAlign: 'center' }}>
              <div>
                <div className="outl red" style={{ fontSize: '3.4rem', lineHeight: 1 }}>+</div>
                <h3>{T('Novo cruzamento', 'New cross', 'Nuevo cruzamiento')}</h3>
                <p className="small muted">{live.length}/{MAX_VIALS} {T('tubos', 'vials', 'tubos')}</p>
              </div>
            </button>
          </div>
        </section>

        <aside className="stack">
          {mission && (
            <div className="card flat small">
              <b>{T('Missão', 'Mission', 'Misión')}: {a.tl(mission.title)}</b>
              <p className="muted" style={{ margin: '.3rem 0 0' }}>{a.tl(mission.concept)}</p>
            </div>
          )}
          <div className="card">
            <div className="card-h"><span className="dot" /><h3>{T('Reserva (moscas coletadas)', 'Holding (collected flies)', 'Reserva (moscas recogidas)')}</h3></div>
            {s.groups.length === 0
              ? <p className="small muted">{T('Ao terminar uma triagem, marque "guardar" para usar essas moscas em novos cruzamentos.', 'When you finish sorting, tick "keep" to use those flies in new crosses.', 'Al terminar una clasificación, marca "guardar" para usar esas moscas en nuevos cruzamientos.')}</p>
              : <div className="shelf">{s.groups.map((g) => <GroupCard key={g.id} g={g} />)}</div>}
          </div>
          <div className="card">
            <div className="card-h"><span className="dot" /><h3>{T('Caderno de bancada', 'Bench log', 'Bitácora')}</h3></div>
            {s.log.length === 0 ? <p className="small muted">—</p> : (
              <ul className="log">{s.log.map((l, i) => <li key={i} className={l.kind}><span className="mono muted">{fmtClock(l.at, s.lang)}</span><span>{a.tl(l.text)}</span></li>)}</ul>
            )}
          </div>
        </aside>
      </div>
      {cross && <CrossModal onClose={() => setCross(false)} />}
    </>
  );
}

// ------------------------------------------------------------------------- montagem de cruzamento
type Pick = { src: Source; label: string } | null;

function SourcePicker({ sex, value, onPick }: { sex: 'female' | 'male'; value: Pick; onPick: (p: Pick) => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const [tab, setTab] = useState<'stock' | 'groups' | 'mystery'>('stock');
  const mysteries = sex === 'female' ? s.mysteries.filter((m) => !m.answered && m.missionId === s.activeMission) : [];
  const same = (src: Source) => value && JSON.stringify(value.src) === JSON.stringify(src);
  return (
    <div className="stack">
      <div className="seg" role="tablist">
        <button aria-pressed={tab === 'stock'} onClick={() => setTab('stock')}>{T('Estoques', 'Stocks', 'Stocks')}</button>
        <button aria-pressed={tab === 'groups'} onClick={() => setTab('groups')}>{T('Reserva', 'Holding', 'Reserva')} ({s.groups.length})</button>
        {mysteries.length > 0 && <button aria-pressed={tab === 'mystery'} onClick={() => setTab('mystery')}>? {T('Misteriosa', 'Mystery', 'Misteriosa')}</button>}
      </div>
      {tab === 'stock' && (
        <div className="pick">
          {STOCKS.map((st) => {
            const src: Source = { kind: 'stock', stockId: st.id };
            const ph = stockPheno(st.id, sex);
            return (
              <button key={st.id} aria-pressed={!!same(src)} onClick={() => onPick({ src, label: st.symbol })}
                title={st.muts.map((m) => a.tl(GENE_NAME[m])).join('\n') || 'Canton-S'}>
                <Fly ph={ph} size={56} detail="low" />
                <span className="sym">{st.symbol}</span>
                <span className="muted">{phenoLabel(ph, s.lang, ['eye', 'wing', 'body', 'bristle'])}</span>
              </button>
            );
          })}
        </div>
      )}
      {tab === 'groups' && (
        s.groups.length === 0 ? <p className="small muted">{T('Nada na reserva ainda. Trie um tubo e marque "guardar as moscas".', 'Nothing in holding yet. Sort a vial and tick "keep the flies".', 'Nada en reserva todavía. Clasifica un tubo y marca "guardar las moscas".')}</p> :
          <div className="stack">
            {s.groups.map((g) => {
              const cls = groupClasses(g, sex);
              if (!cls.length) return null;
              return (
                <div key={g.id}>
                  <div className="small"><b>{g.label}</b></div>
                  <div className="pick">
                    {cls.map((c) => {
                      const src: Source = { kind: 'group', groupId: g.id, fromVial: g.fromVial, gen: g.gen, classKey: c.key };
                      return (
                        <button key={c.key} aria-pressed={!!same(src)} onClick={() => onPick({ src, label: `${g.label}: ${phenoLabel(c.ph, s.lang)}` })}>
                          <Fly ph={c.ph} size={48} detail="low" />
                          <span className="sym">{g.gen} · {c.n}</span>
                          <span className="muted">{phenoLabel(c.ph, s.lang)}</span>
                          {sex === 'female' && <span className={`chip ${c.virgins === c.n ? 'ok' : c.virgins === 0 ? 'bad' : 'warn'}`}>{c.virgins}/{c.n} {T('virgens', 'virgins', 'vírgenes')}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
      )}
      {tab === 'mystery' && (
        <div className="pick">
          {mysteries.map((m, i) => {
            const src: Source = { kind: 'mystery', mysteryId: m.id };
            return (
              <button key={m.id} aria-pressed={!!same(src)} onClick={() => onPick({ src, label: `? #${i + 1}` })}>
                <Fly ph={phenotypeOf(m.g)} size={56} detail="low" />
                <span className="sym">? #{i + 1}</span>
                <span className="muted">{T('genótipo desconhecido', 'unknown genotype', 'genotipo desconocido')}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CrossModal({ onClose }: { onClose: () => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const [mom, setMom] = useState<Pick>(null);
  const [dad, setDad] = useState<Pick>(null);
  const [temp, setTemp] = useState<25 | 18>(25);
  const momGroup = mom?.src.kind === 'group' ? s.groups.find((g) => g.id === (mom.src as { groupId: string }).groupId) : undefined;
  const momNonVirgin = momGroup && mom?.src.kind === 'group'
    ? momGroup.flies.some((f) => f.ph.sex === 'female' && f.sperm && (mom.src as { classKey: string }).classKey === classKeyOf(f.ph))
    : false;
  const go = () => {
    if (!mom || !dad) return;
    const v = a.createCross({ mom: mom.src, dad: dad.src, temp });
    if (v) onClose();
  };
  return (
    <Modal onClose={onClose} label={T('Novo cruzamento', 'New cross', 'Nuevo cruzamiento')}>
      <div className="modal-h">
        <span className="dot" /><h2>{T('Novo cruzamento', 'New cross', 'Nuevo cruzamiento')}</h2>
        <span className="spacer" /><button className="bt sm ghost" onClick={onClose}>✕</button>
      </div>
      <div className="grid g2">
        <section className="stack">
          <h3>♀ {T('Fêmeas', 'Females', 'Hembras')} <span className="small muted">({T('virgens!', 'virgins!', '¡vírgenes!')})</span></h3>
          <SourcePicker sex="female" value={mom} onPick={setMom} />
        </section>
        <section className="stack">
          <h3>♂ {T('Machos', 'Males', 'Machos')}</h3>
          <SourcePicker sex="male" value={dad} onPick={setDad} />
        </section>
      </div>
      <hr style={{ border: 0, borderTop: '2px solid var(--ink)', margin: '1rem 0' }} />
      <div className="row">
        <div className="mono" style={{ fontSize: '1.05rem' }}><b>♀ {mom?.label ?? '—'}</b> × <b>♂ {dad?.label ?? '—'}</b></div>
        <span className="spacer" />
        <div className="seg" role="group" aria-label={T('Temperatura', 'Temperature', 'Temperatura')}>
          <button aria-pressed={temp === 25} onClick={() => setTemp(25)}>25 °C · ~10 {T('dias', 'days', 'días')}</button>
          <button aria-pressed={temp === 18} onClick={() => setTemp(18)}>18 °C · ~19 {T('dias', 'days', 'días')}</button>
        </div>
        <button className="bt primary" disabled={!mom || !dad} onClick={go}>{T('Montar cruzamento', 'Set up cross', 'Montar cruzamiento')} →</button>
      </div>
      {momNonVirgin && <div className="alert bad" style={{ marginTop: '.75rem' }}>{T('Atenção: há fêmeas não virgens neste grupo. Parte da prole será filha de machos irmãos — os resultados vão se desviar do esperado.', 'Warning: some females in this group are not virgins. Part of the progeny will be sired by their brothers — results will deviate from expectations.', 'Atención: hay hembras no vírgenes en este grupo. Parte de la progenie será hija de machos hermanos y los resultados se desviarán de lo esperado.')}</div>}
      {!s.activeMission && <p className="small muted">{T('Você está no laboratório livre (sem missão ativa).', 'You are in free lab mode (no active mission).', 'Estás en el laboratorio libre (sin misión activa).')}</p>}
    </Modal>
  );
}
