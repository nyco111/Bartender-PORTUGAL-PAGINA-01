import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rows = [
  { title: 'CLASSICI PER INIZIARE', lines: ['Negroni, Old Fashioned, Dry Martini,', 'Manhattan, Daiquiri e molti altri', 'classici per iniziare.'] },
  { title: 'CLASSICI STORICI', lines: ['Sidecar, Aviation, Sazerac,', 'Boulevardier, French 75 e molte altre', 'ricette storiche.'] },
  { title: 'COCKTAIL BRASILIANI', lines: ['Caipirinha, Caipiroska, batida, Rabo', 'de Galo e molti altri sapori del Brasile.'] },
  { title: 'COCKTAIL CARAIBICI', lines: ['Mojito, Piña Colada, Mai Tai,', 'Hurricane e molti altri classici con', 'rum e frutta tropicale.'] },
  { title: 'TIKI E SAPORI TROPICALI', lines: ['Zombie, Painkiller, Jungle Bird e molte', 'altre miscele tiki con spezie, frutta e', 'rum.'] },
  { title: 'LONG DRINK E FRIZZANTI', lines: ['Gin Tonic, Moscow Mule, Dark &', 'Stormy, Paloma e molti altri drink', 'lunghi e frizzanti.'] },
  { title: 'SPRITZ E APERITIVI', lines: ['Aperol Spritz, Campari Tonic,', 'Garibaldi, Hugo Spritz e molti altri', 'aperitivi.'] },
  { title: 'COCKTAIL D’AUTORE', lines: ['Combinazioni contemporanee con', 'ingredienti, tecniche e presentazioni', 'originali: tante idee da scoprire.'] },
  { title: 'NUOVI CLASSICI', lines: ['Penicillin, Paper Plane, Naked &', 'Famous e molte altre ricette moderne.'] },
  { title: 'CREMOSI E CAFFÈ', lines: ['Espresso Martini, White Russian,', 'Alexander e molti altri drink cremosi', 'o al caffè.'] },
  { title: 'SHOT E FESTE', lines: ['B-52, Kamikaze, Lemon Drop e molti', 'altri shot per feste e occasioni', 'speciali.'] },
  { title: 'COCKTAIL ANALCOLICI', lines: ['Virgin Mojito, NoGroni botanico e', 'molte altre idee senza alcol.'] },
  { title: 'COLLEZIONE MODERNA', lines: ['Una ricca raccolta di ricette', 'contemporanee e nuove', 'interpretazioni per la carta cocktail di', 'oggi.'] },
];

const escapeXml = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const firstRowY = 470;
const rowHeight = 335;
const height = firstRowY + rows.length * rowHeight + 25;

