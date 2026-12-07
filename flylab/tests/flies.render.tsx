import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Fly } from '../src/components/Fly';
import { writeFileSync } from 'fs';
const base = { sex: 'female', eye: 'red', wing: 'wild', body: 'wild', bristle: 'wild' } as const;
const list: [string, any][] = [
  ['♀ selvagem', base], ['♂ selvagem', { ...base, sex: 'male' }],
  ['♂ white', { ...base, sex: 'male', eye: 'white' }], ['♀ sepia', { ...base, eye: 'sepia' }],
  ['♀ cinnabar', { ...base, eye: 'cinnabar' }], ['♀ vestigial', { ...base, wing: 'vestigial' }],
  ['♂ Curly', { ...base, sex: 'male', wing: 'curly' }], ['♀ dumpy', { ...base, wing: 'dumpy' }],
  ['♀ yellow', { ...base, body: 'yellow' }], ['♂ ebony', { ...base, sex: 'male', body: 'ebony' }],
  ['♀ black', { ...base, body: 'black' }], ['♂ singed', { ...base, sex: 'male', bristle: 'singed' }],
  ['♀ Stubble', { ...base, bristle: 'stubble' }], ['♂ y w', { ...base, sex: 'male', body: 'yellow', eye: 'white' }],
];
const html = `<html><body style="font-family:sans-serif;background:#fff;display:flex;flex-wrap:wrap;gap:8px;padding:10px">` +
  list.map(([n, ph]) => `<div style="text-align:center;font-size:12px">${renderToStaticMarkup(<Fly ph={ph} size={150} />)}<br>${n}</div>`).join('') +
  `<div style="background:#f4f1ea;padding:8px">${list.slice(0,6).map(([,ph])=>renderToStaticMarkup(<Fly ph={ph} size={34} detail="low"/>)).join('')}</div></body></html>`;
writeFileSync('/tmp/flies.html', html);
