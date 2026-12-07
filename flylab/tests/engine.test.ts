import { strainGenotype, phenotypeOf, genotypeLabel, wildType, Genotype } from '../src/genetics/model';
import { expectedClasses, offspring, seeded, sampleGamete } from '../src/genetics/engine';
import { chiSquarePValue, chiSquare } from '../src/genetics/stats';
let fails = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
const near = (a: number, b: number, tol = 0.005) => Math.abs(a - b) < tol;
const show = (cs: any[]) => cs.map((c) => `${c.key}=${(c.p * 100).toFixed(2)}%`).join('  ');

// χ² p-values
ok(near(chiSquarePValue(3.841, 1), 0.05, 0.001), 'p(3.841, df1)=0.05');
ok(near(chiSquarePValue(7.815, 3), 0.05, 0.001), 'p(7.815, df3)=0.05');
ok(near(chiSquarePValue(0, 2), 1), 'p(0)=1');

// Monohíbrido vg
const F1f = offspring(strainGenotype('female', ['vg']), strainGenotype('male', []))!;
ok(phenotypeOf(F1f).wing === 'wild', 'F1 vg/+ selvagem: ' + genotypeLabel(F1f));
const F1m: Genotype = { ...F1f, sex: 'male', X: [[], null] };
let cs = expectedClasses(F1f, F1m, ['wing']);
ok(near(cs[0].p, 0.75) && near(cs[1].p, 0.25), 'F2 vg 3:1  ' + show(cs));

// Morgan: w/w ♀ × +/Y ♂
cs = expectedClasses(strainGenotype('female', ['w']), strainGenotype('male', []), ['sex', 'eye']);
ok(cs.length === 2 && cs.every((c) => near(c.p, 0.5)) && !!cs.find((c) => c.key === 'male|white') && !!cs.find((c) => c.key === 'female|red'), 'Morgan criss-cross ' + show(cs));

// Diíbrido vg ; e  → 9:3:3:1
const dF = offspring(strainGenotype('female', ['vg', 'e']), strainGenotype('male', []), seeded(1))!;
const dM: Genotype = { ...dF, sex: 'male', X: [[], null] };
cs = expectedClasses(dF, dM, ['wing', 'body']);
ok(near(cs[0].p, 9 / 16) && near(cs[3].p, 1 / 16), 'diíbrido 9:3:3:1 ' + show(cs));

// Letal Cy: CyO/+ × CyO/+ → 2:1
cs = expectedClasses(strainGenotype('female', ['Cy']), strainGenotype('male', ['Cy']), ['wing']);
ok(near(cs[0].p, 2 / 3), 'Cy letal 2:1 ' + show(cs));

// Epistasia w > se : F2 de w/w ; se/se? usar w/+ ; se/+ fêmea × w/Y ; se/+ macho
const ef: Genotype = { sex: 'female', X: [['w'], []], c2: [[], []], c3: [['se'], []] };
const em: Genotype = { sex: 'male', X: [['w'], null], c2: [[], []], c3: [['se'], []] };
cs = expectedClasses(ef, em, ['eye']);
ok(near(cs.find((c) => c.key === 'white')!.p, 0.5), 'epistasia white mascara sepia ' + show(cs));

// Três pontos b cn vg: fêmea b cn vg / + + +  × macho b cn vg / b cn vg (cruzamento-teste)
const tf: Genotype = { sex: 'female', X: [[], []], c2: [['b', 'cn', 'vg'], []], c3: [[], []] };
const tm = strainGenotype('male', ['b', 'cn', 'vg']);
cs = expectedClasses(tf, tm, ['body', 'eye', 'wing']);
console.log('    ' + show(cs));
const rf = (pred: (k: string) => boolean) => cs.filter((c) => pred(c.key)).reduce((a, c) => a + c.p, 0);
// b–cn recombinantes: corpo e olho "trocados"
const bcn = rf((k) => { const [b, e] = k.split('|'); return (b === 'black') !== (e === 'cinnabar'); });
const cnvg = rf((k) => { const [, e, w] = k.split('|'); return (e === 'cinnabar') !== (w === 'vestigial'); });
ok(near(bcn, 0.09) && near(cnvg, 0.095), `RF b–cn=${(bcn * 100).toFixed(1)} cn–vg=${(cnvg * 100).toFixed(1)} cM`);

// Machos não recombinam
const mm: Genotype = { sex: 'male', X: [[], null], c2: [['b', 'vg'], []], c3: [[], []] };
cs = expectedClasses(strainGenotype('female', ['b', 'vg']), mm, ['body', 'wing']);
ok(cs.length === 2, 'machos não recombinam ' + show(cs));

// Balanceador suprime recombinação
const bal: Genotype = { sex: 'female', X: [[], []], c2: [['Cy'], ['b', 'vg']], c3: [[], []] };
cs = expectedClasses(bal, strainGenotype('male', ['b', 'vg']), ['body', 'wing']);
ok(cs.length === 2, 'CyO suprime crossing-over ' + show(cs));

// X: y w sn (y–w 1,5; w–sn 19,5)
const xf: Genotype = { sex: 'female', X: [['y', 'w', 'sn'], []], c2: [[], []], c3: [[], []] };
cs = expectedClasses(xf, wildType('male'), ['sex', 'eye', 'body', 'bristle']);
const males = cs.filter((c) => c.key.startsWith('male'));
const ywR = males.filter((c) => (c.key.includes('yellow')) !== (c.key.includes('white'))).reduce((a, c) => a + c.p, 0) * 2;
ok(near(ywR, 0.015, 0.002), `RF y–w nos machos = ${(ywR * 100).toFixed(2)}%`);

// Amostragem converge
const rng = seeded(42);
let n = 0, rec = 0;
for (let i = 0; i < 20000; i++) { const g = sampleGamete(tf, rng); const b = g.c2.includes('b'), c = g.c2.includes('cn'); if (b !== c) rec++; n++; }
ok(near(rec / n, 0.09, 0.01), `amostragem b–cn ${(100 * rec / n).toFixed(1)}%`);

const r = chiSquare([290, 110], [3, 1]);
ok(near(r.chi2, 1.333, 0.01), `χ²(290:110 vs 3:1)=${r.chi2.toFixed(3)} p=${r.p.toFixed(3)}`);
console.log(fails ? `${fails} FALHAS` : 'TUDO OK');
process.exit(fails ? 1 : 0);
