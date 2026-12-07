import React, { useState } from 'react';
import { useGame } from '../game/store';
import { LOCI } from '../genetics/model';
import { STOCKS, stockPheno } from '../genetics/strains';
import { Fly } from './Fly';
import { GENE_NAME } from '../i18n/labels';
import type { Phenotype } from '../genetics/model';

const WT = (sex: 'female' | 'male'): Phenotype => ({ sex, eye: 'red', wing: 'wild', body: 'wild', bristle: 'wild' });

export function Guide() {
  const { s, a } = useGame();
  const T = a.T;
  const [tab, setTab] = useState<'cycle' | 'sex' | 'atlas' | 'chi' | 'rec' | 'bench'>('cycle');
  const tabs: [typeof tab, string][] = [
    ['cycle', T('Ciclo de vida', 'Life cycle', 'Ciclo de vida')],
    ['sex', T('Machos e fêmeas', 'Males and females', 'Machos y hembras')],
    ['atlas', T('Atlas de mutantes', 'Mutant atlas', 'Atlas de mutantes')],
    ['bench', T('Protocolos de bancada', 'Bench protocols', 'Protocolos de mesada')],
    ['chi', T('Teste de χ²', 'χ² test', 'Prueba de χ²')],
    ['rec', T('Ligação e mapas', 'Linkage and maps', 'Ligamiento y mapas')],
  ];
  return (
    <>
      <div className="page-h"><div><h1>{T('Guia', 'Guide', 'Guía')}</h1><p>{T('Tudo o que você precisa para trabalhar com moscas como um geneticista.', 'Everything you need to work with flies like a geneticist.', 'Todo lo que necesitas para trabajar con moscas como un genetista.')}</p></div></div>
      <div className="tabs" style={{ marginBottom: '1rem' }}>
        {tabs.map(([k, l]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === 'cycle' && (
        <div className="stack">
          <div className="lifecycle">
            {[
              [T('Ovo', 'Egg', 'Huevo'), T('dia 0–1', 'day 0–1', 'día 0–1'), T('Postos na superfície do meio. Dois filamentos respiratórios.', 'Laid on the food surface. Two respiratory filaments.', 'Puestos en la superficie del medio. Dos filamentos respiratorios.')],
              [T('Larva (L1–L3)', 'Larva (L1–L3)', 'Larva (L1–L3)'), T('dia 1–5', 'day 1–5', 'día 1–5'), T('Comem sem parar e cavam o meio; mudam duas vezes.', 'Eat non-stop and dig through the food; molt twice.', 'Comen sin parar y excavan el medio; mudan dos veces.')],
              [T('Larva errante', 'Wandering larva', 'Larva errante'), T('dia 5–6,5', 'day 5–6.5', 'día 5–6,5'), T('Sobem pelo vidro procurando um lugar seco.', 'Climb the glass looking for a dry spot.', 'Suben por el vidrio buscando un lugar seco.')],
              [T('Pupa', 'Pupa', 'Pupa'), T('dia 6,5–9', 'day 6.5–9', 'día 6,5–9'), T('Metamorfose. Hora de RETIRAR OS PAIS.', 'Metamorphosis. Time to REMOVE THE PARENTS.', 'Metamorfosis. Momento de RETIRAR LOS PADRES.')],
              [T('Adulto', 'Adult', 'Adulto'), T('dia 9–13', 'day 9–13', 'día 9–13'), T('Eclodem pálidos; fêmeas só aceitam machos após ~8 h.', 'Eclose pale; females accept males only after ~8 h.', 'Emergen pálidos; las hembras aceptan machos solo tras ~8 h.')],
            ].map(([t, d, x], i) => (
              <div key={i} className="card"><div className="outl" style={{ fontSize: '2rem', lineHeight: 1 }}>{i + 1}</div><h3>{t}</h3><span className="chip">{d}</span><p className="small">{x}</p></div>
            ))}
          </div>
          <div className="alert info">{T('A 25 °C o ciclo leva ~10 dias; a 18 °C, quase o dobro (~19 dias). Use 18 °C para "pausar" um estoque. Depois de ~30 dias o tubo mofa.', 'At 25 °C the cycle takes ~10 days; at 18 °C almost twice as long (~19 days). Use 18 °C to "slow down" a stock. After ~30 days a vial goes moldy.', 'A 25 °C el ciclo dura ~10 días; a 18 °C casi el doble (~19 días). Usa 18 °C para "frenar" un stock. Tras ~30 días el tubo se enmohece.')}</div>
        </div>
      )}

      {tab === 'sex' && (
        <div className="grid g2">
          {(['female', 'male'] as const).map((sx) => (
            <div key={sx} className="card" style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '1rem', alignItems: 'center' }}>
              <Fly ph={WT(sx)} size={170} />
              <div>
                <h3>{sx === 'female' ? T('♀ Fêmea', '♀ Female', '♀ Hembra') : T('♂ Macho', '♂ Male', '♂ Macho')}</h3>
                <ul className="small">
                  {sx === 'female' ? <>
                    <li>{T('Maior, abdome alongado e pontudo', 'Larger, long pointed abdomen', 'Más grande, abdomen alargado y puntiagudo')}</li>
                    <li>{T('Listras escuras separadas até a ponta', 'Separate dark stripes to the tip', 'Rayas oscuras separadas hasta la punta')}</li>
                    <li>{T('Sem pentes sexuais', 'No sex combs', 'Sin peines sexuales')}</li>
                  </> : <>
                    <li>{T('Menor, abdome arredondado', 'Smaller, rounded abdomen', 'Más pequeño, abdomen redondeado')}</li>
                    <li>{T('Últimos segmentos fundidos e escuros', 'Last segments fused and dark', 'Últimos segmentos fusionados y oscuros')}</li>
                    <li>{T('Pentes sexuais: cerdas pretas nas patas da frente (o critério mais seguro)', 'Sex combs: black bristles on the front legs (the most reliable criterion)', 'Peines sexuales: cerdas negras en las patas delanteras (el criterio más seguro)')}</li>
                  </>}
                </ul>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'atlas' && (
        <div className="atlas">
          {STOCKS.filter((x) => x.muts.length === 1 || x.id === 'wt').map((st) => {
            const l = LOCI.find((q) => q.id === st.muts[0]);
            return (
              <div key={st.id} className="card">
                <Fly ph={stockPheno(st.id, 'female')} size={110} />
                <h3 className="mono">{st.symbol}</h3>
                <p className="small" style={{ margin: 0 }}>{l ? a.tl(GENE_NAME[l.id]) : T('Selvagem de referência', 'Wild-type reference', 'Silvestre de referencia')}</p>
                {l && <span className="chip">{T('cromossomo', 'chromosome', 'cromosoma')} {l.chrom} · {l.pos} cM · {l.dominant ? T('dominante', 'dominant', 'dominante') : T('recessivo', 'recessive', 'recesivo')}</span>}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'bench' && (
        <div className="grid g2">
          {[
            [T('Fêmeas virgens', 'Virgin females', 'Hembras vírgenes'), T('Fêmeas guardam esperma por dias. Para um cruzamento controlado, esvazie os adultos de um tubo e colete as fêmeas que eclodirem nas próximas 8 h (16 h a 18 °C): ainda não cruzaram. No modo básico, todas as fêmeas coletadas são virgens.', 'Females store sperm for days. For a controlled cross, clear the adults from a vial and collect the females that eclose in the next 8 h (16 h at 18 °C): they have not mated yet. In basic mode every collected female is a virgin.', 'Las hembras guardan esperma durante días. Para un cruzamiento controlado, vacía los adultos de un tubo y recoge las hembras que emerjan en las próximas 8 h (16 h a 18 °C): aún no se han cruzado. En el modo básico todas las hembras recogidas son vírgenes.')],
            [T('Retirar os pais', 'Removing the parents', 'Retirar los padres'), T('Quando as larvas viram pupas (≈ dia 7), retire os pais. Se ficarem, eles entram na contagem da F1 e podem cruzar com os filhos.', 'When larvae pupate (≈ day 7), remove the parents. If they stay, they get counted with the F1 and can mate with their offspring.', 'Cuando las larvas pupan (≈ día 7), retira los padres. Si se quedan, entran en el conteo de la F1 y pueden cruzarse con los hijos.')],
            [T('Anestesia com CO₂', 'CO₂ anesthesia', 'Anestesia con CO₂'), T('No modo avançado as moscas acordam em ~2,5 min e começam a fugir. Reanestesiar ajuda, mas exposição demais mata algumas.', 'In advanced mode flies wake up after ~2.5 min and start escaping. Re-anesthetizing helps, but too much exposure kills some.', 'En el modo avanzado las moscas despiertan en ~2,5 min y empiezan a escapar. Reanestesiar ayuda, pero demasiada exposición mata algunas.')],
            [T('Quantas moscas contar?', 'How many flies to count?', '¿Cuántas moscas contar?'), T('Quanto mais classes e quanto mais parecidas as hipóteses, mais moscas você precisa. Para 9:3:3:1, conte ≥ 150; para mapear genes próximos, ≥ 300.', 'The more classes and the closer the hypotheses, the more flies you need. For 9:3:3:1 count ≥ 150; to map close genes, ≥ 300.', 'Cuantas más clases y más parecidas las hipótesis, más moscas necesitas. Para 9:3:3:1 cuenta ≥ 150; para mapear genes cercanos, ≥ 300.')],
          ].map(([t, x], i) => <div key={i} className="card"><div className="card-h"><span className="dot" /><h3>{t}</h3></div><p className="small" style={{ margin: 0 }}>{x}</p></div>)}
        </div>
      )}

      {tab === 'chi' && (
        <div className="card stack">
          <h3>χ² = Σ (O − E)² / E</h3>
          <ol className="small">
            <li>{T('Formule H0: "os dados seguem a proporção X" (ex.: 3:1).', 'State H0: "the data follow ratio X" (e.g. 3:1).', 'Formula H0: "los datos siguen la proporción X" (p. ej., 3:1).')}</li>
            <li>{T('Calcule os esperados: E = total × fração de cada classe.', 'Compute expected values: E = total × fraction of each class.', 'Calcula los esperados: E = total × fracción de cada clase.')}</li>
            <li>{T('Some (O − E)²/E de todas as classes.', 'Add up (O − E)²/E over all classes.', 'Suma (O − E)²/E de todas las clases.')}</li>
            <li>{T('Graus de liberdade = nº de classes − 1.', 'Degrees of freedom = number of classes − 1.', 'Grados de libertad = n.º de clases − 1.')}</li>
            <li>{T('Se χ² < valor crítico (p ≥ 0,05), NÃO rejeitamos H0: os desvios podem ser acaso. Se χ² ≥ crítico, rejeitamos H0.', 'If χ² < critical value (p ≥ 0.05), we do NOT reject H0: deviations can be chance. If χ² ≥ critical, we reject H0.', 'Si χ² < valor crítico (p ≥ 0,05), NO rechazamos H0: las desviaciones pueden ser azar. Si χ² ≥ crítico, rechazamos H0.')}</li>
          </ol>
          <table className="tb" style={{ maxWidth: 420 }}><thead><tr><th>gl / df</th>{[1, 2, 3, 4, 5, 7].map((d) => <th key={d} className="num">{d}</th>)}</tr></thead>
            <tbody><tr><td>α = 0,05</td>{[3.84, 5.99, 7.81, 9.49, 11.07, 14.07].map((v) => <td key={v} className="num">{v}</td>)}</tr></tbody></table>
          <div className="alert info">{T('"Não rejeitar" não prova a hipótese — só diz que os dados são compatíveis com ela.', '"Not rejecting" does not prove the hypothesis — it only says the data are compatible with it.', '"No rechazar" no prueba la hipótesis — solo dice que los datos son compatibles con ella.')}</div>
        </div>
      )}

      {tab === 'rec' && (
        <div className="grid g2">
          <div className="card stack">
            <h3>{T('Frequência de recombinação', 'Recombination frequency', 'Frecuencia de recombinación')}</h3>
            <p className="small">{T('FR = recombinantes / total. 1% de recombinação = 1 centimorgan (cM). Genes a 50 cM ou mais parecem independentes.', 'RF = recombinants / total. 1% recombination = 1 centimorgan (cM). Genes 50 cM or more apart look independent.', 'FR = recombinantes / total. 1% de recombinación = 1 centimorgan (cM). Genes a 50 cM o más parecen independientes.')}</p>
            <p className="small">{T('Em Drosophila, só as FÊMEAS fazem crossing-over. Por isso o cruzamento-teste usa a fêmea heterozigota × macho homozigoto recessivo.', 'In Drosophila only FEMALES cross over. That is why the testcross uses the heterozygous female × homozygous recessive male.', 'En Drosophila solo las HEMBRAS hacen crossing-over. Por eso el cruzamiento de prueba usa la hembra heterocigota × macho homocigoto recesivo.')}</p>
            <p className="small">{T('No mapa de três pontos, as classes mais raras são os duplo-recombinantes: o gene que "troca sozinho" nelas é o do meio.', 'In a three-point map the rarest classes are the double recombinants: the gene that "switches alone" in them is the middle one.', 'En el mapa de tres puntos, las clases más raras son los dobles recombinantes: el gen que "cambia solo" en ellas es el del medio.')}</p>
            <p className="small">{T('Balanceadores (CyO, TM3) têm inversões que impedem recombinantes viáveis: servem para manter mutações "presas" em estoques.', 'Balancers (CyO, TM3) carry inversions that prevent viable recombinants: they keep mutations "locked" in stocks.', 'Los balanceadores (CyO, TM3) tienen inversiones que impiden recombinantes viables: sirven para mantener mutaciones "fijas" en los stocks.')}</p>
          </div>
          <div className="card">
            <h3>{T('Mapa usado no jogo', 'Map used in the game', 'Mapa usado en el juego')}</h3>
            {(['X', '2', '3'] as const).map((c) => {
              const ls = LOCI.filter((l) => l.chrom === c);
              const max = 75;
              return (
                <div key={c} style={{ margin: '1rem 0' }}>
                  <b>{T('Cromossomo', 'Chromosome', 'Cromosoma')} {c}</b>
                  <svg viewBox="0 0 320 46" width="100%" role="img" aria-label={`chr ${c}`}>
                    <rect x="10" y="20" width="300" height="8" rx="4" fill="#fff" stroke="#111" strokeWidth="2" />
                    {ls.map((l) => {
                      const x = 10 + (l.pos / max) * 300;
                      return <g key={l.id}><path d={`M${x} 16 v16`} stroke="#D50000" strokeWidth="2.5" /><text x={x} y="12" fontSize="10" textAnchor="middle" fontWeight="700">{l.id}</text><text x={x} y="44" fontSize="8" textAnchor="middle" fill="#5f5f5f">{l.pos}</text></g>;
                    })}
                  </svg>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
