/**
 * Mosca-da-fruta em traço (estilo do logo SPOT): contorno preto, cores chapadas.
 * Vista dorsal, cabeça para cima. Mostra todos os fenótipos do jogo e o dimorfismo sexual
 * (abdome da fêmea maior e listrado até a ponta; macho menor, com ponta escura e pentes sexuais).
 */
import React from 'react';
import type { Phenotype } from '../genetics/model';

const BODY = {
  wild: { base: '#C99A5B', band: '#6B4423', thorax: '#B8854A' },
  yellow: { base: '#EBCB62', band: '#B98A2E', thorax: '#E2BC4E' },
  ebony: { base: '#3A2E26', band: '#140F0C', thorax: '#2B221C' },
  black: { base: '#5A4636', band: '#211812', thorax: '#4A3A2C' },
} as const;

const EYE = {
  red: { fill: '#C1121F', facet: '#7A0A12' },
  white: { fill: '#F7F5EE', facet: '#C9C4B8' },
  sepia: { fill: '#5C3A21', facet: '#2E1D10' },
  cinnabar: { fill: '#FF4B2B', facet: '#C2260F' },
} as const;

const INK = '#111111';

interface Props {
  ph: Phenotype;
  size?: number;
  detail?: 'low' | 'high';
  awake?: boolean;      // pernas em movimento
  className?: string;
  title?: string;
}

function Wing({ type, side, female }: { type: Phenotype['wing']; side: 1 | -1; female: boolean }) {
  // Asa direita desenhada para x>0; a esquerda é espelhada
  const len = female ? 1 : 0.94;
  const tf = side === -1 ? 'scale(-1,1)' : undefined;
  const fill = 'rgba(214,226,232,0.55)';
  const stroke = INK;
  if (type === 'vestigial') {
    return (
      <g transform={tf}>
        <path d="M8 46 C 16 44, 20 50, 18 56 C 16 60, 12 58, 13 54 C 11 56, 8 53, 8 46 Z"
          fill="rgba(200,206,210,0.8)" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M11 50 L15 55" stroke={stroke} strokeWidth="0.6" />
      </g>
    );
  }
  let d: string;
  let veins: string;
  if (type === 'dumpy') {
    // asa truncada, ~2/3 do comprimento, ponta reta
    d = `M6 44 C 15 42, 24 54, 26 ${70 * len} L 23 ${82 * len} C 18 ${85 * len}, 12 ${80 * len}, 9 ${70 * len} C 6 60, 5 52, 6 44 Z`;
    veins = `M8 47 L 21 ${80 * len} M9 49 L 25 ${72 * len} M7 52 L 14 ${80 * len}`;
  } else if (type === 'curly') {
    // asa curvada para cima: vista de cima parece mais curta, com a ponta enrolada para fora
    d = `M6 44 C 18 42, 30 56, 32 ${76 * len} C 34 ${86 * len}, 31 ${93 * len}, 25 ${92 * len} C 29 ${88 * len}, 28 ${82 * len}, 24 ${84 * len} C 17 ${86 * len}, 11 ${78 * len}, 8 64 C 6 56, 5 50, 6 44 Z`;
    veins = `M8 47 L 25 ${84 * len} M9 49 L 30 ${76 * len} M7 52 L 15 ${82 * len}`;
  } else {
    // selvagem: estreita, longa, ultrapassa o abdome, em "V" sobre o dorso
    d = `M6 44 C 16 42, 27 58, 29 ${86 * len} C 30 ${102 * len}, 25 ${112 * len}, 19 ${109 * len} C 12 ${104 * len}, 8 ${84 * len}, 7 64 C 6 56, 5 50, 6 44 Z`;
    veins = `M8 47 C 16 62, 21 ${84 * len}, 23 ${104 * len} M9 49 C 20 62, 26 ${80 * len}, 28 ${96 * len} M7 53 C 11 70, 13 ${88 * len}, 16 ${104 * len} M13 ${68 * len} L 20 ${76 * len}`;
  }
  return (
    <g transform={tf}>
      <path d={d} fill={fill} stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
      <path d={veins} fill="none" stroke="rgba(17,17,17,0.45)" strokeWidth="0.6" strokeLinecap="round" />
      {type === 'curly' && <path d={`M26 ${90 * len} C 30 ${88 * len}, 31 ${84 * len}, 28 ${82 * len}`} fill="none" stroke={stroke} strokeWidth="0.9" />}
    </g>
  );
}

