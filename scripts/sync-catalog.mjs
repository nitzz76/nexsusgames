import {mkdir,writeFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';

const origin='https://www.chiark.greenend.org.uk/~sgtatham/puzzles/';
const output=new URL('../dist/puzzles/',import.meta.url);
async function get(relative,binary=false){
  for(let attempt=1;;attempt++){
    try{
      const response=await fetch(new URL(relative,origin),{signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error(relative+' returned HTTP '+response.status);
      return binary?Buffer.from(await response.arrayBuffer()):await response.text();
    }catch(error){if(attempt>=3)throw error;await wait(attempt*800);}
  }
}
const source=await get('');
const games=[...source.matchAll(/<span class="puzzle"><table><tr><th[^>]*>([^<]+)<\/th>[\s\S]*?href="js\/([a-z]+)\.html"[\s\S]*?src="([a-z-]+\.png)"[\s\S]*?<\/table><\/span>/g)]
  .map(([,title,id,image])=>({title,id,image}));
if(games.length<40||new Set(games.map(g=>g.id)).size!==games.length)throw Error('Unexpected puzzle index');
await mkdir(output,{recursive:true});
const licence=await get('doc/licence.html');
if(!licence.includes('Permission is hereby granted'))throw Error('License notice missing');
// Keep the full original copyright and license, without the documentation navigation.
const licenseBody=licence.match(/<h1[\s\S]*?(?=<hr)/i)?.[0];
if(!licenseBody?.includes('INFRINGEMENT')&&!licenseBody?.includes('INFRINGEMENT'.toLowerCase()))throw Error('Incomplete license');
await writeFile(new URL('license.html',output),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Puzzle license</title><body>'+licenseBody+'<p><a href="../#arcade">Back to Pocket Arcade</a></p></body></html>');
let index=0;
async function download(){
  while(index<games.length){
    const {id,image}=games[index++];
    const [html,js,wasm,png]=await Promise.all([get('js/'+id+'.html'),get('js/'+id+'.js',true),get('js/'+id+'.wasm',true),get(image,true)]);
    if(!html.includes('id="puzzlecanvas"')||!js.includes(Buffer.from(id+'.wasm'))||wasm.readUInt32BE(0)!==0x0061736d||png.readUInt32BE(0)!==0x89504e47)throw Error('Unexpected assets for '+id);
    const menu=html.match(/<main id="puzzle"[\s\S]*?<\/main>/)?.[0];
    const instructions=html.match(/<\/details>[\s\S]*?<hr\s*\/?>([\s\S]*?)<p align="center">/i)?.[1];
    const css=html.match(/<style[^>]*>([\s\S]*?)<\/style>/i)?.[1];
    if(!menu||!instructions||!css)throw Error('Unexpected player layout for '+id);
    const cleanHelp=instructions.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi,'$1');
    const page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+id+' · Pocket Arcade</title><style>'+css+'</style><link rel="stylesheet" href="player.css"><script src="'+id+'.js" defer></script><script src="player.js" defer></script></head><body>'+menu+'<p id="apology" role="status">Loading puzzle…</p><details class="help"><summary>How to play</summary>'+cleanHelp+'</details></body></html>';
    await Promise.all([writeFile(new URL(id+'.html',output),page),writeFile(new URL(id+'.js',output),js),writeFile(new URL(id+'.wasm',output),wasm),writeFile(new URL(id+'.png',output),png)]);
  }
}
await Promise.all([download(),download()]);
const manifest=games.map(({id,title})=>[id,title]);
await writeFile(new URL('../puzzle-catalog.js',output),'globalThis.PocketPuzzles='+JSON.stringify(manifest)+';\n');
console.log('Bundled '+games.length+' local puzzle players, screenshots and the upstream license.');
