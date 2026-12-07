/** Campanha de missões (básico e avançado). Os objetivos são verificados a partir do estado do jogo. */
import type { GameState, LText, Level, Vial } from './types';
import { eclosionStart } from './lab';

export interface Goal { text: LText; check: (s: GameState, id: string) => boolean }
export interface Quiz { q: LText; options: LText[]; correct: number; explain: LText }
export interface MysteryQ { kind: 'basic' | 'advanced' }

export interface Mission {
  id: string;
  level: Level;
  icon: string;
  title: LText;
  brief: LText;
  concept: LText;
  goals: Goal[];
  quiz?: Quiz;
  mystery?: MysteryQ;
  suggestTemp?: 25 | 18;
}

const L = (pt: string, en: string, es: string): LText => ({ pt, en, es });

// ---------------------------------------------------------------- consultas
const mv = (s: GameState, id: string) => s.vials.filter((v) => v.missionId === id);
const isStock = (src: Vial['momSrc'], stockId: string) => src.kind === 'stock' && src.stockId === stockId;
const crossed = (s: GameState, id: string, mom: string, dad: string) =>
  mv(s, id).some((v) => isStock(v.momSrc, mom) && isStock(v.dadSrc, dad));
const crossedEither = (s: GameState, id: string, a: string, b: string) =>
  crossed(s, id, a, b) || crossed(s, id, b, a);
const genVials = (s: GameState, id: string, gen: string) => mv(s, id).filter((v) => v.gen === gen);
const sortedN = (s: GameState, vialIds: string[]) =>
  s.sorts.filter((r) => vialIds.includes(r.vialId)).reduce((a, r) => a + r.total, 0);
const sortedInGen = (s: GameState, id: string, gen: string, n: number) =>
  sortedN(s, genVials(s, id, gen).map((v) => v.id)) >= n;
const parentsOnTime = (v: Vial) => v.parentsRemovedAt !== undefined && v.parentsRemovedAt <= eclosionStart(v);
const anyParentsOnTime = (s: GameState, id: string) => mv(s, id).some(parentsOnTime);
const chiOn = (s: GameState, id: string, gen: string, pred: (hyp: string, accepted: boolean, correctDecision: boolean) => boolean) => {
  const ids = genVials(s, id, gen).map((v) => v.id);
  return s.chis.some((c) => ids.includes(c.vialId) && pred(c.hypName, c.decision === 'accept', c.correctDecision));
};
const quizOk = (s: GameState, id: string) => !!s.missions[id]?.quizCorrect;
const mysteryAnswered = (s: GameState, id: string) => s.mysteries.some((m) => m.missionId === id && m.answered);
const rfNear = (s: GameState, id: string, a: string, b: string, tol: number) =>
  s.rfs.some((r) => mv(s, id).some((v) => v.id === r.vialId) &&
    ((r.pair[0] === a && r.pair[1] === b) || (r.pair[0] === b && r.pair[1] === a)) && Math.abs(r.rf - r.trueRf) <= tol);
const crossedFromGen = (s: GameState, id: string, gen: string) =>
  mv(s, id).some((v) => v.momSrc.kind === 'group' && v.dadSrc.kind === 'group' && v.momSrc.gen === gen && v.dadSrc.gen === gen);
const testcrossF1 = (s: GameState, id: string, stock: string) =>
  mv(s, id).some((v) => (v.momSrc.kind === 'group' && v.momSrc.gen === 'F1' && isStock(v.dadSrc, stock)));
const mysteryCrossed = (s: GameState, id: string) => mv(s, id).some((v) => v.momSrc.kind === 'mystery');

// ---------------------------------------------------------------- textos comuns
const G = {
  clear: L('Retire os pais antes de a prole eclodir', 'Remove the parents before the progeny ecloses', 'Retira los padres antes de que la progenie emerja'),
  quiz: L('Responda à pergunta de conclusão', 'Answer the conclusion question', 'Responde la pregunta de conclusión'),
};

