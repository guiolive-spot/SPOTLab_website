import type { Genotype, Phenotype, TraitKey } from '../genetics/model';

export type Lang = 'pt' | 'en' | 'es';
export type Level = 'basic' | 'advanced';
export type LText = Record<Lang, string>;

export interface FlyInd {
  id: string;
  g: Genotype;
  ph: Phenotype;
  /** hora (relógio do jogo) da eclosão; pais têm valor negativo */
  ecl: number;
  isParent?: boolean;
  /** fêmea já fecundada: genótipo do macho cujo esperma está guardado */
  sperm?: Genotype;
}

export type Source =
  | { kind: 'stock'; stockId: string }
  | { kind: 'mystery'; mysteryId: string }
  | { kind: 'group'; groupId: string; fromVial: string; gen: string; classKey: string };

export interface Vial {
  id: string;
  label: string;            // ex.: "T3"
  missionId?: string;
  createdAt: number;        // hora
  temp: 25 | 18;
  mothers: FlyInd[];
  fathers: FlyInd[];
  momSrc: Source;
  dadSrc: Source;
  momVirgin: boolean;
  gen: string;              // geração da prole: F1, F2, RC...
  parentsRemovedAt?: number;
  offspring: FlyInd[];      // prole (todas, já com hora de eclosão)
  removed: string[];        // ids de moscas já retiradas do tubo
  clearedAt?: number;       // última vez que os adultos foram esvaziados
  discarded?: boolean;
  traits: TraitKey[];       // caracteres em estudo (básico)
}

export interface SortRecord {
  id: string;
  vialId: string;
  at: number;
  traits: TraitKey[];
  /** contagem pela classificação do aluno */
  counts: Record<string, number>;
  correct: number;
  total: number;
  parentsIncluded: number;
}

export interface Group {
  id: string;
  label: string;
  fromVial: string;
  gen: string;
  createdAt: number;
  flies: FlyInd[];
}

export interface ChiEntry {
  id: string;
  vialId: string;
  at: number;
  weights: Record<string, number>;
  chi2: number; df: number; p: number;
  decision: 'accept' | 'reject';
  correctDecision: boolean;
  hypName: string;
}

export interface RfEntry {
  id: string;
  vialId: string;
  pair: [string, string];  // loci
  rf: number;              // %
  trueRf: number;
  at: number;
}

export interface Mystery {
  id: string;
  missionId: string;
  g: Genotype;
  answered?: boolean;
  correct?: boolean;
}

export interface MissionProgress {
  started: boolean;
  done: boolean;
  stars: number;
  quizCorrect?: boolean;
  answer?: Record<string, string>;
}

export interface GameState {
  version: 2;
  lang: Lang;
  level: Level;
  sound: boolean;
  clock: number;            // horas
  speed: number;            // horas de jogo por segundo
  running: boolean;
  vials: Vial[];
  groups: Group[];
  sorts: SortRecord[];
  chis: ChiEntry[];
  rfs: RfEntry[];
  mysteries: Mystery[];
  activeMission?: string;
  missions: Record<string, MissionProgress>;
  nextVialNo: number;
  log: { at: number; text: LText; kind: 'info' | 'warn' | 'good' }[];
  session?: SortSession;
  seenIntro: boolean;
}

export interface PadFly {
  id: string;
  x: number; y: number; rot: number;
  cls?: string;              // classe atribuída pelo aluno (chave de fenótipo)
}

export interface SortSession {
  vialId: string;
  flies: PadFly[];
  traits: TraitKey[];
  startedAt: number;         // ms reais
  wakeAt: number | null;     // ms reais em que acordam (avançado)
  reanesth: number;
  dead: string[];
}
