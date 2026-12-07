import type { Lang, LText } from '../game/types';
import type { LocusId, Phenotype, TraitKey } from '../genetics/model';

const L = (pt: string, en: string, es: string): LText => ({ pt, en, es });

export const TRAIT_NAME: Record<TraitKey, LText> = {
  sex: L('Sexo', 'Sex', 'Sexo'),
  eye: L('Olhos', 'Eyes', 'Ojos'),
  wing: L('Asas', 'Wings', 'Alas'),
  body: L('Corpo', 'Body', 'Cuerpo'),
  bristle: L('Cerdas', 'Bristles', 'Cerdas'),
};

export const VALUE_NAME: Record<TraitKey, Record<string, LText>> = {
  sex: { female: L('♀ Fêmea', '♀ Female', '♀ Hembra'), male: L('♂ Macho', '♂ Male', '♂ Macho') },
  eye: {
    red: L('vermelhos', 'red', 'rojos'), white: L('brancos (w)', 'white (w)', 'blancos (w)'),
    sepia: L('sépia (se)', 'sepia (se)', 'sepia (se)'), cinnabar: L('cinábrio (cn)', 'cinnabar (cn)', 'cinabrio (cn)'),
  },
  wing: {
    wild: L('normais', 'normal', 'normales'), vestigial: L('vestigiais (vg)', 'vestigial (vg)', 'vestigiales (vg)'),
    curly: L('curvadas (Cy)', 'curly (Cy)', 'curvadas (Cy)'), dumpy: L('truncadas (dp)', 'dumpy (dp)', 'truncadas (dp)'),
  },
  body: {
    wild: L('castanho', 'tan', 'castaño'), yellow: L('amarelo (y)', 'yellow (y)', 'amarillo (y)'),
    ebony: L('ébano (e)', 'ebony (e)', 'ébano (e)'), black: L('preto (b)', 'black (b)', 'negro (b)'),
  },
  bristle: {
    wild: L('normais', 'normal', 'normales'), singed: L('retorcidas (sn)', 'singed (sn)', 'retorcidas (sn)'),
    stubble: L('curtas (Sb)', 'stubble (Sb)', 'cortas (Sb)'),
  },
};

export const GENE_NAME: Record<LocusId, LText> = {
  y: L('yellow — corpo amarelo', 'yellow — yellow body', 'yellow — cuerpo amarillo'),
  w: L('white — olhos brancos', 'white — white eyes', 'white — ojos blancos'),
  sn: L('singed — cerdas retorcidas', 'singed — twisted bristles', 'singed — cerdas retorcidas'),
  dp: L('dumpy — asas truncadas', 'dumpy — truncated wings', 'dumpy — alas truncadas'),
  Cy: L('Curly (CyO) — asas curvadas, letal em homozigose', 'Curly (CyO) — curled wings, homozygous lethal', 'Curly (CyO) — alas curvadas, letal en homocigosis'),
  b: L('black — corpo preto', 'black — black body', 'black — cuerpo negro'),
  cn: L('cinnabar — olhos cor de cinábrio', 'cinnabar — bright red eyes', 'cinnabar — ojos color cinabrio'),
  vg: L('vestigial — asas atrofiadas', 'vestigial — shrunken wings', 'vestigial — alas atrofiadas'),
  se: L('sepia — olhos marrom-escuros', 'sepia — dark brown eyes', 'sepia — ojos marrón oscuro'),
  Sb: L('Stubble (TM3) — cerdas curtas, letal em homozigose', 'Stubble (TM3) — short bristles, homozygous lethal', 'Stubble (TM3) — cerdas cortas, letal en homocigosis'),
  e: L('ebony — corpo ébano', 'ebony — ebony body', 'ebony — cuerpo ébano'),
};

export function valueName(t: TraitKey, v: string, lang: Lang) {
  return VALUE_NAME[t][v]?.[lang] ?? v;
}

/** Rótulo de uma classe a partir dos caracteres escolhidos. */
export function classLabel(key: string, traits: TraitKey[], lang: Lang): string {
  const vals = key.split('|');
  return traits.map((t, i) => {
    const v = vals[i];
    if (t === 'sex') return VALUE_NAME.sex[v][lang].split(' ')[0];
    return VALUE_NAME[t][v]?.[lang] ?? v;
  }).join(' · ');
}

export function phenoLabel(ph: Phenotype, lang: Lang, traits: TraitKey[] = ['sex', 'eye', 'wing', 'body', 'bristle']): string {
  const sex = traits.includes('sex') ? VALUE_NAME.sex[ph.sex][lang].split(' ')[0] : '';
  const muts: string[] = [];
  for (const t of traits) {
    if (t === 'sex') continue;
    const v = ph[t];
    if (v === 'wild' || v === 'red') continue;
    muts.push(VALUE_NAME[t][v][lang]);
  }
  const wildWord = { pt: 'selvagem', en: 'wild type', es: 'silvestre' }[lang];
  return [sex, muts.length ? muts.join(' · ') : wildWord].filter(Boolean).join(' ');
}

export const STAGE_NAME: Record<string, LText> = {
  eggs: L('Ovos', 'Eggs', 'Huevos'),
  larvae: L('Larvas', 'Larvae', 'Larvas'),
  wandering: L('Larvas errantes', 'Wandering larvae', 'Larvas errantes'),
  pupae: L('Pupas', 'Pupae', 'Pupas'),
  eclosion: L('Eclosão', 'Eclosion', 'Eclosión'),
  mold: L('Mofado', 'Moldy', 'Enmohecido'),
};
