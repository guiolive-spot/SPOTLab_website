/**
 * FlyLab SPOT — modelo genético de Drosophila melanogaster.
 *
 * Cada locus tem cromossomo e posição no mapa genético clássico (cM).
 * Alelo mutante = true, selvagem = false.
 */

export type Chrom = 'X' | '2' | '3';
export type Sex = 'female' | 'male';

export type LocusId = 'y' | 'w' | 'sn' | 'dp' | 'Cy' | 'b' | 'cn' | 'vg' | 'se' | 'Sb' | 'e';

export interface Locus {
  id: LocusId;
  chrom: Chrom;
  pos: number;            // posição no mapa (cM)
  dominant: boolean;      // mutante dominante?
  lethalHomo?: boolean;   // homozigoto mutante é letal
  balancer?: boolean;     // cromossomo com este marcador suprime recombinação
}

/** Mapa genético (Lindsley & Zimm). Cy e Sb representam os balanceadores CyO e TM3, Sb. */
export const LOCI: Locus[] = [
  { id: 'y', chrom: 'X', pos: 0.0, dominant: false },
  { id: 'w', chrom: 'X', pos: 1.5, dominant: false },
  { id: 'sn', chrom: 'X', pos: 21.0, dominant: false },
  { id: 'Cy', chrom: '2', pos: 6.1, dominant: true, lethalHomo: true, balancer: true },
  { id: 'dp', chrom: '2', pos: 13.0, dominant: false },
  { id: 'b', chrom: '2', pos: 48.5, dominant: false },
  { id: 'cn', chrom: '2', pos: 57.5, dominant: false },
  { id: 'vg', chrom: '2', pos: 67.0, dominant: false },
  { id: 'se', chrom: '3', pos: 26.0, dominant: false },
  { id: 'Sb', chrom: '3', pos: 58.2, dominant: true, lethalHomo: true, balancer: true },
  { id: 'e', chrom: '3', pos: 70.7, dominant: false },
];

export const LOCUS: Record<LocusId, Locus> = Object.fromEntries(LOCI.map((l) => [l.id, l])) as Record<LocusId, Locus>;
export const CHROM_LOCI: Record<Chrom, Locus[]> = {
  X: LOCI.filter((l) => l.chrom === 'X').sort((a, b) => a.pos - b.pos),
  '2': LOCI.filter((l) => l.chrom === '2').sort((a, b) => a.pos - b.pos),
  '3': LOCI.filter((l) => l.chrom === '3').sort((a, b) => a.pos - b.pos),
};

/** Haplótipo: conjunto de loci mutantes em um cromossomo. */
export type Hap = LocusId[];

export interface Genotype {
  sex: Sex;
  /** Fêmea: [X materno, X paterno]. Macho: [X, null] (null = Y). */
  X: [Hap, Hap | null];
  c2: [Hap, Hap];
  c3: [Hap, Hap];
}

export type EyeColor = 'red' | 'white' | 'sepia' | 'cinnabar';
export type WingType = 'wild' | 'vestigial' | 'curly' | 'dumpy';
export type BodyColor = 'wild' | 'yellow' | 'ebony' | 'black';
export type BristleType = 'wild' | 'singed' | 'stubble';

export interface Phenotype {
  sex: Sex;
  eye: EyeColor;
  wing: WingType;
  body: BodyColor;
  bristle: BristleType;
}

export type TraitKey = 'sex' | 'eye' | 'wing' | 'body' | 'bristle';
export const TRAITS: TraitKey[] = ['sex', 'eye', 'wing', 'body', 'bristle'];
export const TRAIT_VALUES: Record<TraitKey, string[]> = {
  sex: ['female', 'male'],
  eye: ['red', 'white', 'sepia', 'cinnabar'],
  wing: ['wild', 'vestigial', 'curly', 'dumpy'],
  body: ['wild', 'yellow', 'ebony', 'black'],
  bristle: ['wild', 'singed', 'stubble'],
};

export const has = (h: Hap | null, l: LocusId) => !!h && h.includes(l);

function count(g: Genotype, l: LocusId): number {
  const loc = LOCUS[l];
  if (loc.chrom === 'X') return (has(g.X[0], l) ? 1 : 0) + (has(g.X[1], l) ? 1 : 0);
  const pair = loc.chrom === '2' ? g.c2 : g.c3;
  return (has(pair[0], l) ? 1 : 0) + (has(pair[1], l) ? 1 : 0);
}

