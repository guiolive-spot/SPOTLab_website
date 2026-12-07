import React, { useMemo, useState } from 'react';
import { useGame } from '../game/store';
import type { SortRecord, Vial } from '../game/types';
import { CHROM_LOCI, Genotype, LOCUS, LocusId, TRAITS, TraitKey, phenotypeOf, wildType, isLethal } from '../genetics/model';
import { expectedClasses, fertilize, punnettGametes } from '../genetics/engine';
import { chiSquare } from '../genetics/stats';
import { classLabel, TRAIT_NAME, GENE_NAME, phenoLabel } from '../i18n/labels';
import { LOCUS_TRAIT, sourceLabel } from '../game/lab';
import { MISSION } from '../game/missions';
import { Fly } from './Fly';

// ---------------------------------------------------------------- utilidades
function rekey(recs: SortRecord[], traits: TraitKey[], sexFilter?: 'male' | 'female') {
  const out = new Map<string, number>();
  for (const r of recs) {
    for (const [k, n] of Object.entries(r.counts)) {
      const vals = k.split('|');
      const get = (t: TraitKey) => vals[r.traits.indexOf(t)];
      if (sexFilter && get('sex') !== sexFilter) continue;
      const nk = traits.map(get).join('|');
      out.set(nk, (out.get(nk) ?? 0) + n);
    }
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]);
}

/** Nome canônico da hipótese: pesos em ordem decrescente reduzidos a inteiros (ex.: "9:3:3:1"). */
export function ratioName(ws: number[]): string {
  const w = ws.filter((x) => x > 0).sort((a, b) => b - a);
  if (!w.length) return '';
  const min = Math.min(...w);
  for (let m = 1; m <= 16; m++) {
    const r = w.map((x) => (x / min) * m);
    if (r.every((x) => Math.abs(x - Math.round(x)) < 0.02)) return r.map((x) => Math.round(x)).join(':');
  }
  return 'custom';
}

const PRESETS = ['1:1', '3:1', '2:1', '1:2:1', '1:1:1:1', '9:3:3:1', '4:3:1', '9:3:4', '9:7'];

function lociInPlay(v: Vial): LocusId[] {
  const s = new Set<LocusId>();
  for (const f of [...v.mothers, ...v.fathers]) for (const h of [f.g.X[0], f.g.X[1] ?? [], f.g.c2[0], f.g.c2[1], f.g.c3[0], f.g.c3[1]]) h.forEach((l) => s.add(l));
  return [...s];
}

// ---------------------------------------------------------------- tela
export function Notebook({ goLab }: { goLab: () => void }) {
  const { s, a } = useGame();
  const T = a.T;
  const counted = s.vials.filter((v) => s.sorts.some((r) => r.vialId === v.id));
  const [vialId, setVialId] = useState<string | null>(null);
  const vial = counted.find((v) => v.id === vialId) ?? counted[counted.length - 1];
  const mission = s.activeMission ? MISSION[s.activeMission] : undefined;
  const mystery = mission?.mystery ? s.mysteries.find((m) => m.missionId === mission.id && !m.answered) : undefined;

  return (
    <>
      <div className="page-h">
        <div><h1>{T('Caderno', 'Notebook', 'Cuaderno')}</h1>
          <p>{T('Some as suas contagens, formule a hipótese, faça o teste de χ² e decida. No avançado, calcule frequências de recombinação.', 'Pool your counts, state a hypothesis, run the χ² test and decide. In advanced mode, compute recombination frequencies.', 'Suma tus conteos, formula la hipótesis, haz la prueba de χ² y decide. En avanzado, calcula frecuencias de recombinación.')}</p></div>
        <span className="spacer" />
        {counted.length > 0 && (
          <label className="row">{T('Tubo', 'Vial', 'Tubo')}:
            <select value={vial?.id} onChange={(e) => setVialId(e.target.value)}>
              {counted.map((v) => <option key={v.id} value={v.id}>{v.label} · {v.gen} · ♀ {sourceLabel(v.momSrc, s.lang, s)} × ♂ {sourceLabel(v.dadSrc, s.lang, s)}</option>)}
            </select>
          </label>
        )}
      </div>
      {mystery && <MysteryForm missionId={mission!.id} />}
      {!vial ? (
        <div className="card"><p>{T('Ainda não há contagens. Trie um tubo na lupa primeiro.', 'No counts yet. Sort a vial under the microscope first.', 'Todavía no hay conteos. Clasifica un tubo en la lupa primero.')}</p><button className="bt primary" onClick={goLab}>{T('Ir para a bancada', 'Go to the bench', 'Ir a la mesada')}</button></div>
      ) : <VialAnalysis key={vial.id} v={vial} />}
      <PunnettTool />
    </>
  );
}