export const MISSIONS: Mission[] = [
  // ============================================================ BÁSICO
  {
    id: 'b1', level: 'basic', icon: '1',
    title: L('Monoibridismo: asas vestigiais', 'Monohybrid cross: vestigial wings', 'Monohibridismo: alas vestigiales'),
    brief: L(
      'Uma mosca com asas atrofiadas apareceu na sala de estoques. Descubra como o caráter vestigial é herdado repetindo o raciocínio de Mendel: P → F1 → F2.',
      'A fly with shrunken wings showed up in the stock room. Find out how the vestigial trait is inherited by repeating Mendel\'s reasoning: P → F1 → F2.',
      'Una mosca con alas atrofiadas apareció en la sala de stocks. Descubre cómo se hereda el carácter vestigial repitiendo el razonamiento de Mendel: P → F1 → F2.'),
    concept: L('Dominância, segregação e a proporção 3:1', 'Dominance, segregation and the 3:1 ratio', 'Dominancia, segregación y la proporción 3:1'),
    goals: [
      { text: L('Cruze vg com selvagem (Canton-S)', 'Cross vg with wild type (Canton-S)', 'Cruza vg con silvestre (Canton-S)'), check: (s, id) => crossedEither(s, id, 'vg', 'wt') },
      { text: G.clear, check: anyParentsOnTime },
      { text: L('Trie pelo menos 30 moscas da F1', 'Sort at least 30 F1 flies', 'Clasifica al menos 30 moscas F1'), check: (s, id) => sortedInGen(s, id, 'F1', 30) },
      { text: L('Cruze fêmeas virgens F1 com machos F1', 'Cross virgin F1 females with F1 males', 'Cruza hembras vírgenes F1 con machos F1'), check: (s, id) => crossedFromGen(s, id, 'F1') },
      { text: L('Trie pelo menos 100 moscas da F2', 'Sort at least 100 F2 flies', 'Clasifica al menos 100 moscas F2'), check: (s, id) => sortedInGen(s, id, 'F2', 100) },
      { text: L('No caderno, teste a hipótese 3:1 com χ² e decida corretamente', 'In the notebook, test a 3:1 hypothesis with χ² and decide correctly', 'En el cuaderno, prueba la hipótesis 3:1 con χ² y decide correctamente'), check: (s, id) => chiOn(s, id, 'F2', (h, acc, ok) => h === '3:1' && acc && ok) },
      { text: G.quiz, check: quizOk },
    ],
    quiz: {
      q: L('Como o caráter vestigial é herdado?', 'How is the vestigial trait inherited?', '¿Cómo se hereda el carácter vestigial?'),
      options: [
        L('Autossômico recessivo', 'Autosomal recessive', 'Autosómico recesivo'),
        L('Autossômico dominante', 'Autosomal dominant', 'Autosómico dominante'),
        L('Ligado ao X recessivo', 'X-linked recessive', 'Ligado al X recesivo'),
      ],
      correct: 0,
      explain: L('A F1 é toda selvagem (vg é recessivo) e a F2 tem ≈ 3 selvagens : 1 vestigial nos dois sexos — herança autossômica.',
        'The F1 is all wild type (vg is recessive) and the F2 shows ≈ 3 wild : 1 vestigial in both sexes — autosomal inheritance.',
        'La F1 es toda silvestre (vg es recesivo) y la F2 muestra ≈ 3 silvestres : 1 vestigial en ambos sexos — herencia autosómica.'),
    },
  },
  {
    id: 'b2', level: 'basic', icon: '2',
    title: L('O experimento de Morgan', 'Morgan\'s experiment', 'El experimento de Morgan'),
    brief: L(
      'Em 1910, Thomas Hunt Morgan encontrou um macho de olhos brancos. Faça o cruzamento e o recíproco e compare machos e fêmeas da F1.',
      'In 1910 Thomas Hunt Morgan found a white-eyed male. Do the cross and its reciprocal, and compare F1 males and females.',
      'En 1910, Thomas Hunt Morgan encontró un macho de ojos blancos. Haz el cruzamiento y el recíproco y compara machos y hembras de la F1.'),
    concept: L('Herança ligada ao X e cruzamentos recíprocos', 'X-linked inheritance and reciprocal crosses', 'Herencia ligada al X y cruzamientos recíprocos'),
    goals: [
      { text: L('Cruze fêmea w (olhos brancos) × macho selvagem', 'Cross white-eyed (w) female × wild-type male', 'Cruza hembra w (ojos blancos) × macho silvestre'), check: (s, id) => crossed(s, id, 'w', 'wt') },
      { text: L('Faça o recíproco: fêmea selvagem × macho w', 'Do the reciprocal: wild-type female × w male', 'Haz el recíproco: hembra silvestre × macho w'), check: (s, id) => crossed(s, id, 'wt', 'w') },
      { text: G.clear, check: anyParentsOnTime },
      { text: L('Trie ≥ 30 moscas de cada F1, separando os sexos', 'Sort ≥ 30 flies from each F1, separating the sexes', 'Clasifica ≥ 30 moscas de cada F1, separando los sexos'),
        check: (s, id) => mv(s, id).filter((v) => v.gen === 'F1').filter((v) => sortedN(s, [v.id]) >= 30).length >= 2 },
      { text: G.quiz, check: quizOk },
    ],
    quiz: {
      q: L('Por que o resultado da F1 depende do sentido do cruzamento?', 'Why does the F1 result depend on the direction of the cross?', '¿Por qué el resultado de la F1 depende del sentido del cruzamiento?'),
      options: [
        L('O gene white está no cromossomo X, e os machos (XY) têm só uma cópia', 'The white gene is on the X chromosome, and males (XY) have only one copy', 'El gen white está en el cromosoma X y los machos (XY) tienen solo una copia'),
        L('As fêmeas são mais sensíveis à mutação', 'Females are more sensitive to the mutation', 'Las hembras son más sensibles a la mutación'),
        L('O gene white é dominante nos machos', 'The white gene is dominant in males', 'El gen white es dominante en los machos'),
      ],
      correct: 0,
      explain: L('w/w ♀ × +/Y ♂ dá fêmeas vermelhas (w/+) e machos brancos (w/Y): o filho recebe o X da mãe. No recíproco, toda a F1 é vermelha.',
        'w/w ♀ × +/Y ♂ gives red females (w/+) and white males (w/Y): sons get their X from the mother. In the reciprocal, the whole F1 is red.',
        'w/w ♀ × +/Y ♂ da hembras rojas (w/+) y machos blancos (w/Y): el hijo recibe el X de la madre. En el recíproco, toda la F1 es roja.'),
    },
  },
  {
    id: 'b3', level: 'basic', icon: '3',
    title: L('Diibridismo: vestigial e ebony', 'Dihybrid cross: vestigial and ebony', 'Dihibridismo: vestigial y ebony'),
    brief: L(
      'Dois genes em cromossomos diferentes: vg (cromossomo 2) e e (cromossomo 3). Eles se separam de forma independente? Teste a proporção clássica.',
      'Two genes on different chromosomes: vg (chromosome 2) and e (chromosome 3). Do they assort independently? Test the classic ratio.',
      'Dos genes en cromosomas distintos: vg (cromosoma 2) y e (cromosoma 3). ¿Se separan de forma independiente? Pon a prueba la proporción clásica.'),
    concept: L('Segregação independente e 9:3:3:1', 'Independent assortment and 9:3:3:1', 'Segregación independiente y 9:3:3:1'),
    goals: [
      { text: L('Cruze vg ; e com selvagem', 'Cross vg ; e with wild type', 'Cruza vg ; e con silvestre'), check: (s, id) => crossedEither(s, id, 'vge', 'wt') },
      { text: G.clear, check: anyParentsOnTime },
      { text: L('Cruze F1 × F1', 'Cross F1 × F1', 'Cruza F1 × F1'), check: (s, id) => crossedFromGen(s, id, 'F1') },
      { text: L('Trie ≥ 150 moscas da F2', 'Sort ≥ 150 F2 flies', 'Clasifica ≥ 150 moscas F2'), check: (s, id) => sortedInGen(s, id, 'F2', 150) },
      { text: L('Teste 9:3:3:1 com χ² e decida corretamente', 'Test 9:3:3:1 with χ² and decide correctly', 'Prueba 9:3:3:1 con χ² y decide correctamente'), check: (s, id) => chiOn(s, id, 'F2', (h, acc, ok) => h === '9:3:3:1' && acc && ok) },
      { text: G.quiz, check: quizOk },
    ],
    quiz: {
      q: L('O que a proporção 9:3:3:1 indica sobre vg e e?', 'What does the 9:3:3:1 ratio tell you about vg and e?', '¿Qué indica la proporción 9:3:3:1 sobre vg y e?'),
      options: [
        L('Segregam de forma independente (estão em cromossomos diferentes)', 'They assort independently (they are on different chromosomes)', 'Segregan de forma independiente (están en cromosomas distintos)'),
        L('Estão ligados no mesmo cromossomo', 'They are linked on the same chromosome', 'Están ligados en el mismo cromosoma'),
        L('Um é epistático sobre o outro', 'One is epistatic to the other', 'Uno es epistático sobre el otro'),
      ],
      correct: 0,
      explain: L('9:3:3:1 = (3:1) × (3:1): cada gene segrega 3:1 e as combinações aparecem ao acaso.',
        '9:3:3:1 = (3:1) × (3:1): each gene segregates 3:1 and combinations appear at random.',
        '9:3:3:1 = (3:1) × (3:1): cada gen segrega 3:1 y las combinaciones aparecen al azar.'),
    },
  },
  {
    id: 'b4', level: 'basic', icon: '4',
    title: L('O mistério do Curly', 'The Curly puzzle', 'El misterio de Curly'),
    brief: L(
      'O estoque CyO nunca fica "puro": sempre nascem moscas de asa normal. Cruze Curly × Curly e descubra por quê.',
      'The CyO stock never breeds true: normal-winged flies always appear. Cross Curly × Curly and find out why.',
      'El stock CyO nunca es "puro": siempre nacen moscas de ala normal. Cruza Curly × Curly y descubre por qué.'),
    concept: L('Alelo letal recessivo e a proporção 2:1', 'Recessive lethal allele and the 2:1 ratio', 'Alelo letal recesivo y la proporción 2:1'),
    goals: [
      { text: L('Cruze CyO × CyO', 'Cross CyO × CyO', 'Cruza CyO × CyO'), check: (s, id) => crossed(s, id, 'Cy', 'Cy') },
      { text: G.clear, check: anyParentsOnTime },
      { text: L('Trie ≥ 150 moscas da F1 (com poucas moscas o χ² não distingue 3:1 de 2:1)', 'Sort ≥ 150 F1 flies (with few flies χ² cannot tell 3:1 from 2:1)', 'Clasifica ≥ 150 moscas F1 (con pocas moscas el χ² no distingue 3:1 de 2:1)'), check: (s, id) => sortedInGen(s, id, 'F1', 150) },
      { text: L('Teste 3:1 e 2:1 com χ²: qual hipótese é aceita?', 'Test 3:1 and 2:1 with χ²: which one is accepted?', 'Prueba 3:1 y 2:1 con χ²: ¿cuál se acepta?'),
        check: (s, id) => chiOn(s, id, 'F1', (h, _a, ok) => h === '3:1' && ok) && chiOn(s, id, 'F1', (h, acc, ok) => h === '2:1' && acc && ok) },
      { text: G.quiz, check: quizOk },
    ],
    quiz: {
      q: L('Por que a proporção é 2 Curly : 1 normal?', 'Why is the ratio 2 Curly : 1 normal?', '¿Por qué la proporción es 2 Curly : 1 normal?'),
      options: [
        L('Os homozigotos Cy/Cy morrem antes de nascer', 'Cy/Cy homozygotes die before hatching', 'Los homocigotos Cy/Cy mueren antes de nacer'),
        L('Curly é recessivo', 'Curly is recessive', 'Curly es recesivo'),
        L('As moscas Curly não conseguem cruzar', 'Curly flies cannot mate', 'Las moscas Curly no pueden cruzarse'),
      ],
      correct: 0,
      explain: L('Cy é dominante para a asa, mas letal em dose dupla: dos 3/4 com Cy, 1/4 (Cy/Cy) morre, sobrando 2 Cy/+ : 1 +/+.',
        'Cy is dominant for the wing phenotype but lethal in two doses: of the 3/4 carrying Cy, 1/4 (Cy/Cy) dies, leaving 2 Cy/+ : 1 +/+.',
        'Cy es dominante para el ala, pero letal en dosis doble: de los 3/4 con Cy, 1/4 (Cy/Cy) muere y quedan 2 Cy/+ : 1 +/+.'),
    },
  },
  {
    id: 'b5', level: 'basic', icon: '?',
    title: L('A mosca misteriosa', 'The mystery fly', 'La mosca misteriosa'),
    brief: L(
      'Uma fêmea de aparência selvagem chegou sem etiqueta. Ela pode carregar alelos recessivos escondidos (vg e/ou w). Planeje cruzamentos-teste e descubra o genótipo.',
      'A wild-looking female arrived without a label. She may carry hidden recessive alleles (vg and/or w). Plan testcrosses and work out her genotype.',
      'Una hembra de aspecto silvestre llegó sin etiqueta. Puede portar alelos recesivos ocultos (vg y/o w). Planea cruzamientos de prueba y descubre su genotipo.'),
    concept: L('Cruzamento-teste com o homozigoto recessivo', 'Testcross with the homozygous recessive', 'Cruzamiento de prueba con el homocigoto recesivo'),
    mystery: { kind: 'basic' },
    goals: [
      { text: L('Cruze a misteriosa com um macho testador', 'Cross the mystery female with a tester male', 'Cruza la misteriosa con un macho probador'), check: mysteryCrossed },
      { text: L('Trie ≥ 40 moscas da prole', 'Sort ≥ 40 progeny', 'Clasifica ≥ 40 moscas de la progenie'), check: (s, id) => sortedN(s, mv(s, id).filter((v) => v.momSrc.kind === 'mystery').map((v) => v.id)) >= 40 },
      { text: L('Envie o genótipo no caderno', 'Submit the genotype in the notebook', 'Envía el genotipo en el cuaderno'), check: mysteryAnswered },
    ],
  },
  // ============================================================ AVANÇADO
  {
    id: 'a1', level: 'advanced', icon: '5',
    title: L('Epistasia: quando o branco esconde o sépia', 'Epistasis: when white hides sepia', 'Epistasia: cuando el blanco oculta el sepia'),
    brief: L(
      'white (no X) impede a deposição de pigmentos; sepia (cromossomo 3) altera a cor do pigmento vermelho. Cruze w × se, depois a F1 entre si, e explique as classes de olho da F2.',
      'white (on the X) blocks pigment deposition; sepia (chromosome 3) changes the red pigment. Cross w × se, intercross the F1 and explain the F2 eye classes.',
      'white (en el X) impide el depósito de pigmentos; sepia (cromosoma 3) altera el pigmento rojo. Cruza w × se, luego la F1 entre sí, y explica las clases de ojo de la F2.'),
    concept: L('Epistasia recessiva com um gene ligado ao X', 'Recessive epistasis with an X-linked gene', 'Epistasia recesiva con un gen ligado al X'),
    goals: [
      { text: L('Cruze fêmea w × macho se', 'Cross w female × se male', 'Cruza hembra w × macho se'), check: (s, id) => crossed(s, id, 'w', 'se') },
      { text: G.clear, check: anyParentsOnTime },
      { text: L('Cruze F1 × F1 com fêmeas virgens', 'Cross F1 × F1 using virgin females', 'Cruza F1 × F1 con hembras vírgenes'), check: (s, id) => mv(s, id).some((v) => v.gen === 'F2' && v.momVirgin) },
      { text: L('Trie ≥ 150 moscas da F2', 'Sort ≥ 150 F2 flies', 'Clasifica ≥ 150 moscas F2'), check: (s, id) => sortedInGen(s, id, 'F2', 150) },
      { text: L('Teste com χ² a hipótese de epistasia (olhos: 4 branco : 3 vermelho : 1 sépia)', 'Test the epistasis hypothesis with χ² (eyes: 4 white : 3 red : 1 sepia)', 'Prueba con χ² la hipótesis de epistasia (ojos: 4 blanco : 3 rojo : 1 sepia)'),
        check: (s, id) => chiOn(s, id, 'F2', (h, acc, ok) => h === '4:3:1' && acc && ok) },
      { text: G.quiz, check: quizOk },
    ],
    quiz: {
      q: L('Por que não existem moscas "brancas-sépia" na F2?', 'Why are there no "white-sepia" flies in the F2?', '¿Por qué no hay moscas "blancas-sepia" en la F2?'),
      options: [
        L('Sem white funcional não há pigmento para o sépia modificar', 'Without functional white there is no pigment for sepia to modify', 'Sin white funcional no hay pigmento que sepia pueda modificar'),
        L('O alelo se é letal com w', 'The se allele is lethal with w', 'El alelo se es letal con w'),
        L('w e se estão no mesmo cromossomo', 'w and se are on the same chromosome', 'w y se están en el mismo cromosoma'),
      ],
      correct: 0,
      explain: L('w é epistático: olhos w/w ou w/Y são brancos qualquer que seja o genótipo de sepia (3/4 × ... ⇒ 4:3:1 com w ligado ao X).',
        'w is epistatic: w/w or w/Y eyes are white whatever the sepia genotype (with w on the X this gives 4:3:1).',
        'w es epistático: los ojos w/w o w/Y son blancos sea cual sea el genotipo de sepia (con w en el X da 4:3:1).'),
    },
  },
  {
    id: 'a2', level: 'advanced', icon: '6',
    title: L('Machos não recombinam', 'Males don\'t recombine', 'Los machos no recombinan'),
    brief: L(
      'b e vg estão no cromossomo 2. Faça um cruzamento-teste com MACHOS F1 heterozigotos e veja o que acontece com as classes recombinantes.',
      'b and vg are on chromosome 2. Testcross heterozygous F1 MALES and see what happens to the recombinant classes.',
      'b y vg están en el cromosoma 2. Haz un cruzamiento de prueba con MACHOS F1 heterocigotos y observa qué pasa con las clases recombinantes.'),
    concept: L('Ausência de crossing-over na meiose masculina de Drosophila', 'No crossing-over in Drosophila male meiosis', 'Ausencia de crossing-over en la meiosis masculina de Drosophila'),
    goals: [
      { text: L('Cruze b vg com selvagem', 'Cross b vg with wild type', 'Cruza b vg con silvestre'), check: (s, id) => crossedEither(s, id, 'bvg', 'wt') },
      { text: G.clear, check: anyParentsOnTime },
      { text: L('Cruze fêmeas b vg (estoque) × machos F1', 'Cross b vg females (stock) × F1 males', 'Cruza hembras b vg (stock) × machos F1'),
        check: (s, id) => mv(s, id).some((v) => isStock(v.momSrc, 'bvg') && v.dadSrc.kind === 'group' && v.dadSrc.gen === 'F1') },
      { text: L('Trie ≥ 80 moscas desse cruzamento-teste', 'Sort ≥ 80 flies from that testcross', 'Clasifica ≥ 80 moscas de ese cruzamiento de prueba'),
        check: (s, id) => sortedN(s, mv(s, id).filter((v) => isStock(v.momSrc, 'bvg') && v.dadSrc.kind === 'group').map((v) => v.id)) >= 80 },
      { text: G.quiz, check: quizOk },
    ],
    quiz: {
      q: L('Por que só aparecem as classes parentais (b vg e selvagem)?', 'Why do only the parental classes (b vg and wild type) appear?', '¿Por qué solo aparecen las clases parentales (b vg y silvestre)?'),
      options: [
        L('Em Drosophila, não há crossing-over na meiose dos machos', 'In Drosophila there is no crossing-over in male meiosis', 'En Drosophila no hay crossing-over en la meiosis de los machos'),
        L('b e vg estão em cromossomos diferentes', 'b and vg are on different chromosomes', 'b y vg están en cromosomas distintos'),
        L('Os recombinantes são letais', 'Recombinants are lethal', 'Los recombinantes son letales'),
      ],
      correct: 0,
      explain: L('Machos de Drosophila não fazem crossing-over: um macho b vg / + + só produz gametas b vg e + +. Por isso mapeamos usando fêmeas heterozigotas.',
        'Drosophila males do not cross over: a b vg / + + male only makes b vg and + + gametes. That is why we map using heterozygous females.',
        'Los machos de Drosophila no hacen crossing-over: un macho b vg / + + solo produce gametos b vg y + +. Por eso mapeamos con hembras heterocigotas.'),
    },
  },
  {
    id: 'a3', level: 'advanced', icon: '7',
    title: L('Mapa de três pontos: b – cn – vg', 'Three-point map: b – cn – vg', 'Mapa de tres puntos: b – cn – vg'),
    brief: L(
      'O clássico da genética: monte o mapa de três genes do cromossomo 2 a partir de um cruzamento-teste de fêmeas triplo-heterozigotas.',
      'The genetics classic: build a three-gene map of chromosome 2 from a testcross of triple-heterozygous females.',
      'El clásico de la genética: arma el mapa de tres genes del cromosoma 2 a partir de un cruzamiento de prueba de hembras triple heterocigotas.'),
    concept: L('Frequência de recombinação, cM e ordem dos genes', 'Recombination frequency, cM and gene order', 'Frecuencia de recombinación, cM y orden de los genes'),
    goals: [
      { text: L('Cruze b cn vg com selvagem', 'Cross b cn vg with wild type', 'Cruza b cn vg con silvestre'), check: (s, id) => crossedEither(s, id, 'bcnvg', 'wt') },
      { text: G.clear, check: anyParentsOnTime },
      { text: L('Cruzamento-teste: fêmeas F1 virgens × machos b cn vg', 'Testcross: virgin F1 females × b cn vg males', 'Cruzamiento de prueba: hembras F1 vírgenes × machos b cn vg'), check: (s, id) => testcrossF1(s, id, 'bcnvg') },
      { text: L('Trie ≥ 300 moscas do cruzamento-teste', 'Sort ≥ 300 testcross flies', 'Clasifica ≥ 300 moscas del cruzamiento de prueba'), check: (s, id) => sortedInGen(s, id, 'RC', 300) },
      { text: L('Calcule a distância b–cn (± 3 cM)', 'Compute the b–cn distance (± 3 cM)', 'Calcula la distancia b–cn (± 3 cM)'), check: (s, id) => rfNear(s, id, 'b', 'cn', 3) },
      { text: L('Calcule a distância cn–vg (± 3 cM)', 'Compute the cn–vg distance (± 3 cM)', 'Calcula la distancia cn–vg (± 3 cM)'), check: (s, id) => rfNear(s, id, 'cn', 'vg', 3) },
      { text: G.quiz, check: quizOk },
    ],
    quiz: {
      q: L('Qual gene está no meio?', 'Which gene is in the middle?', '¿Qué gen está en el medio?'),
      options: [L('cn', 'cn', 'cn'), L('b', 'b', 'b'), L('vg', 'vg', 'vg')],
      correct: 0,
      explain: L('As classes mais raras (duplo-recombinantes) trocam só o alelo do meio: b + vg e + cn +. Logo, cn está entre b e vg.',
        'The rarest classes (double recombinants) swap only the middle allele: b + vg and + cn +. So cn lies between b and vg.',
        'Las clases más raras (dobles recombinantes) intercambian solo el alelo del medio: b + vg y + cn +. Por lo tanto, cn está entre b y vg.'),
    },
  },
  {
    id: 'a4', level: 'advanced', icon: '8',
    title: L('Ligação no X: y – w – sn', 'X linkage: y – w – sn', 'Ligamiento en el X: y – w – sn'),
    brief: L(
      'Três genes no cromossomo X. Como os machos recebem o X só da mãe, a prole masculina de uma fêmea heterozigota já mostra os gametas dela diretamente.',
      'Three genes on the X chromosome. Since sons get their X only from the mother, the male progeny of a heterozygous female directly reveal her gametes.',
      'Tres genes en el cromosoma X. Como los machos reciben el X solo de la madre, la progenie masculina de una hembra heterocigota revela directamente sus gametos.'),
    concept: L('Mapeamento no X usando a prole masculina', 'X mapping using male progeny', 'Mapeo en el X usando la progenie masculina'),
    goals: [
      { text: L('Cruze fêmea y w sn × macho selvagem', 'Cross y w sn female × wild-type male', 'Cruza hembra y w sn × macho silvestre'), check: (s, id) => crossed(s, id, 'ywsn', 'wt') },
      { text: G.clear, check: anyParentsOnTime },
      { text: L('Cruze fêmeas F1 virgens × machos F1', 'Cross virgin F1 females × F1 males', 'Cruza hembras F1 vírgenes × machos F1'), check: (s, id) => mv(s, id).some((v) => v.gen === 'F2' && v.momVirgin) },
      { text: L('Trie ≥ 250 moscas da F2', 'Sort ≥ 250 F2 flies', 'Clasifica ≥ 250 moscas F2'), check: (s, id) => sortedInGen(s, id, 'F2', 250) },
      { text: L('Calcule w–sn usando só os machos (± 4 cM)', 'Compute w–sn using males only (± 4 cM)', 'Calcula w–sn usando solo los machos (± 4 cM)'), check: (s, id) => rfNear(s, id, 'w', 'sn', 4) },
      { text: G.quiz, check: quizOk },
    ],
    quiz: {
      q: L('Por que usamos apenas os machos da F2 para medir a recombinação?', 'Why do we use only F2 males to measure recombination?', '¿Por qué usamos solo los machos de la F2 para medir la recombinación?'),
      options: [
        L('O X do macho vem só da mãe F1; nas fêmeas, o X paterno (selvagem) mascara as classes', 'A male\'s X comes only from the F1 mother; in females the paternal (wild-type) X masks the classes', 'El X del macho viene solo de la madre F1; en las hembras, el X paterno (silvestre) enmascara las clases'),
        L('As fêmeas não recombinam', 'Females don\'t recombine', 'Las hembras no recombinan'),
        L('Os machos são mais fáceis de contar', 'Males are easier to count', 'Los machos son más fáciles de contar'),
      ],
      correct: 0,
      explain: L('Cada macho F2 mostra diretamente um gameta da mãe F1. As fêmeas recebem um X selvagem do pai F1 e parecem todas selvagens.',
        'Each F2 male directly shows one gamete of the F1 mother. Females receive a wild-type X from the F1 father and all look wild type.',
        'Cada macho F2 muestra directamente un gameto de la madre F1. Las hembras reciben un X silvestre del padre F1 y parecen todas silvestres.'),
    },
  },
  {
    id: 'a5', level: 'advanced', icon: '?',
    title: L('Misteriosa: cis ou trans?', 'Mystery: cis or trans?', 'Misteriosa: ¿cis o trans?'),
    brief: L(
      'Uma fêmea selvagem é heterozigota para b e vg — mas em que fase? Faça o cruzamento-teste e descubra se os alelos mutantes estão no mesmo cromossomo (cis) ou em homólogos diferentes (trans).',
      'A wild-type female is heterozygous for b and vg — but in which phase? Testcross her and find out whether the mutant alleles are on the same chromosome (cis) or on different homologs (trans).',
      'Una hembra silvestre es heterocigota para b y vg, pero ¿en qué fase? Haz el cruzamiento de prueba y descubre si los alelos mutantes están en el mismo cromosoma (cis) o en homólogos distintos (trans).'),
    concept: L('Fase de ligação: classes parentais × recombinantes', 'Linkage phase: parental vs recombinant classes', 'Fase de ligamiento: clases parentales vs recombinantes'),
    mystery: { kind: 'advanced' },
    goals: [
      { text: L('Cruze a misteriosa × macho b vg', 'Cross the mystery female × b vg male', 'Cruza la misteriosa × macho b vg'),
        check: (s, id) => mv(s, id).some((v) => v.momSrc.kind === 'mystery' && isStock(v.dadSrc, 'bvg')) },
      { text: L('Trie ≥ 80 moscas da prole', 'Sort ≥ 80 progeny', 'Clasifica ≥ 80 moscas de la progenie'), check: (s, id) => sortedN(s, mv(s, id).filter((v) => v.momSrc.kind === 'mystery').map((v) => v.id)) >= 80 },
      { text: L('Envie a fase (cis/trans) no caderno', 'Submit the phase (cis/trans) in the notebook', 'Envía la fase (cis/trans) en el cuaderno'), check: mysteryAnswered },
    ],
  },
];