/** O alelo mutante se manifesta? (dominante: 1 cópia; recessivo: homozigoto ou hemizigoto no X do macho) */
export function expresses(g: Genotype, l: LocusId): boolean {
  const loc = LOCUS[l];
  const n = count(g, l);
  if (loc.dominant) return n >= 1;
  if (loc.chrom === 'X' && g.sex === 'male') return n >= 1;
  return n >= 2;
}

export function isLethal(g: Genotype): boolean {
  return LOCI.some((l) => l.lethalHomo && count(g, l.id) >= 2);
}

/**
 * Genótipo → fenótipo, com as interações gênicas:
 * - white é epistático sobre sepia e cinnabar (sem pigmento, nada a modificar);
 * - vestigial é epistático sobre Curly e dumpy (não há asa para curvar);
 * - ebony prevalece sobre yellow e black na cor do corpo.
 * Simplificação: o duplo cn; se é mostrado como sepia (combinação não usada nas missões).
 */
export function phenotypeOf(g: Genotype): Phenotype {
  let eye: EyeColor = 'red';
  if (expresses(g, 'w')) eye = 'white';
  else if (expresses(g, 'se')) eye = 'sepia';
  else if (expresses(g, 'cn')) eye = 'cinnabar';

  let wing: WingType = 'wild';
  if (expresses(g, 'vg')) wing = 'vestigial';
  else if (expresses(g, 'Cy')) wing = 'curly';
  else if (expresses(g, 'dp')) wing = 'dumpy';

  let body: BodyColor = 'wild';
  if (expresses(g, 'e')) body = 'ebony';
  else if (expresses(g, 'y')) body = 'yellow';
  else if (expresses(g, 'b')) body = 'black';

  let bristle: BristleType = 'wild';
  if (expresses(g, 'Sb')) bristle = 'stubble';
  else if (expresses(g, 'sn')) bristle = 'singed';

  return { sex: g.sex, eye, wing, body, bristle };
}

export function phenoKey(p: Phenotype, traits: TraitKey[] = TRAITS): string {
  return traits.map((t) => p[t]).join('|');
}

export function samePheno(a: Phenotype, b: Phenotype, traits: TraitKey[] = TRAITS) {
  return traits.every((t) => a[t] === b[t]);
}

/** Notação genética: w/w ; vg/+ ; e/e  (macho: w/Y). */
export function genotypeLabel(g: Genotype): string {
  const fmt = (h: Hap | null, chrom: Chrom) => {
    if (h === null) return 'Y';
    const ls = CHROM_LOCI[chrom].filter((l) => h.includes(l.id)).map((l) => l.id);
    return ls.length ? ls.join(' ') : '+';
  };
  const part = (a: string, b: string) => `${a}/${b}`;
  const x = part(fmt(g.X[0], 'X'), fmt(g.X[1], 'X'));
  const c2 = part(fmt(g.c2[0], '2'), fmt(g.c2[1], '2'));
  const c3 = part(fmt(g.c3[0], '3'), fmt(g.c3[1], '3'));
  const parts = [x];
  if (c2 !== '+/+') parts.push(c2.replace('Cy', 'CyO'));
  if (c3 !== '+/+') parts.push(c3.replace('Sb', 'TM3, Sb'));
  if (parts.length === 1 && (x === '+/+' || x === '+/Y')) return x;
  return parts.join(' ; ');
}

export function wildType(sex: Sex): Genotype {
  return { sex, X: [[], sex === 'female' ? [] : null], c2: [[], []], c3: [[], []] };
}

/** Linhagem pura: mutações em homozigose (Cy/Sb em heterozigose sobre +, pois homozigotos são letais). */
export function strainGenotype(sex: Sex, muts: LocusId[]): Genotype {
  const g = wildType(sex);
  const xm = muts.filter((m) => LOCUS[m].chrom === 'X');
  g.X = [[...xm], sex === 'female' ? [...xm] : null];
  for (const chrom of ['2', '3'] as const) {
    const ms = muts.filter((m) => LOCUS[m].chrom === chrom);
    const homo = ms.filter((m) => !LOCUS[m].lethalHomo);
    const het = ms.filter((m) => LOCUS[m].lethalHomo);
    const pair: [Hap, Hap] = [[...homo, ...het], [...homo]];
    if (chrom === '2') g.c2 = pair; else g.c3 = pair;
  }
  return g;
}

export function cloneG(g: Genotype): Genotype {
  return {
    sex: g.sex,
    X: [[...g.X[0]], g.X[1] ? [...g.X[1]] : null],
    c2: [[...g.c2[0]], [...g.c2[1]]],
    c3: [[...g.c3[0]], [...g.c3[1]]],
  };
}
