import {readFile, writeFile} from 'node:fs/promises';
import '../dist/engine.js';

const dist = new URL('../dist/', import.meta.url);
const home = await readFile(new URL('index.html', dist), 'utf8');
for (const [id, [title, , description]] of Object.entries(ArcadeRules.specs)) {
  const page = home
    .replace(/<title>.*?<\/title>/, `<title>${title} · Pocket Arcade</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${description}">`)
    .replace('<body>', `<body class="game-page" data-game="${id}">`)
    .replaceAll('href="#arcade"', 'href="./#arcade"')
    .replaceAll('href="#leaderboards"', 'href="./#leaderboards"')
    .replaceAll('href="#favorites"', 'href="./#favorites"');
  await writeFile(new URL(`play-${id}.html`, dist), page);
}
