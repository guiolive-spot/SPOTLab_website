import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ChiEntry, FlyInd, GameState, Group, Lang, Level, LText, PadFly, RfEntry, SortRecord, Source, Vial } from './types';
import {
  MAX_VIALS, adultsIn, breed, classKeyOf, eclosionStart, genOf, moldAt, mysteryGenotype, newId,
  sourceFlies, stageOf, traitsInPlay, withVirginity,
} from './lab';
import { CHROM_LOCI, LOCUS, LocusId, TRAITS, TraitKey } from '../genetics/model';
import { MISSION, missionStars, missionStatus } from './missions';
import { soundManager } from '../utils/audio';

const KEY = 'flylab-spot-v2';

export function initialState(): GameState {
  return {
    version: 2, lang: 'pt', level: 'basic', sound: true,
    clock: 8, speed: 6, running: false,
    vials: [], groups: [], sorts: [], chis: [], rfs: [], mysteries: [],
    missions: {}, nextVialNo: 1, log: [], seenIntro: false,
  };
}

/** Idioma pedido pela página que abriu o jogo (?lang=pt|en|es), ex.: o site do SPOT. */
function urlLang(): GameState['lang'] | null {
  try {
    const l = new URLSearchParams(window.location.search).get('lang');
    return l === 'pt' || l === 'en' || l === 'es' ? l : null;
  } catch { return null; }
}

export let storageOk = true;

function load(): GameState {
  const ul = urlLang();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s.version === 2) return { ...initialState(), ...s, running: false, ...(ul ? { lang: ul } : {}) };
    }
  } catch { storageOk = false; }
  const s = initialState();
  const nav = typeof navigator !== 'undefined' ? navigator.language.slice(0, 2) : 'pt';
  s.lang = ul ?? (nav === 'es' ? 'es' : nav === 'en' ? 'en' : 'pt');
  return s;
}

/** Validação mínima de um arquivo de progresso importado. */
export function parseSave(text: string): GameState | null {
  try {
    const s = JSON.parse(text);
    if (s && s.version === 2 && Array.isArray(s.vials) && typeof s.missions === 'object') return { ...initialState(), ...s, running: false, session: undefined };
  } catch { /* inválido */ }
  return null;
}

/** Frequência de recombinação esperada entre dois loci (sem interferência). */
export function trueRf(a: LocusId, b: LocusId): number {
  const la = LOCUS[a], lb = LOCUS[b];
  if (la.chrom !== lb.chrom) return 50;
  const loci = CHROM_LOCI[la.chrom];
  const [lo, hi] = [la.pos, lb.pos].sort((x, y) => x - y);
  let prod = 1;
  for (let i = 1; i < loci.length; i++) {
    if (loci[i - 1].pos >= lo && loci[i].pos <= hi) prod *= 1 - 2 * Math.min(0.5, (loci[i].pos - loci[i - 1].pos) / 100);
  }
  return ((1 - prod) / 2) * 100;
}

export interface Actions {
  set: (p: Partial<GameState>) => void;
  T: (pt: string, en: string, es: string) => string;
  tl: (t: LText) => string;
  log: (text: LText, kind?: 'info' | 'warn' | 'good') => void;
  createCross: (o: { mom: Source; dad: Source; temp: 25 | 18 }) => Vial | null;
  removeParents: (vialId: string) => void;
  clearAdults: (vialId: string) => void;
  discardVial: (vialId: string) => void;
  startSort: (vialId: string) => boolean;
  assign: (flyIds: string[], cls: string | undefined) => void;
  reanesthetize: () => void;
  finishSort: (keep: boolean) => SortRecord | null;
  cancelSort: () => void;
  saveChi: (e: Omit<ChiEntry, 'id' | 'at'>) => void;
  saveRf: (e: Omit<RfEntry, 'id' | 'at' | 'trueRf'>) => RfEntry;
  startMission: (id: string | undefined) => void;
  answerQuiz: (id: string, correct: boolean) => void;
  answerMystery: (missionId: string, correct: boolean, answer: Record<string, string>) => void;
  deleteGroup: (id: string) => void;
  skipTo: (h: number) => void;
  reset: () => void;
  importSave: (st: GameState) => void;
}