function Bristles({ type }: { type: Phenotype['bristle'] }) {
  // macroquetas do tórax (pares dorsocentrais e escutelares)
  const pts: [number, number, number][] = [
    [-7, 34, -20], [7, 34, 20], [-8, 42, -12], [8, 42, 12], [-4, 48, -6], [4, 48, 6],
  ];
  return (
    <g stroke={INK} strokeLinecap="round" fill="none">
      {pts.map(([x, y, a], i) => {
        if (type === 'stubble') {
          return <line key={i} x1={x} y1={y} x2={x + a * 0.08} y2={y - 3.5} strokeWidth="1.5" />;
        }
        if (type === 'singed') {
          const s = Math.sign(a) || 1;
          return <path key={i} d={`M${x} ${y} q ${s * 2} -2 0 -4 q ${-s * 2} -2 ${s * 1} -4 q ${s * 2} -1.5 ${s * 0.5} -3`} strokeWidth="0.8" />;
        }
        return <line key={i} x1={x} y1={y} x2={x + a * 0.25} y2={y - 9} strokeWidth="0.9" />;
      })}
    </g>
  );
}

function Legs({ male, awake }: { male: boolean; awake?: boolean }) {
  const legs = [
    'M-6 30 L-14 24 L-20 14', 'M-7 36 L-17 38 L-25 34', 'M-6 42 L-15 52 L-22 62',
  ];
  return (
    <g stroke={INK} strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round"
      className={awake ? 'fly-legs-awake' : undefined}>
      {legs.map((d, i) => (
        <g key={i}>
          <path d={d} />
          <path d={d} transform="scale(-1,1)" />
        </g>
      ))}
      {male && (
        <g fill={INK} stroke="none">
          {/* pentes sexuais no primeiro tarso das patas anteriores */}
          <rect x="-17.4" y="19.4" width="5" height="2.4" rx="0.8" transform="rotate(-56 -15 20.6)" />
          <rect x="12.4" y="19.4" width="5" height="2.4" rx="0.8" transform="rotate(56 15 20.6)" />
        </g>
      )}
    </g>
  );
}

