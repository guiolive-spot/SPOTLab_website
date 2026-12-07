/** Tubo de cultura desenhado conforme a fase: ovos, larvas, errantes, pupas, adultos, mofo. */
import React from 'react';
import type { Vial } from '../game/types';
import { adultsIn, ageDays, pupaeLeft, stageOf } from '../game/lab';

const INK = '#111';

function rnd(seed: number) {
  let a = seed;
  return () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
}

export function VialArt({ v, now, w = 110 }: { v: Vial; now: number; w?: number }) {
  const st = stageOf(v, now);
  const d = ageDays(v, now);
  const adults = st === 'mold' ? [] : adultsIn(v, now);
  const pupae = pupaeLeft(v, now);
  const R = rnd(v.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0));
  const H = 230, W = 100;
  const foodTop = 180;
  const larvae = st === 'larvae' ? 14 : st === 'wandering' ? 6 : 0;
  const wanderers = st === 'wandering' ? 8 : st === 'pupae' ? 2 : 0;
  const pupN = st === 'pupae' ? 16 : st === 'eclosion' ? Math.min(16, Math.ceil(pupae / 6)) : st === 'wandering' ? 3 : 0;
  const emptyPup = st === 'eclosion' ? 10 : 0;
  const showParents = v.parentsRemovedAt === undefined && st !== 'mold';
  const flying = Math.min(14, adults.length);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={w} height={w * H / W} role="img" aria-label={st}>
      {/* vidro */}
      <rect x="14" y="22" width="72" height="200" rx="12" fill="#f5fbfd" stroke={INK} strokeWidth="2.5" />
      {/* meio de cultura */}
      <path d={`M16 ${foodTop} H84 V210 a10 10 0 0 1 -10 10 H26 a10 10 0 0 1 -10 -10 Z`} fill={st === 'mold' ? '#c9b98a' : '#e7b85a'} stroke="none" />
      <path d={`M16 ${foodTop} H84`} stroke="#b9842c" strokeWidth="2" />
      {st !== 'eggs' && st !== 'mold' && (
        <path d={`M20 ${foodTop + 4} q 10 6 20 0 t 20 0 t 20 0`} fill="none" stroke="#c7922f" strokeWidth="2" opacity=".7" />
      )}
      {/* ovos */}
      {(st === 'eggs' || (st === 'larvae' && d < 2)) && Array.from({ length: 18 }).map((_, i) => (
        <ellipse key={`e${i}`} cx={20 + R() * 60} cy={foodTop - 1 + R() * 2} rx="1.6" ry=".9" fill="#fff" stroke="#999" strokeWidth=".3" />
      ))}
      {/* larvas na comida */}
      {Array.from({ length: larvae }).map((_, i) => {
        const x = 20 + R() * 58, y = foodTop + 6 + R() * 26, a = R() * 60 - 30;
        return <path key={`l${i}`} d={`M${x} ${y} q 3 -2 7 0`} stroke="#fffaf0" strokeWidth="3" strokeLinecap="round" fill="none" transform={`rotate(${a} ${x} ${y})`} className="larva" />;
      })}
      {/* larvas errantes subindo o vidro */}
      {Array.from({ length: wanderers }).map((_, i) => {
        const left = i % 2 === 0;
        const x = left ? 19 + R() * 3 : 78 + R() * 3, y = 110 + R() * 60;
        return <path key={`w${i}`} d={`M${x} ${y} v 8`} stroke="#fffaf0" strokeWidth="3.2" strokeLinecap="round" />;
      })}
      {/* pupas */}
      {Array.from({ length: pupN }).map((_, i) => {
        const left = i % 2 === 0;
        const x = left ? 18 + R() * 5 : 77 + R() * 5, y = 70 + R() * 100;
        const tan = st === 'pupae' && d < 7.5 ? '#e8d6b0' : '#a8743a';
        return <ellipse key={`p${i}`} cx={x} cy={y} rx="2.2" ry="5" fill={tan} stroke={INK} strokeWidth=".6" />;
      })}
      {Array.from({ length: emptyPup }).map((_, i) => {
        const left = i % 2 === 1;
        const x = left ? 18 + R() * 5 : 77 + R() * 5, y = 70 + R() * 100;
        return <ellipse key={`ep${i}`} cx={x} cy={y} rx="2.2" ry="5" fill="#f1ebdd" stroke="#8a8270" strokeWidth=".6" />;
      })}
      {/* mofo */}
      {st === 'mold' && Array.from({ length: 12 }).map((_, i) => (
        <circle key={`m${i}`} cx={22 + R() * 56} cy={foodTop - 4 + R() * 10} r={3 + R() * 5} fill="#7fa36a" opacity=".85" />
      ))}
      {/* adultos */}
      {Array.from({ length: flying }).map((_, i) => {
        const x = 24 + R() * 52, y = 40 + R() * 120, rot = R() * 360;
        return (
          <g key={`a${i}`} transform={`translate(${x} ${y}) rotate(${rot})`} className="buzz">
            <ellipse cx="0" cy="0" rx="2.2" ry="3.4" fill="#b88647" stroke={INK} strokeWidth=".5" />
            <circle cx="-1.2" cy="-2.6" r="1" fill="#c1121f" /><circle cx="1.2" cy="-2.6" r="1" fill="#c1121f" />
            <ellipse cx="-2.6" cy="1" rx="2" ry="1" fill="rgba(200,215,220,.8)" /><ellipse cx="2.6" cy="1" rx="2" ry="1" fill="rgba(200,215,220,.8)" />
          </g>
        );
      })}
      {/* pais (marcados em vermelho) */}
      {showParents && [0, 1].map((i) => (
        <g key={`pp${i}`} transform={`translate(${36 + i * 26} ${foodTop - 8})`}>
          <ellipse cx="0" cy="0" rx="3.2" ry="4.6" fill="#b88647" stroke="#D50000" strokeWidth="1.4" />
          <circle cx="-1.6" cy="-3.4" r="1.2" fill="#c1121f" /><circle cx="1.6" cy="-3.4" r="1.2" fill="#c1121f" />
        </g>
      ))}
      {/* tampão de espuma */}
      <rect x="10" y="6" width="80" height="26" rx="6" fill="#fff" stroke={INK} strokeWidth="2.5" />
      {Array.from({ length: 10 }).map((_, i) => <circle key={`f${i}`} cx={16 + R() * 68} cy={12 + R() * 15} r=".9" fill="#bbb" />)}
      {/* graduação */}
      {[60, 100, 140].map((y) => <path key={y} d={`M80 ${y} h6`} stroke="#999" strokeWidth="1" />)}
    </svg>
  );
}
