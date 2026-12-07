import { LocusId, Sex, strainGenotype, phenotypeOf, Genotype } from './model';

export interface Stock {
  id: string;
  muts: LocusId[];
  symbol: string;       // notação do estoque
  bloomington?: string; // referência real aproximada (opcional)
}

/** Estoques do "centro de estoques" do laboratório. */
export const STOCKS: Stock[] = [
  { id: 'wt', muts: [], symbol: 'Canton-S (+)' },
  { id: 'w', muts: ['w'], symbol: 'w' },
  { id: 'y', muts: ['y'], symbol: 'y' },
  { id: 'sn', muts: ['sn'], symbol: 'sn' },
  { id: 'ywsn', muts: ['y', 'w', 'sn'], symbol: 'y w sn' },
  { id: 'vg', muts: ['vg'], symbol: 'vg' },
  { id: 'dp', muts: ['dp'], symbol: 'dp' },
  { id: 'b', muts: ['b'], symbol: 'b' },
  { id: 'cn', muts: ['cn'], symbol: 'cn' },
  { id: 'bvg', muts: ['b', 'vg'], symbol: 'b vg' },
  { id: 'bcnvg', muts: ['b', 'cn', 'vg'], symbol: 'b cn vg' },
  { id: 'e', muts: ['e'], symbol: 'e' },
  { id: 'se', muts: ['se'], symbol: 'se' },
  { id: 'vge', muts: ['vg', 'e'], symbol: 'vg ; e' },
  { id: 'Cy', muts: ['Cy'], symbol: 'CyO / +' },
  { id: 'Sb', muts: ['Sb'], symbol: 'TM3, Sb / +' },
];

export const STOCK: Record<string, Stock> = Object.fromEntries(STOCKS.map((s) => [s.id, s]));

export function stockGenotype(stockId: string, sex: Sex): Genotype {
  return strainGenotype(sex, STOCK[stockId].muts);
}

export function stockPheno(stockId: string, sex: Sex) {
  return phenotypeOf(stockGenotype(stockId, sex));
}
