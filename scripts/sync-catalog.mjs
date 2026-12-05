import {writeFile,rename} from 'node:fs/promises';

// FreeToGame permits commercial and personal reuse of its catalog data with an active attribution link.
// https://www.freetogame.com/api-doc
const endpoint='https://www.freetogame.com/api/games?platform=browser';
const response=await fetch(endpoint,{signal:AbortSignal.timeout(30000)});
if(!response.ok)throw Error('Catalog request failed (HTTP '+response.status+')');
const listings=await response.json();
if(!Array.isArray(listings)||!listings.length)throw Error('The feed returned no browser games.');
const games=new Map();
for(const row of listings){
  const link=new URL(row.game_url);
  if(!Number.isSafeInteger(row.id)||row.id<=0||!row.title?.trim()||!row.genre?.trim()||
      !/browser/i.test(row.platform)||link.origin!=='https://www.freetogame.com'||
      !link.pathname.startsWith('/open/')||link.username||link.password)throw Error('Unexpected catalog entry '+row.id);
  games.set(row.id,[row.id,row.title.trim(),row.genre.trim(),link.href]);
}
const data=JSON.stringify({updated:new Date().toISOString(),games:[...games.values()]})
  .replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
const file=new URL('../dist/directory-data.js',import.meta.url);
const temporary=new URL('./directory-data.'+process.pid+'.tmp',file);
await writeFile(temporary,'globalThis.WebDirectory='+data+';\n');
await rename(temporary,file);
console.log('Saved '+games.size+' browser game listings.');
