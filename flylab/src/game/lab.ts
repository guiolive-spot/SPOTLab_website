/** Biologia da bancada: tempo de desenvolvimento, eclosão, virgens, mofo, cruzamentos. */
import { Genotype, LOCUS, LocusId, Phenotype, TraitKey, TRAITS, cloneG, phenotypeOf, wildType } from '../genetics/model';
import { offspring as makeOffspring } from '../genetics/engine';
import { STOCK, stockGenotype } from '../genetics/strains';
import type { FlyInd, GameState, Group, LText, Source, Vial } from './types';

export const DAY = 24;
export const scaleOf = (temp: 25 | 18) => (temp === 25 ? 1 : 1.9);
export const MAX_VIALS = 8;

export type Stage = 'eggs' | 'larvae' | 'wandering' | 'pupae' | 'eclosion' | 'mold';

export const ageDays = (v: Vial, now: number) => (now - v.createdAt) / DAY / scaleOf(v.temp);
export const eclosionStart = (v: Vial) => v.createdAt + 9 * DAY * scaleOf(v.temp);
export const moldAt = (v: Vial) => v.createdAt + 30 * DAY * scaleOf(v.temp);
export const virginWindowH = (temp: 25 | 18, level: GameState['level']) =>
  level === 'basic' ? Infinity : 8 * scaleOf(temp);

export function stageOf(v: Vial, now: number): Stage {
  if (now >= moldAt(v)) return 'mold';
  const d = ageDays(v, now);
  if (d < 1) return 'eggs';
  if (d < 5) return 'larvae';
  if (d < 6.5) return 'wandering';
  if (d < 9) return 'pupae';
  return 'eclosion';
}

let uid = 0;
export const newId = (p: string) => `${p}${Date.now().toString(36)}${(uid++).toString(36)}`;

export function makeInd(g: Genotype, ecl: number, extra: Partial<FlyInd> = {}): FlyInd {
  return { id: newId('f'), g, ph: phenotypeOf(g), ecl, ...extra };
}

/** Adultos vivos dentro do tubo neste momento. */
export function adultsIn(v: Vial, now: number): FlyInd[] {
  if (now >= moldAt(v) || v.discarded) return [];
  const removed = new Set(v.removed);
  const kids = v.offspring.filter((f) => f.ecl <= now && !removed.has(f.id));
  const parents = v.parentsRemovedAt === undefined
    ? [...v.mothers, ...v.fathers].filter((f) => !removed.has(f.id))
    : [];
  return [...parents, ...kids];
}

export const pupaeLeft = (v: Vial, now: number) => v.offspring.filter((f) => f.ecl > now).length;

/** Status de virgindade das fêmeas no momento da coleta. */
export function withVirginity(v: Vial, flies: FlyInd[], now: number, level: GameState['level']): FlyInd[] {
  const win = virginWindowH(v.temp, level);
  const males = adultsIn(v, now).filter((f) => f.ph.sex === 'male');
  return flies.map((f) => {
    if (f.ph.sex !== 'female' || f.isParent) return f;
    const age = now - Math.max(f.ecl, -Infinity);
    if (age <= win) return f;
    // fêmea mais velha que a janela: já cruzou com um irmão que estava no tubo
    const older = males.filter((m) => m.ecl < now - 4);
    if (!older.length) return f;
    const mate = older[Math.floor(Math.random() * older.length)];
    return { ...f, sperm: mate.g };
  });
}

export function genOf(mom: Source, dad: Source): string {
  const fixed = (s: Source) => s.kind === 'stock' || s.kind === 'mystery';
  if (fixed(mom) && fixed(dad)) return 'F1';
  if (mom.kind === 'group' && dad.kind === 'group') {
    if (mom.gen === dad.gen && /^F\d+$/.test(mom.gen)) return `F${Number(mom.gen.slice(1)) + 1}`;
    return 'F?';
  }
  return 'RC';
}

/** Caracteres que variam entre os pais (para orientar a triagem no modo básico). */
export function traitsInPlay(moms: FlyInd[], dads: FlyInd[]): TraitKey[] {
  const muts = new Set<LocusId>();
  for (const f of [...moms, ...dads]) {
    for (const h of [f.g.X[0], f.g.X[1] ?? [], f.g.c2[0], f.g.c2[1], f.g.c3[0], f.g.c3[1]]) h.forEach((l) => muts.add(l));
  }
  const tr = new Set<TraitKey>(['sex']);
  const map: Record<LocusId, TraitKey> = { y: 'body', w: 'eye', sn: 'bristle', dp: 'wing', Cy: 'wing', b: 'body', cn: 'eye', vg: 'wing', se: 'eye', Sb: 'bristle', e: 'body' };
  muts.forEach((m) => tr.add(map[m]));
  return TRAITS.filter((t) => tr.has(t));
}