const Ctx = createContext<{ s: GameState; a: Actions } | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<GameState>(load);
  const sRef = useRef(s);
  sRef.current = s;

  // salvar: no máximo a cada 0,5 s (mesmo com o relógio rodando) e ao sair da página
  const pending = useRef<number | null>(null);
  const saveNow = () => {
    pending.current = null;
    try { localStorage.setItem(KEY, JSON.stringify({ ...sRef.current, running: false })); } catch { /* cheio ou bloqueado */ }
  };
  useEffect(() => {
    if (pending.current === null) pending.current = window.setTimeout(saveNow, 500);
  }, [s]);
  useEffect(() => {
    const flush = () => { if (pending.current !== null) { clearTimeout(pending.current); } saveNow(); };
    const vis = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', vis); };
  }, []);

  useEffect(() => { soundManager.isMuted = !s.sound; }, [s.sound]);

  // relógio
  useEffect(() => {
    if (!s.running) return;
    const iv = setInterval(() => setS((p) => tick(p, p.speed * 0.25)), 250);
    return () => clearInterval(iv);
  }, [s.running]);

  // recompensas de missão
  useEffect(() => {
    const id = s.activeMission;
    if (!id) return;
    const st = missionStatus(s, id);
    const prog = s.missions[id];
    const { stars } = missionStars(s, id);
    if (st.done && prog && (!prog.done || stars > prog.stars)) {
      setS((p) => ({ ...p, missions: { ...p.missions, [id]: { ...p.missions[id], done: true, stars: Math.max(stars, p.missions[id]?.stars ?? 0) } } }));
      if (!prog.done) soundManager.playSuccess();
    }
  }, [s]);

  const a = useMemo<Actions>(() => {
    const lang = () => sRef.current.lang;
    const T = (pt: string, en: string, es: string) => ({ pt, en, es }[lang()]);
    const log = (text: LText, kind: 'info' | 'warn' | 'good' = 'info') =>
      setS((p) => ({ ...p, log: [{ at: p.clock, text, kind }, ...p.log].slice(0, 60) }));
    const upVial = (id: string, f: (v: Vial) => Vial) => setS((p) => ({ ...p, vials: p.vials.map((v) => (v.id === id ? f(v) : v)) }));

    return {
      set: (patch) => setS((p) => ({ ...p, ...patch })),
      T,
      tl: (t) => t[lang()],
      log,
      createCross: ({ mom, dad, temp }) => {
        const p = sRef.current;
        if (p.vials.filter((v) => !v.discarded).length >= MAX_VIALS) return null;
        const moms = sourceFlies(mom, 'female', p);
        const dads = sourceFlies(dad, 'male', p);
        if (!moms.length || !dads.length) return null;
        const momVirgin = moms.every((f) => !f.sperm);
        const vial: Vial = {
          id: newId('v'), label: `T${p.nextVialNo}`, missionId: p.activeMission,
          createdAt: p.clock, temp, mothers: moms, fathers: dads, momSrc: mom, dadSrc: dad, momVirgin,
          gen: genOf(mom, dad), offspring: breed(moms, dads, p.clock, temp), removed: [],
          traits: traitsInPlay(moms, dads),
        };
        // moscas usadas saem da reserva
        const used = new Set([...moms, ...dads].map((f) => f.id));
        setS((q) => ({
          ...q,
          vials: [...q.vials, vial],
          nextVialNo: q.nextVialNo + 1,
          groups: q.groups.map((g) => ({ ...g, flies: g.flies.filter((f) => !used.has(f.id)) })).filter((g) => g.flies.length),
          running: true,
        }));
        soundManager.playVialTap();
        log({ pt: `${vial.label}: cruzamento montado (${vial.gen === 'F1' ? 'P' : vial.gen}).`, en: `${vial.label}: cross set up.`, es: `${vial.label}: cruzamiento montado.` }, 'good');
        return vial;
      },
      removeParents: (id) => {
        upVial(id, (v) => ({ ...v, parentsRemovedAt: sRef.current.clock }));
        soundManager.playBrushSwish();
      },
      clearAdults: (id) => {
        const p = sRef.current;
        const v = p.vials.find((x) => x.id === id)!;
        const ad = adultsIn(v, p.clock).filter((f) => !f.isParent).map((f) => f.id);
        upVial(id, (x) => ({ ...x, removed: [...x.removed, ...ad], clearedAt: p.clock }));
        soundManager.playVialTap();
      },
      discardVial: (id) => upVial(id, (v) => ({ ...v, discarded: true })),
      startSort: (vialId) => {
        const p = sRef.current;
        const v = p.vials.find((x) => x.id === vialId);
        if (!v) return false;
        const flies = adultsIn(v, p.clock).slice(0, 160);
        if (!flies.length) return false;
        // espalha as moscas evitando sobreposição (amostragem com distância mínima)
        const placed: { x: number; y: number }[] = [];
        const minD = flies.length > 110 ? 0.05 : flies.length > 70 ? 0.06 : 0.075;
        const pad: PadFly[] = flies.map((f) => {
          let best = { x: 0.5, y: 0.5 }, bestD = -1;
          for (let t = 0; t < 40; t++) {
            const ang = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.41;
            const c = { x: 0.5 + r * Math.cos(ang), y: 0.5 + r * Math.sin(ang) };
            const d = placed.reduce((m, q) => Math.min(m, Math.hypot(q.x - c.x, q.y - c.y)), 1);
            if (d > bestD) { best = c; bestD = d; }
            if (d >= minD) break;
          }
          placed.push(best);
          return { id: f.id, x: best.x, y: best.y, rot: Math.random() * 360 };
        });
        const traits: TraitKey[] = p.level === 'basic' ? v.traits : TRAITS;
        setS((q) => ({
          ...q, running: false,
          session: { vialId, flies: pad, traits, startedAt: Date.now(), wakeAt: q.level === 'advanced' ? Date.now() + 150000 : null, reanesth: 0, dead: [] },
        }));
        soundManager.playAnesthesiaHiss();
        return true;
      },
      assign: (ids, cls) => setS((q) => q.session ? ({
        ...q, session: { ...q.session, flies: q.session.flies.map((f) => (ids.includes(f.id) ? { ...f, cls } : f)) },
      }) : q),
      reanesthetize: () => {
        setS((q) => {
          if (!q.session) return q;
          const n = q.session.reanesth + 1;
          // exposição repetida ao CO₂ mata algumas moscas (que continuam podendo ser contadas)
          const dead = n >= 3 ? q.session.flies.filter(() => Math.random() < 0.08).map((f) => f.id) : [];
          return { ...q, session: { ...q.session, reanesth: n, wakeAt: Date.now() + 90000, dead: [...q.session.dead, ...dead] } };
        });
        soundManager.playAnesthesiaHiss();
      },
      finishSort: (keep) => {
        const p = sRef.current;
        const ses = p.session;
        if (!ses) return null;
        const v = p.vials.find((x) => x.id === ses.vialId)!;
        const all = adultsIn(v, p.clock);
        const byId = new Map(all.map((f) => [f.id, f]));
        const sorted = ses.flies.filter((f) => f.cls && byId.has(f.id));
        const counts: Record<string, number> = {};
        let correct = 0, parentsIncluded = 0;
        for (const pf of sorted) {
          counts[pf.cls!] = (counts[pf.cls!] ?? 0) + 1;
          const fly = byId.get(pf.id)!;
          if (classKeyOf(fly.ph, ses.traits) === pf.cls) correct++;
          if (fly.isParent) parentsIncluded++;
        }
        const rec: SortRecord = {
          id: newId('s'), vialId: v.id, at: p.clock, traits: ses.traits, counts,
          correct, total: sorted.length, parentsIncluded,
        };
        const removedIds = sorted.map((f) => f.id);
        let group: Group | null = null;
        if (keep && sorted.length) {
          const flies: FlyInd[] = withVirginity(v, sorted.map((pf) => byId.get(pf.id)!).filter((f) => !f.isParent && !ses.dead.includes(f.id)), p.clock, p.level);
          group = { id: newId('g'), label: `${v.label} ${v.gen}`, fromVial: v.id, gen: v.gen, createdAt: p.clock, flies };
        }
        setS((q) => ({
          ...q,
          session: undefined,
          sorts: sorted.length ? [...q.sorts, rec] : q.sorts,
          groups: group ? [...q.groups, group] : q.groups,
          vials: q.vials.map((x) => (x.id === v.id ? {
            ...x, removed: [...x.removed, ...removedIds],
            parentsRemovedAt: x.parentsRemovedAt ?? (sorted.some((f) => byId.get(f.id)?.isParent) ? q.clock : undefined),
          } : x)),
        }));
        soundManager.playSuccess();
        return rec;
      },
      cancelSort: () => setS((q) => ({ ...q, session: undefined })),
      saveChi: (e) => setS((q) => ({ ...q, chis: [...q.chis, { ...e, id: newId('c'), at: q.clock }] })),
      saveRf: (e) => {
        const entry: RfEntry = { ...e, id: newId('r'), at: sRef.current.clock, trueRf: trueRf(e.pair[0] as LocusId, e.pair[1] as LocusId) };
        setS((q) => ({ ...q, rfs: [...q.rfs, entry] }));
        return entry;
      },
      startMission: (id) => setS((q) => {
        if (!id) return { ...q, activeMission: undefined };
        const m = MISSION[id];
        let mysteries = q.mysteries;
        if (m.mystery && !q.mysteries.some((x) => x.missionId === id && !x.answered)) {
          mysteries = [...mysteries, { id: newId('m'), missionId: id, g: mysteryGenotype(m.mystery.kind) }];
        }
        return {
          ...q, activeMission: id, mysteries, level: m.level === 'advanced' ? 'advanced' : q.level,
          missions: { ...q.missions, [id]: { ...(q.missions[id] ?? { done: false, stars: 0 }), started: true } },
        };
      }),
      answerQuiz: (id, correct) => setS((q) => ({ ...q, missions: { ...q.missions, [id]: { ...q.missions[id], quizCorrect: q.missions[id]?.quizCorrect || correct } } })),
      answerMystery: (missionId, correct, answer) => setS((q) => ({
        ...q,
        mysteries: q.mysteries.map((m) => (m.missionId === missionId && !m.answered ? { ...m, answered: true, correct } : m)),
        missions: { ...q.missions, [missionId]: { ...q.missions[missionId], answer } },
      })),
      deleteGroup: (id) => setS((q) => ({ ...q, groups: q.groups.filter((g) => g.id !== id) })),
      skipTo: (h) => setS((q) => tick(q, Math.max(0, h - q.clock))),
      reset: () => { try { localStorage.removeItem(KEY); } catch { /* indisponível */ } sRef.current = { ...initialState(), lang: sRef.current.lang, seenIntro: true }; setS({ ...initialState(), lang: sRef.current.lang, seenIntro: true }); },
      importSave: (st) => setS({ ...st, lang: sRef.current.lang }),
    };
  }, []);

  return <Ctx.Provider value={{ s, a }}>{children}</Ctx.Provider>;
}