const rowSvg = rows.map((row, index) => {
  const y = firstRowY + index * rowHeight;
  const imagePath = path.join(root, 'design', 'volumi', `vol-${String(index + 1).padStart(2, '0')}.png`);
  const cover = fs.readFileSync(imagePath).toString('base64');
  const lines = row.lines.map((line, lineIndex) =>
    `<text x="370" y="${y + 183 + lineIndex * 38}">${escapeXml(line)}</text>`
  ).join('\n');
  return `
    <ellipse cx="195" cy="${y + 158}" rx="165" ry="162" fill="#f6d5b9" opacity=".38"/>
    <image x="70" y="${y}" width="250" height="320" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,${cover}"/>
    <rect x="365" y="${y + 62}" width="43" height="3" fill="#bd6914"/>
    <text x="429" y="${y + 73}" font-family="Impact, Arial Narrow, sans-serif" font-size="28" fill="#985009">VOLUME ${String(index + 1).padStart(2, '0')}</text>
    <text x="370" y="${y + 132}" font-family="Impact, Arial Narrow, sans-serif" font-size="44" fill="#17120f">${escapeXml(row.title)}</text>
    <g font-family="Arial, sans-serif" font-size="31" font-weight="700" fill="#1d1712">${lines}</g>
    <rect x="70" y="${y + 329}" width="918" height="2" fill="#ca8c5e" opacity=".28"/>`;
}).join('\n');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1058" height="${height}" viewBox="0 0 1058 ${height}">
  <defs>
    <linearGradient id="background" x2="0" y2="1">
      <stop stop-color="#fce0c8"/>
      <stop offset=".5" stop-color="#ffead5"/>
      <stop offset="1" stop-color="#fce5d0"/>
    </linearGradient>
    <linearGradient id="previousEdge"><stop stop-color="#fad8b6"/><stop offset=".5" stop-color="#fce7ce"/><stop offset="1" stop-color="#f9d6b2"/></linearGradient>
    <linearGradient id="nextEdge"><stop stop-color="#fdd6b6"/><stop offset=".5" stop-color="#ffe5ce"/><stop offset="1" stop-color="#fbd5b2"/></linearGradient>
    <linearGradient id="topFade" x2="0" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
    <linearGradient id="bottomFade" x2="0" y2="1"><stop stop-color="black"/><stop offset="1" stop-color="white"/></linearGradient>
    <mask id="topEdgeMask"><rect width="1058" height="150" fill="url(#topFade)"/></mask>
    <mask id="bottomEdgeMask"><rect y="${height - 150}" width="1058" height="150" fill="url(#bottomFade)"/></mask>
    <radialGradient id="glow"><stop stop-color="#fff5e9" stop-opacity=".65"/><stop offset="1" stop-color="#fff5e9" stop-opacity="0"/></radialGradient>
    <linearGradient id="copper" x2="0" y2="1"><stop stop-color="#df8014"/><stop offset=".55" stop-color="#b25d09"/><stop offset="1" stop-color="#713300"/></linearGradient>
    <linearGradient id="rule"><stop stop-color="#a75008" stop-opacity="0"/><stop offset=".18" stop-color="#a75008"/><stop offset=".5" stop-color="#f5a526"/><stop offset=".82" stop-color="#a75008"/><stop offset="1" stop-color="#a75008" stop-opacity="0"/></linearGradient>
    <filter id="shadow" x="-15%" y="-20%" width="130%" height="150%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.5" result="blur"/><feOffset in="blur" dy="5" result="offset"/><feComponentTransfer in="offset" result="fade"><feFuncA type="linear" slope=".45"/></feComponentTransfer><feMerge><feMergeNode in="fade"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="1058" height="${height}" fill="url(#background)"/>
  <ellipse cx="529" cy="260" rx="550" ry="500" fill="url(#glow)"/>
  <rect width="1058" height="150" fill="url(#previousEdge)" mask="url(#topEdgeMask)"/>
  <rect y="${height - 150}" width="1058" height="150" fill="url(#nextEdge)" mask="url(#bottomEdgeMask)"/>
  <text x="529" y="82" font-family="Impact, Arial Narrow, sans-serif" font-size="29" text-anchor="middle" fill="#99510d">IL KIT COMPLETO</text>
  <g font-family="Impact, Arial Narrow, sans-serif" font-size="96" text-anchor="middle" fill="url(#copper)" filter="url(#shadow)">
    <text x="529" y="190">Cosa trovi nel</text>
    <text x="529" y="285">Kit Completo?</text>
  </g>
  <rect x="160" y="305" width="738" height="3" fill="url(#rule)"/>
  <text x="529" y="357" font-family="Arial, sans-serif" font-size="34" font-weight="700" text-anchor="middle" fill="#15110e">312 schede visive in 13 volumi.</text>
  <g font-family="Arial, sans-serif" font-size="28" text-anchor="middle" fill="#17120f">
    <text x="529" y="395">I cocktail citati sono solo alcuni esempi.</text>
    <text x="529" y="428">Ogni volume contiene molte altre ricette.</text>
  </g>
  ${rowSvg}
</svg>`;

const outputPath = path.join(root, 'design', '04-volumi.svg');
fs.writeFileSync(outputPath, svg);
console.log(`Generated ${outputPath} (${1058}x${height})`);