export function sourceFlies(src: Source, sex: 'female' | 'male', state: GameState, n = 5): FlyInd[] {
  if (src.kind === 'stock') {
    return Array.from({ length: n }, () => makeInd(stockGenotype(src.stockId, sex), -1, { isParent: true }));
  }
  if (src.kind === 'mystery') {
    const m = state.mysteries.find((x) => x.id === src.mysteryId)!;
    return [makeInd(cloneG(m.g), -1, { isParent: true })];
  }
  const g = state.groups.find((x) => x.id === src.groupId);
  if (!g) return [];
  return g.flies.filter((f) => f.ph.sex === sex && classKeyOf(f.ph) === src.classKey).slice(0, 10).map((f) => ({ ...f, isParent: true }));
}

export const classKeyOf = (ph: Phenotype, traits: TraitKey[] = TRAITS) => traits.map((t) => ph[t]).join('|');

/** Gera a prole completa do tubo (com horários de eclosão). */
export function breed(mothers: FlyInd[], fathers: FlyInd[], createdAt: number, temp: 25 | 18): FlyInd[] {
  const sc = scaleOf(temp);
  const n = 85 + Math.floor(Math.random() * 45);
  const kids: FlyInd[] = [];
  if (!mothers.length || !fathers.length) return kids;
  for (let i = 0; i < n; i++) {
    const mom = mothers[Math.floor(Math.random() * mothers.length)];
    // fêmea não virgem: parte da prole é do macho com quem ela já tinha cruzado
    const dadG = mom.sperm && Math.random() < 0.25 ? mom.sperm : fathers[Math.floor(Math.random() * fathers.length)].g;
    const z = makeOffspring(mom.g, dadG);
    if (!z) continue;
    const ecl = createdAt + DAY * sc * (9 + 3.5 * Math.pow(Math.random(), 1.6));
    kids.push(makeInd(z, ecl));
  }
  return kids;
}

export function sourceLabel(src: Source, lang: keyof LText, state: GameState): string {
  if (src.kind === 'stock') return STOCK[src.stockId].symbol;
  if (src.kind === 'mystery') return { pt: 'Misteriosa', en: 'Mystery', es: 'Misteriosa' }[lang];
  const g = state.groups.find((x) => x.id === src.groupId);
  return `${src.gen} (${g ? g.label : src.fromVial})`;
}

export function groupClasses(g: Group, sex: 'female' | 'male') {
  const m = new Map<string, { key: string; ph: Phenotype; n: number; virgins: number }>();
  for (const f of g.flies.filter((x) => x.ph.sex === sex)) {
    const k = classKeyOf(f.ph);
    const cur = m.get(k) ?? { key: k, ph: f.ph, n: 0, virgins: 0 };
    cur.n++;
    if (!f.sperm) cur.virgins++;
    m.set(k, cur);
  }
  return [...m.values()].sort((a, b) => b.n - a.n);
}

/** Mosca misteriosa (fêmea) com genótipo oculto, a partir de um "molde". */
export function mysteryGenotype(kind: 'basic' | 'advanced', rnd: () => number = Math.random): Genotype {
  const g = wildType('female');
  if (kind === 'basic') {
    // vg: +/+ ou vg/+ ; w: +/+ ou w/+  (pelo menos um heterozigoto)
    let vgHet = rnd() < 0.6, wHet = rnd() < 0.5;
    if (!vgHet && !wHet) vgHet = true;
    if (vgHet) g.c2 = [['vg'], []];
    if (wHet) g.X = [['w'], []];
    return g;
  }
  // avançado: b e vg, heterozigota para os dois, em cis ou trans
  const cis = rnd() < 0.5;
  g.c2 = cis ? [['b', 'vg'], []] : [['b'], ['vg']];
  return g;
}

export const LOCUS_TRAIT: Record<LocusId, TraitKey> = { y: 'body', w: 'eye', sn: 'bristle', dp: 'wing', Cy: 'wing', b: 'body', cn: 'eye', vg: 'wing', se: 'eye', Sb: 'bristle', e: 'body' };
export const LOCUS_MUT_VALUE: Record<LocusId, string> = { y: 'yellow', w: 'white', sn: 'singed', dp: 'dumpy', Cy: 'curly', b: 'black', cn: 'cinnabar', vg: 'vestigial', se: 'sepia', Sb: 'stubble', e: 'ebony' };
export { LOCUS };