/** Avança o relógio e registra eventos importantes da bancada. */
function tick(p: GameState, dh: number): GameState {
  const now = p.clock + dh;
  const logs: GameState['log'] = [];
  for (const v of p.vials) {
    if (v.discarded) continue;
    const e = eclosionStart(v);
    if (p.clock < e && now >= e) {
      logs.push(v.parentsRemovedAt === undefined
        ? { at: e, kind: 'warn', text: { pt: `${v.label}: a F1 começou a eclodir com os pais ainda no tubo!`, en: `${v.label}: progeny started eclosing with the parents still in the vial!`, es: `${v.label}: la progenie empezó a emerger con los padres aún en el tubo!` } }
        : { at: e, kind: 'good', text: { pt: `${v.label}: as primeiras moscas eclodiram.`, en: `${v.label}: the first flies have eclosed.`, es: `${v.label}: emergieron las primeras moscas.` } });
    }
    const mAt = moldAt(v);
    if (p.clock < mAt && now >= mAt) {
      logs.push({ at: mAt, kind: 'warn', text: { pt: `${v.label}: o tubo mofou e foi perdido.`, en: `${v.label}: the vial went moldy and was lost.`, es: `${v.label}: el tubo se enmoheció y se perdió.` } });
    }
  }
  return { ...p, clock: now, log: logs.length ? [...logs.reverse(), ...p.log].slice(0, 60) : p.log };
}

export function useGame() {
  const c = useContext(Ctx);
  if (!c) throw new Error('GameProvider ausente');
  return c;
}

export { stageOf };
export type { Lang, Level };
