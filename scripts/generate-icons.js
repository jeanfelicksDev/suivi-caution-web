// Génère les icônes de l'application (PWA, raccourci bureau, iOS) à partir d'un SVG.
// Style : carré bleu marine arrondi, emblème maritime blanc, « DSM » en gras et
// « SUIVI CAUTION » dessous.
// Usage : node scripts/generate-icons.js
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const DOSSIER_PUBLIC = path.join(__dirname, '..', 'public');
const VERSION = 'v3'; // Change le nom des fichiers pour forcer la mise à jour sur les appareils
const POLICE = 'Segoe UI, Arial, Helvetica, sans-serif';

/** Emblème : porte-conteneurs sur une vague, centré horizontalement, à la hauteur cy. */
function embleme(cy) {
  return `
  <g transform="translate(256 ${cy})" fill="#ffffff">
    <rect x="-62" y="-50" width="36" height="24" rx="3"/>
    <rect x="-22" y="-50" width="36" height="24" rx="3" opacity="0.85"/>
    <rect x="-42" y="-76" width="36" height="24" rx="3" opacity="0.85"/>
    <rect x="18" y="-50" width="36" height="24" rx="3"/>
    <rect x="58" y="-74" width="20" height="48" rx="3"/>
    <path d="M-96 -20 H104 L84 18 H-80 Z"/>
  </g>
  <path transform="translate(256 ${cy})" d="M-104 36 q 26 -16 52 0 t 52 0 t 52 0 t 52 0"
    fill="none" stroke="#7dd3fc" stroke-width="9" stroke-linecap="round"/>`;
}

/**
 * plein = true : fond carré plein (icône « maskable », iOS), contenu dans la zone sûre de 80 %.
 * plein = false : carré arrondi sur fond transparent (raccourci bureau, navigateur).
 */
function svgIcone(plein) {
  const echelle = plein ? 0.8 : 0.92;
  const decalage = (512 * (1 - echelle)) / 2;
  const forme = plein
    ? { x: 0, y: 0, cote: 512, rayon: 0 }
    : { x: 16, y: 16, cote: 480, rayon: 108 };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="fond" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#274a78"/>
      <stop offset="0.55" stop-color="#1d3557"/>
      <stop offset="1" stop-color="#0f1f38"/>
    </linearGradient>
    <linearGradient id="reflet" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.14"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="${forme.x}" y="${forme.y}" width="${forme.cote}" height="${forme.cote}" rx="${forme.rayon}" fill="url(#fond)"/>
  <rect x="${forme.x}" y="${forme.y}" width="${forme.cote}" height="${forme.cote}" rx="${forme.rayon}" fill="url(#reflet)"/>
  <g transform="translate(${decalage} ${decalage}) scale(${echelle})">
    ${embleme(150)}
    <text x="256" y="330" text-anchor="middle" fill="#ffffff"
      font-family="${POLICE}" font-weight="800" font-size="128" letter-spacing="6">DSM</text>
    <text x="256" y="398" text-anchor="middle" fill="#ffffff" fill-opacity="0.9"
      font-family="${POLICE}" font-weight="700" font-size="40" letter-spacing="5">SUIVI CAUTION</text>
  </g>
</svg>`;
}

const SORTIES = [
  { fichier: `icon-512x512-${VERSION}.png`, taille: 512, plein: false },
  { fichier: `icon-192x192-${VERSION}.png`, taille: 192, plein: false },
  { fichier: `icon-maskable-512x512-${VERSION}.png`, taille: 512, plein: true },
  { fichier: 'apple-touch-icon.png', taille: 180, plein: true },
];

const TAILLES_FAVICON = [16, 32, 48];

function rendrePng(plein, taille) {
  return sharp(Buffer.from(svgIcone(plein)), { density: 144 }).resize(taille, taille).png().toBuffer();
}

/** Fichier .ico contenant des images PNG (format accepté par tous les navigateurs actuels). */
function assemblerIco(images) {
  const entete = Buffer.alloc(6);
  entete.writeUInt16LE(0, 0);
  entete.writeUInt16LE(1, 2);
  entete.writeUInt16LE(images.length, 4);
  let position = 6 + 16 * images.length;
  const repertoire = images.map(({ taille, png }) => {
    const entree = Buffer.alloc(16);
    entree.writeUInt8(taille, 0);
    entree.writeUInt8(taille, 1);
    entree.writeUInt16LE(1, 4);
    entree.writeUInt16LE(32, 6);
    entree.writeUInt32LE(png.length, 8);
    entree.writeUInt32LE(position, 12);
    position += png.length;
    return entree;
  });
  return Buffer.concat([entete, ...repertoire, ...images.map(i => i.png)]);
}

async function genererIcones() {
  for (const { fichier, taille, plein } of SORTIES) {
    fs.writeFileSync(path.join(DOSSIER_PUBLIC, fichier), await rendrePng(plein, taille));
    console.log(`public/${fichier} (${taille} px)`);
  }
  const images = await Promise.all(TAILLES_FAVICON.map(async taille => ({ taille, png: await rendrePng(false, taille) })));
  fs.writeFileSync(path.join(__dirname, '..', 'app', 'favicon.ico'), assemblerIco(images));
  console.log(`app/favicon.ico (${TAILLES_FAVICON.join(', ')} px)`);
}

genererIcones().catch(err => {
  console.error('Échec de la génération des icônes :', err);
  process.exit(1);
});
