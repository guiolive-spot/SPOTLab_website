/**
 * Meiose, fecundação e distribuições esperadas.
 * - Crossing-over só ocorre em fêmeas (machos de Drosophila não recombinam).
 * - Em cada intervalo entre loci vizinhos, a chance de crossing-over é d/100 (máx. 0,5), sem interferência.
 * - Cromossomos balanceadores (CyO, TM3) suprimem a recombinação naquele cromossomo.
 */
import {
  CHROM_LOCI, Chrom, Genotype, Hap, LOCUS, Phenotype, Sex, TraitKey,
  isLethal, phenoKey, phenotypeOf,
} from './model';

export type Rng = () => number;
export const defaultRng: Rng = Math.random;

/** RNG com semente (mulberry32) — para moscas misteriosas e testes reprodutíveis. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const intervalR = (d: number) => Math.min(0.5, Math.max(0, d) / 100);

function suppressed(chrom: Chrom, a: Hap, b: Hap): boolean {
  return CHROM_LOCI[chrom].some((l) => l.balancer && (a.includes(l.id) || b.includes(l.id)));
}

/** Todas as cromátides possíveis de um par de homólogos, com probabilidade. */
export function haplotypeDist(chrom: Chrom, a: Hap, b: Hap, recombines: boolean): Map<string, { hap: Hap; p: number }> {
  const loci = CHROM_LOCI[chrom];
  const out = new Map<string, { hap: Hap; p: number }>();
  const add = (hap: Hap, p: number) => {
    const key = [...hap].sort().join(',');
    const cur = out.get(key);
    if (cur) cur.p += p; else out.set(key, { hap: [...hap].sort(), p });
  };
  if (!recombines || suppressed(chrom, a, b) || loci.length < 2) {
    add(a, 0.5); add(b, 0.5);
    return out;
  }
  const rs = loci.slice(1).map((l, i) => intervalR(l.pos - loci[i].pos));
  const n = rs.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    let p = 1;
    for (let i = 0; i < n; i++) p *= mask & (1 << i) ? rs[i] : 1 - rs[i];
    for (const start of [0, 1]) {
      let cur = start;
      const hap: Hap = [];
      loci.forEach((l, i) => {
        if (i > 0 && mask & (1 << (i - 1))) cur = 1 - cur;
        const src = cur === 0 ? a : b;
        if (src.includes(l.id)) hap.push(l.id);
      });
      add(hap, p * 0.5);
    }
  }
  return out;
}

function sampleHap(chrom: Chrom, a: Hap, b: Hap, recombines: boolean, rng: Rng): Hap {
  const loci = CHROM_LOCI[chrom];
  if (!recombines || suppressed(chrom, a, b)) return [...(rng() < 0.5 ? a : b)];
  let cur = rng() < 0.5 ? 0 : 1;
  const hap: Hap = [];
  loci.forEach((l, i) => {
    if (i > 0 && rng() < intervalR(l.pos - loci[i - 1].pos)) cur = 1 - cur;
    if ((cur === 0 ? a : b).includes(l.id)) hap.push(l.id);
  });
  return hap;
}

export interface Gamete { X: Hap | null; c2: Hap; c3: Hap }

export function sampleGamete(g: Genotype, rng: Rng = defaultRng): Gamete {
  const fem = g.sex === 'female';
  const X = fem
    ? sampleHap('X', g.X[0], g.X[1] as Hap, true, rng)
    : rng() < 0.5 ? [...g.X[0]] : null;
  return {
    X,
    c2: sampleHap('2', g.c2[0], g.c2[1], fem, rng),
    c3: sampleHap('3', g.c3[0], g.c3[1], fem, rng),
  };
}

export function fertilize(egg: Gamete, sperm: Gamete): Genotype {
  const sex: Sex = sperm.X === null ? 'male' : 'female';
  return { sex, X: [egg.X as Hap, sperm.X], c2: [egg.c2, sperm.c2], c3: [egg.c3, sperm.c3] };
}

/** Uma prole viável (refaz se o zigoto for letal). */
export function offspring(mother: Genotype, father: Genotype, rng: Rng = defaultRng): Genotype | null {
  for (let i = 0; i < 60; i++) {
    const z = fertilize(sampleGamete(mother, rng), sampleGamete(father, rng));
    if (!isLethal(z)) return z;
  }
  return null;
}

function gameteDist(g: Genotype): { gam: Gamete; p: number }[] {
  const fem = g.sex === 'female';
  const xs = fem
    ? [...haplotypeDist('X', g.X[0], g.X[1] as Hap, true).values()].map((v) => ({ X: v.hap as Hap | null, p: v.p }))
    : [{ X: g.X[0] as Hap | null, p: 0.5 }, { X: null, p: 0.5 }];
  const c2 = [...haplotypeDist('2', g.c2[0], g.c2[1], fem).values()];
  const c3 = [...haplotypeDist('3', g.c3[0], g.c3[1], fem).values()];
  const out: { gam: Gamete; p: number }[] = [];
  for (const x of xs) for (const a of c2) for (const b of c3) {
    out.push({ gam: { X: x.X, c2: a.hap, c3: b.hap }, p: x.p * a.p * b.p });
  }
  return out;
}

export interface ClassProb { key: string; pheno: Phenotype; p: number }

/** Distribuição exata dos fenótipos da prole viável, agrupando pelos caracteres pedidos. */
export function expectedClasses(mother: Genotype, father: Genotype, traits: TraitKey[]): ClassProb[] {
  const fg = gameteDist(mother);
  const mg = gameteDist(father);
  const m = new Map<string, ClassProb>();
  let viable = 0;
  for (const f of fg) for (const s of mg) {
    const z = fertilize(f.gam, s.gam);
    if (isLethal(z)) continue;
    const p = f.p * s.p;
    viable += p;
    const ph = phenotypeOf(z);
    const k = phenoKey(ph, traits);
    const cur = m.get(k);
    if (cur) cur.p += p; else m.set(k, { key: k, pheno: ph, p });
  }
  return [...m.values()].map((c) => ({ ...c, p: c.p / viable })).sort((a, b) => b.p - a.p);
}

/** Gametas distintos considerando só alguns loci (para o quadro de Punnett). */
export function punnettGametes(g: Genotype, loci: string[]): { label: string; p: number; gam: Gamete }[] {
  const m = new Map<string, { label: string; p: number; gam: Gamete }>();
  for (const { gam, p } of gameteDist(g)) {
    const parts: string[] = [];
    const xLoci = loci.filter((l) => LOCUS[l as keyof typeof LOCUS]?.chrom === 'X');
    if (gam.X === null) parts.push('Y');
    else if (xLoci.length || g.sex === 'male') parts.push(xLoci.map((l) => (gam.X!.includes(l as never) ? l : '+')).join(' ') || 'X');
    for (const c of ['2', '3'] as const) {
      const ls = loci.filter((l) => LOCUS[l as keyof typeof LOCUS]?.chrom === c);
      if (ls.length) parts.push(ls.map((l) => ((c === '2' ? gam.c2 : gam.c3).includes(l as never) ? l : '+')).join(' '));
    }
    const label = parts.join(' ; ');
    const cur = m.get(label);
    if (cur) cur.p += p; else m.set(label, { label, p, gam });
  }
  return [...m.values()];
}