export const MISSION: Record<string, Mission> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export function missionStatus(s: GameState, id: string) {
  const m = MISSION[id];
  const goals = m.goals.map((g) => ({ text: g.text, done: g.check(s, id) }));
  return { goals, done: goals.every((g) => g.done), next: goals.find((g) => !g.done) };
}

/** Estrelas: 1 = concluída; +1 triagem ≥ 95% correta; +1 protocolo (pais retirados a tempo e fêmeas virgens). */
export function missionStars(s: GameState, id: string): { stars: number; accuracy: number; protocol: boolean } {
  const vs = s.vials.filter((v) => v.missionId === id);
  const sorts = s.sorts.filter((r) => vs.some((v) => v.id === r.vialId));
  const tot = sorts.reduce((a, r) => a + r.total, 0);
  const ok = sorts.reduce((a, r) => a + r.correct, 0);
  const accuracy = tot ? ok / tot : 0;
  const counted = vs.filter((v) => sorts.some((r) => r.vialId === v.id));
  const protocol = counted.length > 0 && counted.every((v) => parentsOnTime(v) && v.momVirgin);
  const myst = s.mysteries.find((x) => x.missionId === id);
  const solved = MISSION[id].mystery ? !!myst?.correct : true;
  let stars = missionStatus(s, id).done && solved ? 1 : 0;
  if (stars && accuracy >= 0.95) stars++;
  if (stars && protocol) stars++;
  return { stars, accuracy, protocol };
}
