/** Estatística: χ² de aderência com p-valor exato (função gama incompleta regularizada). */

function gammaln(x: number): number {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x;
  const tmp0 = x + 5.5;
  const tmp = tmp0 - (x + 0.5) * Math.log(tmp0);
  let ser = 1.000000000190015;
  for (const ci of c) ser += ci / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

/** Q(a, x) = 1 − P(a, x). */
function gammaQ(a: number, x: number): number {
  if (x <= 0) return 1;
  if (x < a + 1) {
    let sum = 1 / a, del = sum, ap = a;
    for (let n = 0; n < 500; n++) {
      ap += 1; del *= x / ap; sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-12) break;
    }
    return 1 - sum * Math.exp(-x + a * Math.log(x) - gammaln(a));
  }
  let b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c; h *= del;
    if (Math.abs(del - 1) < 1e-12) break;
  }
  return Math.exp(-x + a * Math.log(x) - gammaln(a)) * h;
}

export function chiSquarePValue(chi2: number, df: number): number {
  if (df <= 0) return 1;
  return Math.min(1, Math.max(0, gammaQ(df / 2, chi2 / 2)));
}

/** Valores críticos para α = 0,05. */
export const CRITICAL_05 = [0, 3.841, 5.991, 7.815, 9.488, 11.07, 12.592, 14.067, 15.507, 16.919, 18.307, 19.675, 21.026, 22.362, 23.685, 24.996];

export function criticalValue(df: number): number {
  if (df < CRITICAL_05.length) return CRITICAL_05[df];
  // aproximação de Wilson–Hilferty
  const z = 1.6449;
  return df * Math.pow(1 - 2 / (9 * df) + z * Math.sqrt(2 / (9 * df)), 3);
}

export interface ChiResult {
  chi2: number; df: number; p: number; critical: number;
  rows: { observed: number; expected: number; contrib: number }[];
  lowExpected: boolean; // alguma classe com esperado < 5
}

export function chiSquare(observed: number[], weights: number[]): ChiResult {
  const n = observed.reduce((a, b) => a + b, 0);
  const wsum = weights.reduce((a, b) => a + b, 0) || 1;
  const rows = observed.map((o, i) => {
    const e = (weights[i] / wsum) * n;
    return { observed: o, expected: e, contrib: e > 0 ? ((o - e) ** 2) / e : 0 };
  });
  const used = rows.filter((r) => r.expected > 0);
  const chi2 = used.reduce((a, r) => a + r.contrib, 0);
  const df = Math.max(1, used.length - 1);
  return {
    chi2, df, p: chiSquarePValue(chi2, df), critical: criticalValue(df), rows,
    lowExpected: used.some((r) => r.expected < 5),
  };
}