export function Fly({ ph, size = 120, detail = 'high', awake, className, title }: Props) {
  const female = ph.sex === 'female';
  const c = BODY[ph.body];
  const eye = EYE[ph.eye];
  const abdLen = female ? 42 : 33;
  const abdW = female ? 15 : 12.5;
  const abdTop = 50;
  const id = React.useId().replace(/:/g, '');
  return (
    <svg viewBox="-45 0 90 125" width={size} height={size * 125 / 90} className={className} role="img" aria-label={title}>
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={`abd${id}`}>
          <path d={female
            ? `M0 ${abdTop} C ${abdW} ${abdTop + 2}, ${abdW + 2} ${abdTop + 22}, ${abdW - 4} ${abdTop + abdLen - 8} C 5 ${abdTop + abdLen + 2}, -5 ${abdTop + abdLen + 2}, ${-abdW + 4} ${abdTop + abdLen - 8} C ${-abdW - 2} ${abdTop + 22}, ${-abdW} ${abdTop + 2}, 0 ${abdTop} Z`
            : `M0 ${abdTop} C ${abdW} ${abdTop + 2}, ${abdW + 1} ${abdTop + 20}, ${abdW - 3} ${abdTop + abdLen - 5} C 6 ${abdTop + abdLen + 3}, -6 ${abdTop + abdLen + 3}, ${-abdW + 3} ${abdTop + abdLen - 5} C ${-abdW - 1} ${abdTop + 20}, ${-abdW} ${abdTop + 2}, 0 ${abdTop} Z`} />
        </clipPath>
      </defs>

      <Legs male={!female} awake={awake} />

      {/* abdome com tergitos */}
      <g clipPath={`url(#abd${id})`}>
        <rect x="-20" y={abdTop - 2} width="40" height={abdLen + 6} fill={c.base} />
        {Array.from({ length: female ? 6 : 4 }).map((_, i) => (
          <rect key={i} x="-20" y={abdTop + 6 + i * (female ? 6.2 : 6)} width="40" height={female ? 2.6 : 2.8} fill={c.band} />
        ))}
        {!female && <rect x="-20" y={abdTop + abdLen - 9} width="40" height="14" fill={c.band} />}
      </g>
      <path
        d={female
          ? `M0 ${abdTop} C ${abdW} ${abdTop + 2}, ${abdW + 2} ${abdTop + 22}, ${abdW - 4} ${abdTop + abdLen - 8} C 5 ${abdTop + abdLen + 2}, -5 ${abdTop + abdLen + 2}, ${-abdW + 4} ${abdTop + abdLen - 8} C ${-abdW - 2} ${abdTop + 22}, ${-abdW} ${abdTop + 2}, 0 ${abdTop} Z`
          : `M0 ${abdTop} C ${abdW} ${abdTop + 2}, ${abdW + 1} ${abdTop + 20}, ${abdW - 3} ${abdTop + abdLen - 5} C 6 ${abdTop + abdLen + 3}, -6 ${abdTop + abdLen + 3}, ${-abdW + 3} ${abdTop + abdLen - 5} C ${-abdW - 1} ${abdTop + 20}, ${-abdW} ${abdTop + 2}, 0 ${abdTop} Z`}
        fill="none" stroke={INK} strokeWidth="1.5" />
      {female && <path d={`M-2 ${abdTop + abdLen - 1} L0 ${abdTop + abdLen + 3} L2 ${abdTop + abdLen - 1}`} fill={c.band} stroke={INK} strokeWidth="0.8" />}

      {/* asas (sobre o abdome) */}
      <Wing type={ph.wing} side={1} female={female} />
      <Wing type={ph.wing} side={-1} female={female} />

      {/* tórax */}
      <ellipse cx="0" cy="38" rx="12" ry="14" fill={c.thorax} stroke={INK} strokeWidth="1.5" />
      {detail === 'high' && <>
        <path d="M-5 28 C -4 36, -4 42, -3 48 M5 28 C 4 36, 4 42, 3 48" stroke={c.band} strokeWidth="1.2" fill="none" opacity="0.7" />
        <path d="M-6 47 C -3 53, 3 53, 6 47" fill={c.thorax} stroke={INK} strokeWidth="1.1" />
      </>}
      {/* halteres */}
      <circle cx="-11" cy="50" r="1.6" fill={c.thorax} stroke={INK} strokeWidth="0.8" />
      <circle cx="11" cy="50" r="1.6" fill={c.thorax} stroke={INK} strokeWidth="0.8" />
      <Bristles type={ph.bristle} />

      {/* cabeça */}
      <ellipse cx="0" cy="20" rx="13" ry="8.5" fill={c.thorax} stroke={INK} strokeWidth="1.5" />
      <g stroke={INK} strokeWidth="1.3">
        <ellipse cx="-8.6" cy="18.5" rx="6" ry="7.4" fill={eye.fill} transform="rotate(-14 -8.6 18.5)" />
        <ellipse cx="8.6" cy="18.5" rx="6" ry="7.4" fill={eye.fill} transform="rotate(14 8.6 18.5)" />
      </g>
      {detail === 'high' && (
        <g fill={eye.facet} opacity="0.55">
          {[[-10, 15], [-7, 17], [-10, 20], [-7, 22], [-9, 24], [10, 15], [7, 17], [10, 20], [7, 22], [9, 24]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="0.8" />
          ))}
        </g>
      )}
      <ellipse cx="-9.8" cy="15.6" rx="1.6" ry="1.1" fill="#fff" opacity={ph.eye === 'white' ? 0 : 0.75} />
      <ellipse cx="7.4" cy="15.6" rx="1.6" ry="1.1" fill="#fff" opacity={ph.eye === 'white' ? 0 : 0.75} />
      {/* ocelos e antenas */}
      <circle cx="0" cy="16" r="1" fill={INK} />
      <path d="M-2 12 L-4 7 M2 12 L4 7" stroke={INK} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M-4 7 C -7 4, -6 2, -8 0 M4 7 C 7 4, 6 2, 8 0" stroke={INK} strokeWidth="0.6" fill="none" />
    </svg>
  );
}

/** Mosca pequena para a placa de CO₂ (menos detalhes, mais leve). */
export const MiniFly = React.memo(function MiniFly(p: { ph: Phenotype; size?: number; awake?: boolean }) {
  return <Fly ph={p.ph} size={p.size ?? 34} detail="low" awake={p.awake} />;
});