function VialAnalysis({ v }: { v: Vial }) {
  const { s, a } = useGame();
  const T = a.T;
  const recs = s.sorts.filter((r) => r.vialId === v.id);
  const avail = TRAITS.filter((t) => recs.every((r) => r.traits.includes(t)));
  const all = rekey(recs, avail);
  const varying = avail.filter((t) => new Set(all.map(([k]) => k.split('|')[avail.indexOf(t)])).size > 1);
  const [groupBy, setGroupBy] = useState<TraitKey[]>(varying.filter((t) => t !== 'sex').length ? varying.filter((t) => t !== 'sex') : varying);
  const traits = TRAITS.filter((t) => groupBy.includes(t));
  const rows = rekey(recs, traits);
  const total = rows.reduce((x, [, n]) => x + n, 0);
  const [w, setW] = useState<Record<string, number>>({});
  const [res, setRes] = useState<ReturnType<typeof chiSquare> | null>(null);
  const [feedback, setFeedback] = useState<null | { ok: boolean; text: string }>(null);
  const weights = rows.map(([k]) => w[k] ?? 0);
  const hyp = ratioName(weights);
  const acc = recs.reduce((x, r) => x + r.correct, 0) / Math.max(1, recs.reduce((x, r) => x + r.total, 0));
  const parentsIn = recs.reduce((x, r) => x + r.parentsIncluded, 0);

  const applyPreset = (p: string) => {
    const ws = p.split(':').map(Number).sort((x, y) => y - x);
    const nw: Record<string, number> = {};
    rows.forEach(([k], i) => { nw[k] = ws[i] ?? 0; });
    setW(nw); setRes(null); setFeedback(null);
  };
  const calc = () => { setRes(chiSquare(rows.map(([, n]) => n), weights)); setFeedback(null); };
  const decide = (d: 'accept' | 'reject') => {
    if (!res) return;
    const ok = (res.p >= 0.05) === (d === 'accept');
    a.saveChi({ vialId: v.id, weights: Object.fromEntries(rows.map(([k], i) => [k, weights[i]])), chi2: res.chi2, df: res.df, p: res.p, decision: d, correctDecision: ok, hypName: hyp });
    setFeedback({
      ok,
      text: ok
        ? (d === 'accept'
          ? T('Correto: p ≥ 0,05, os desvios podem ser explicados pelo acaso. Não rejeitamos H0.', 'Correct: p ≥ 0.05, deviations can be explained by chance. We do not reject H0.', 'Correcto: p ≥ 0,05, las desviaciones se explican por azar. No rechazamos H0.')
          : T('Correto: p < 0,05, o desvio é grande demais para ser acaso. Rejeitamos H0.', 'Correct: p < 0.05, the deviation is too large to be chance. We reject H0.', 'Correcto: p < 0,05, la desviación es demasiado grande para ser azar. Rechazamos H0.'))
        : T(`Reveja: compare χ² = ${res.chi2.toFixed(2)} com o valor crítico ${res.critical.toFixed(2)} (gl = ${res.df}).`, `Check again: compare χ² = ${res.chi2.toFixed(2)} with the critical value ${res.critical.toFixed(2)} (df = ${res.df}).`, `Revisa: compara χ² = ${res.chi2.toFixed(2)} con el valor crítico ${res.critical.toFixed(2)} (gl = ${res.df}).`),
    });
  };

  return (
    <div className="split" style={{ marginBottom: '1rem' }}>
      <section className="card">
        <div className="card-h"><span className="dot" /><h3>{T('Dados e hipótese', 'Data and hypothesis', 'Datos e hipótesis')} — <span className="mono">{v.label} ({v.gen})</span></h3></div>
        <div className="row small" style={{ marginBottom: '.6rem' }}>
          <span className="muted">{T('Agrupar por', 'Group by', 'Agrupar por')}:</span>
          {avail.map((t) => (
            <label key={t} className="row" style={{ gap: '.2rem' }}>
              <input type="checkbox" checked={groupBy.includes(t)} onChange={(e) => { setGroupBy(e.target.checked ? [...groupBy, t] : groupBy.filter((x) => x !== t)); setW({}); setRes(null); }} />
              {a.tl(TRAIT_NAME[t])}
            </label>
          ))}
        </div>
        {parentsIn > 0 && <div className="alert bad" style={{ marginBottom: '.5rem' }}>{T(`Atenção: ${parentsIn} mosca(s) parental(is) estão nestes dados.`, `Warning: ${parentsIn} parental fly(ies) are in these data.`, `Atención: hay ${parentsIn} mosca(s) parental(es) en estos datos.`)}</div>}
        <div className="row small" style={{ marginBottom: '.5rem' }}>
          <span className="muted">{T('Hipóteses prontas', 'Preset ratios', 'Hipótesis listas')}:</span>
          {PRESETS.filter((p) => p.split(':').length === rows.length).map((p) => <button key={p} className="bt sm" onClick={() => applyPreset(p)}>{p}</button>)}
          {PRESETS.filter((p) => p.split(':').length === rows.length).length === 0 && <span className="muted">{T('digite os pesos', 'type the weights', 'escribe los pesos')}</span>}
        </div>
        <div className="scroll">
          <table className="tb">
            <thead><tr><th>{T('Classe', 'Class', 'Clase')}</th><th className="num">{T('Obs.', 'Obs.', 'Obs.')}</th><th className="num">{T('Peso', 'Weight', 'Peso')}</th>
              {res && <><th className="num">{T('Esp.', 'Exp.', 'Esp.')}</th><th className="num">(O−E)²/E</th></>}</tr></thead>
            <tbody>
              {rows.map(([k, n], i) => (
                <tr key={k}>
                  <td>{classLabel(k, traits, s.lang) || T('todas', 'all', 'todas')}</td>
                  <td className="num">{n}</td>
                  <td className="num"><input type="number" min={0} step="any" value={w[k] ?? ''} onChange={(e) => { setW({ ...w, [k]: Number(e.target.value) }); setRes(null); }} aria-label={T('peso', 'weight', 'peso')} /></td>
                  {res && <><td className="num">{res.rows[i].expected.toFixed(1)}</td><td className="num">{res.rows[i].contrib.toFixed(2)}</td></>}
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td>Total</td><td className="num">{total}</td><td className="num mono">{hyp}</td>{res && <><td /><td className="num">χ² = {res.chi2.toFixed(2)}</td></>}</tr></tfoot>
          </table>
        </div>
        <div className="row" style={{ marginTop: '.75rem' }}>
          <button className="bt dark" disabled={weights.filter((x) => x > 0).length < 2} onClick={calc}>{T('Calcular χ²', 'Compute χ²', 'Calcular χ²')}</button>
          <span className="small muted">{T('Precisão da sua triagem neste tubo', 'Your sorting accuracy for this vial', 'Precisión de tu clasificación en este tubo')}: <b>{Math.round(acc * 100)}%</b></span>
        </div>
      </section>

      <aside className="stack">
        <div className="card">
          <div className="card-h"><span className="dot" /><h3>χ²</h3></div>
          {!res ? <p className="small muted">{T('Escolha pesos (a proporção esperada) e calcule. H0: os dados seguem a proporção.', 'Choose weights (the expected ratio) and compute. H0: the data follow the ratio.', 'Elige pesos (la proporción esperada) y calcula. H0: los datos siguen la proporción.')}</p> : (
            <div className="stack">
              <div className="grid g2" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="result"><div className="small muted">χ²</div><div className="bignum">{res.chi2.toFixed(2)}</div></div>
                <div className="result"><div className="small muted">{T('gl', 'df', 'gl')}</div><div className="bignum">{res.df}</div></div>
                <div className="result"><div className="small muted">p</div><div className="bignum">{res.p < 0.001 ? '<0.001' : res.p.toFixed(3)}</div></div>
                <div className="result"><div className="small muted">{T('crítico (α = 0,05)', 'critical (α = 0.05)', 'crítico (α = 0,05)')}</div><div className="bignum">{res.critical.toFixed(2)}</div></div>
              </div>
              {res.lowExpected && <div className="alert">{T('Alguma classe tem esperado < 5: conte mais moscas para um teste confiável.', 'Some class has expected < 5: count more flies for a reliable test.', 'Alguna clase tiene esperado < 5: cuenta más moscas para una prueba confiable.')}</div>}
              <div className="row">
                <button className="bt" onClick={() => decide('accept')}>{T('Não rejeito H0', 'Do not reject H0', 'No rechazo H0')}</button>
                <button className="bt" onClick={() => decide('reject')}>{T('Rejeito H0', 'Reject H0', 'Rechazo H0')}</button>
              </div>
              {feedback && <div className={`alert ${feedback.ok ? 'ok' : 'bad'}`}>{feedback.text}</div>}
            </div>
          )}
        </div>
        {s.level === 'advanced' && <RfTool v={v} recs={recs} avail={avail} />}
      </aside>
    </div>
  );
}

function RfTool({ v, recs, avail }: { v: Vial; recs: SortRecord[]; avail: TraitKey[] }) {
  const { s, a } = useGame();
  const T = a.T;
  const loci = lociInPlay(v).filter((l) => avail.includes(LOCUS_TRAIT[l]));
  const pairs: [LocusId, LocusId][] = [];
  for (let i = 0; i < loci.length; i++) for (let j = i + 1; j < loci.length; j++) {
    if (LOCUS[loci[i]].chrom === LOCUS[loci[j]].chrom && LOCUS_TRAIT[loci[i]] !== LOCUS_TRAIT[loci[j]]) pairs.push([loci[i], loci[j]]);
  }
  const [pi, setPi] = useState(0);
  const [sex, setSex] = useState<'all' | 'male' | 'female'>('all');
  const [rec, setRec] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<string | null>(null);
  if (!pairs.length) return null;
  const pair = pairs[Math.min(pi, pairs.length - 1)];
  const traits = TRAITS.filter((t) => t === LOCUS_TRAIT[pair[0]] || t === LOCUS_TRAIT[pair[1]]);
  const rows = rekey(recs, traits, sex === 'all' ? undefined : sex);
  const total = rows.reduce((x, [, n]) => x + n, 0);
  const r = rows.filter(([k]) => rec[k]).reduce((x, [, n]) => x + n, 0);
  const rf = total ? (r / total) * 100 : 0;
  return (
    <div className="card">
      <div className="card-h"><span className="dot" /><h3>{T('Recombinação', 'Recombination', 'Recombinación')}</h3></div>
      <div className="row small">
        <select value={pi} onChange={(e) => { setPi(Number(e.target.value)); setRec({}); setSaved(null); }}>
          {pairs.map(([x, y], i) => <option key={i} value={i}>{x} – {y}</option>)}
        </select>
        <div className="seg">
          {(['all', 'male', 'female'] as const).map((k) => <button key={k} aria-pressed={sex === k} onClick={() => { setSex(k); setRec({}); }}>{k === 'all' ? T('todos', 'all', 'todos') : k === 'male' ? '♂' : '♀'}</button>)}
        </div>
      </div>
      <p className="small muted">{T('Marque as classes RECOMBINANTES (combinações que não estavam juntas nos cromossomos da mãe F1).', 'Tick the RECOMBINANT classes (combinations that were not together on the F1 mother\'s chromosomes).', 'Marca las clases RECOMBINANTES (combinaciones que no estaban juntas en los cromosomas de la madre F1).')}</p>
      <table className="tb"><tbody>
        {rows.map(([k, n]) => (
          <tr key={k}><td><label className="row" style={{ gap: '.3rem' }}><input type="checkbox" checked={!!rec[k]} onChange={(e) => setRec({ ...rec, [k]: e.target.checked })} />{classLabel(k, traits, s.lang)}</label></td><td className="num">{n}</td></tr>
        ))}
      </tbody></table>
      <div className="row" style={{ marginTop: '.5rem' }}>
        <span>FR = {r}/{total} = <b className="mono">{rf.toFixed(1)}%</b> ≈ <b>{rf.toFixed(1)} cM</b></span>
        <span className="spacer" />
        <button className="bt sm dark" disabled={!total || !r} onClick={() => { const e = a.saveRf({ vialId: v.id, pair, rf }); setSaved(Math.abs(e.rf - e.trueRf) <= 3 ? 'ok' : 'far'); }}>{T('Registrar', 'Record', 'Registrar')}</button>
      </div>
      {saved && <div className={`alert ${saved === 'ok' ? 'ok' : 'info'}`} style={{ marginTop: '.5rem' }}>{saved === 'ok'
        ? T('Registrado. Valor compatível com o mapa clássico.', 'Recorded. Value consistent with the classic map.', 'Registrado. Valor compatible con el mapa clásico.')
        : T('Registrado, mas está longe do mapa clássico: confira quais classes são recombinantes e se há moscas suficientes.', 'Recorded, but far from the classic map: check which classes are recombinant and whether you have enough flies.', 'Registrado, pero lejos del mapa clásico: revisa qué clases son recombinantes y si hay suficientes moscas.')}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- mosca misteriosa
function MysteryForm({ missionId }: { missionId: string }) {
  const { s, a } = useGame();
  const T = a.T;
  const m = s.mysteries.find((x) => x.missionId === missionId && !x.answered)!;
  const kind = MISSION[missionId].mystery!.kind;
  const [ans, setAns] = useState<Record<string, string>>({});
  const [done, setDone] = useState<null | boolean>(null);
  const truthBasic = { vg: m.g.c2[0].includes('vg') || m.g.c2[1].includes('vg') ? 'vg/+' : '+/+', w: m.g.X[0].includes('w') || (m.g.X[1] ?? []).includes('w') ? 'w/+' : '+/+' };
  const truthAdv = m.g.c2.some((h) => h.includes('b') && h.includes('vg')) ? 'cis' : 'trans';
  const submit = () => {
    const ok = kind === 'basic' ? ans.vg === truthBasic.vg && ans.w === truthBasic.w : ans.phase === truthAdv;
    a.answerMystery(missionId, ok, ans);
    setDone(ok);
  };
  return (
    <div className="card" style={{ marginBottom: '1rem', borderColor: 'var(--red)' }}>
      <div className="card-h"><span className="outl red" style={{ fontSize: '1.8rem' }}>?</span><h3>{T('Genótipo da mosca misteriosa', 'Mystery fly genotype', 'Genotipo de la mosca misteriosa')}</h3></div>
      {kind === 'basic' ? (
        <div className="row">
          <label>vg: <select value={ans.vg ?? ''} onChange={(e) => setAns({ ...ans, vg: e.target.value })}><option value="">—</option><option>+/+</option><option>vg/+</option></select></label>
          <label>w (X): <select value={ans.w ?? ''} onChange={(e) => setAns({ ...ans, w: e.target.value })}><option value="">—</option><option>+/+</option><option>w/+</option></select></label>
          <button className="bt primary" disabled={!ans.vg || !ans.w} onClick={submit}>{T('Enviar', 'Submit', 'Enviar')}</button>
        </div>
      ) : (
        <div className="row">
          <span>b vg/+ + ?</span>
          <label><input type="radio" name="ph" onChange={() => setAns({ phase: 'cis' })} /> {T('cis (acoplamento): b vg / + +', 'cis (coupling): b vg / + +', 'cis (acoplamiento): b vg / + +')}</label>
          <label><input type="radio" name="ph" onChange={() => setAns({ phase: 'trans' })} /> {T('trans (repulsão): b + / + vg', 'trans (repulsion): b + / + vg', 'trans (repulsión): b + / + vg')}</label>
          <button className="bt primary" disabled={!ans.phase} onClick={submit}>{T('Enviar', 'Submit', 'Enviar')}</button>
        </div>
      )}
      {done !== null && <div className={`alert ${done ? 'ok' : 'bad'}`} style={{ marginTop: '.5rem' }}>{done ? T('Correto! Missão resolvida.', 'Correct! Mystery solved.', '¡Correcto! Misterio resuelto.') : T('Não era esse. Reinicie a missão para receber outra misteriosa.', 'Not quite. Restart the mission to get another mystery fly.', 'No era ese. Reinicia la misión para recibir otra misteriosa.')}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- Punnett
type GOpt = string;
function buildGenotypes(loci: LocusId[], mom: Record<string, GOpt>, dad: Record<string, GOpt>, cis: boolean): [Genotype, Genotype] {
  const M = wildType('female'), F = wildType('male');
  const pair = (g: Genotype, c: '2' | '3') => (c === '2' ? g.c2 : g.c3);
  const sameChromHet = loci.length === 2 && LOCUS[loci[0]].chrom === LOCUS[loci[1]].chrom;
  loci.forEach((l, i) => {
    const c = LOCUS[l].chrom;
    const mo = mom[l] ?? '+/+', fa = dad[l] ?? '+/+';
    if (c === 'X') {
      if (mo === 'm/m') { M.X[0].push(l); (M.X[1] as LocusId[]).push(l); }
      if (mo === 'm/+') { const idx = sameChromHet && i === 1 && !cis ? 1 : 0; (M.X[idx] as LocusId[]).push(l); }
      if (fa === 'm/Y') F.X[0].push(l);
    } else {
      const pm = pair(M, c), pf = pair(F, c);
      if (mo === 'm/m') { pm[0].push(l); pm[1].push(l); }
      if (mo === 'm/+') pm[sameChromHet && i === 1 && !cis ? 1 : 0].push(l);
      if (fa === 'm/m') { pf[0].push(l); pf[1].push(l); }
      if (fa === 'm/+') pf[0].push(l);
    }
  });
  return [M, F];
}

function PunnettTool() {
  const { s, a } = useGame();
  const T = a.T;
  const [loci, setLoci] = useState<LocusId[]>(['vg']);
  const [mom, setMom] = useState<Record<string, GOpt>>({ vg: 'm/+' });
  const [dad, setDad] = useState<Record<string, GOpt>>({ vg: 'm/+' });
  const [cis, setCis] = useState(true);
  const [Mg, Fg] = useMemo(() => buildGenotypes(loci, mom, dad, cis), [loci, mom, dad, cis]);
  const xl = loci.some((l) => LOCUS[l].chrom === 'X');
  const traits = TRAITS.filter((t) => (t === 'sex' && xl) || loci.some((l) => LOCUS_TRAIT[l] === t));
  const fG = punnettGametes(Mg, loci);
  const mG = punnettGametes(Fg, loci);
  const exp = expectedClasses(Mg, Fg, traits);
  const sameChrom = loci.length === 2 && LOCUS[loci[0]].chrom === LOCUS[loci[1]].chrom;
  const allLoci = Object.values(CHROM_LOCI).flat().map((l) => l.id);
  const opts = (l: LocusId, sex: 'f' | 'm') => LOCUS[l].chrom === 'X' && sex === 'm' ? ['+/Y', 'm/Y'] : ['+/+', 'm/+', 'm/m'];
  const show = (o: string, l: LocusId) => o.replace(/m/g, l);
  const pct = (p: number) => (p * 100 < 10 ? (p * 100).toFixed(1) : Math.round(p * 100)) + '%';

  return (
    <section className="card" style={{ marginTop: '1rem' }}>
      <div className="card-h"><span className="dot" /><h3>{T('Previsão com o quadro de Punnett', 'Punnett square prediction', 'Predicción con el cuadro de Punnett')}</h3></div>
      <p className="small muted">{T('Escolha até dois genes e o genótipo dos pais. Compare a proporção prevista com os seus dados. Com dois genes no mesmo cromossomo, a fêmea pode recombinar.', 'Pick up to two genes and the parents\' genotypes. Compare the predicted ratio with your data. With two genes on the same chromosome, the female can recombine.', 'Elige hasta dos genes y el genotipo de los padres. Compara la proporción prevista con tus datos. Con dos genes en el mismo cromosoma, la hembra puede recombinar.')}</p>
      <div className="row">
        {[0, 1].map((i) => (
          <label key={i}>{T('Gene', 'Gene', 'Gen')} {i + 1}:{' '}
            <select value={loci[i] ?? ''} onChange={(e) => {
              const nl = [...loci]; const v = e.target.value as LocusId;
              if (!v) nl.splice(i, 1); else nl[i] = v;
              const uniq = [...new Set(nl.filter(Boolean))] as LocusId[];
              setLoci(uniq);
            }}>
              {i === 1 && <option value="">—</option>}
              {allLoci.map((l) => <option key={l} value={l}>{l} ({LOCUS[l].chrom === 'X' ? 'X' : LOCUS[l].chrom})</option>)}
            </select>
          </label>
        ))}
        {loci.map((l) => (
          <span key={l} className="row small">
            <b>{l}</b> ♀ <select value={mom[l] ?? '+/+'} onChange={(e) => setMom({ ...mom, [l]: e.target.value })}>{opts(l, 'f').map((o) => <option key={o} value={o}>{show(o, l)}</option>)}</select>
            ♂ <select value={dad[l] ?? (LOCUS[l].chrom === 'X' ? '+/Y' : '+/+')} onChange={(e) => setDad({ ...dad, [l]: e.target.value })}>{opts(l, 'm').map((o) => <option key={o} value={o}>{show(o, l)}</option>)}</select>
          </span>
        ))}
        {sameChrom && <label className="row small"><input type="checkbox" checked={cis} onChange={(e) => setCis(e.target.checked)} /> cis</label>}
      </div>
      <div className="split" style={{ marginTop: '.75rem' }}>
        <div className="scroll">
          {fG.length * mG.length <= 64 && (
            <table className="punnett">
              <thead><tr><th>♀ \ ♂</th>{mG.map((g) => <th key={g.label}>{g.label}<br /><span className="muted">{pct(g.p)}</span></th>)}</tr></thead>
              <tbody>
                {fG.map((f) => (
                  <tr key={f.label}>
                    <th>{f.label}<br /><span className="muted">{pct(f.p)}</span></th>
                    {mG.map((m) => {
                      const z = fertilize(f.gam, m.gam);
                      const dead = isLethal(z);
                      const ph = phenotypeOf(z);
                      const mut = traits.some((t) => t !== 'sex' && ph[t] !== 'wild' && ph[t] !== 'red');
                      return <td key={m.label} className={dead ? 'dead' : mut ? 'mut' : ''}>{dead ? '†' : phenoLabel(ph, s.lang, traits)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div>
          <table className="tb">
            <thead><tr><th>{T('Classe prevista', 'Predicted class', 'Clase prevista')}</th><th className="num">%</th></tr></thead>
            <tbody>{exp.map((c) => <tr key={c.key}><td className="row" style={{ gap: '.3rem' }}><Fly ph={c.pheno} size={22} detail="low" />{classLabel(c.key, traits, s.lang)}</td><td className="num">{(c.p * 100).toFixed(1)}</td></tr>)}</tbody>
            <tfoot><tr><td>{T('Proporção', 'Ratio', 'Proporción')}</td><td className="num">{ratioName(exp.map((c) => c.p))}</td></tr></tfoot>
          </table>
          {loci.map((l) => <p key={l} className="small muted" style={{ margin: '.3rem 0 0' }}><b>{l}</b>: {a.tl(GENE_NAME[l])}</p>)}
        </div>
      </div>
    </section>
  );
}
