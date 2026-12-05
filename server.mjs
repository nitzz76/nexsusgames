import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomUUID, randomInt } from 'node:crypto';
import path from 'node:path';
import './dist/engine.js';

const root=fileURLToPath(new URL('./',import.meta.url));
const dataDir=path.resolve(process.env.ARCADE_DATA_DIR||path.join(root,'.data'));
await mkdir(dataDir,{recursive:true});
const db=new DatabaseSync(path.join(dataDir,'arcade.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rounds(id TEXT PRIMARY KEY,player TEXT NOT NULL,game TEXT NOT NULL,seed INTEGER NOT NULL,started INTEGER NOT NULL,score INTEGER);
CREATE INDEX IF NOT EXISTS ranks ON rounds(game,score DESC);
CREATE TABLE IF NOT EXISTS ratings(player TEXT NOT NULL,game TEXT NOT NULL,stars INTEGER NOT NULL,PRIMARY KEY(player,game));`);
if(process.argv.includes('--admin')){
  console.log('Players');console.table(db.prepare('SELECT name,id FROM players ORDER BY name').all());
  console.log('Scores');console.table(db.prepare('SELECT p.name,r.game,r.score,datetime(r.started/1000,\'unixepoch\') AS started_utc FROM rounds r JOIN players p ON p.id=r.player WHERE score IS NOT NULL ORDER BY started DESC LIMIT 100').all());
  console.log('Ratings');console.table(db.prepare('SELECT p.name,r.game,r.stars FROM ratings r JOIN players p ON p.id=r.player ORDER BY r.game,p.name').all());
  db.close();process.exit(0);
}
const {specs,verify}=globalThis.ArcadeRules;
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
function api(op,body,req,res){
  let id=(req.headers.cookie||'').match(/(?:^|;\s*)arcade_session=([a-f\d-]{36})(?:;|$)/)?.[1];
  if(!id||!db.prepare('SELECT id FROM players WHERE id=?').get(id)){
    id=randomUUID();db.prepare('INSERT INTO players VALUES(?,?)').run(id,'Player');
    res.setHeader('Set-Cookie','arcade_session='+id+'; Path=/; HttpOnly; SameSite=Strict');
  }
  const {game}=body;
  const partnerRating=op==='rate'&&typeof game==='string'&&/^ftg-[0-9]{1,10}$/.test(game);
  if(op!=='finish'&&!partnerRating&&!Object.hasOwn(specs,game))throw Error('Unknown game');
  if(op==='leaders'){
    return {rows:db.prepare('SELECT p.name,max(r.score) AS score FROM rounds r JOIN players p ON p.id=r.player WHERE game=? AND score IS NOT NULL GROUP BY p.id ORDER BY score DESC,p.name,p.id LIMIT 10').all(game)};
  }
  if(typeof body.name==='string')db.prepare('UPDATE players SET name=? WHERE id=?').run(body.name.trim().slice(0,24)||'Player',id);
  if(op==='start'){
    const run=randomUUID(),seed=randomInt(0,2**32);
    db.prepare('INSERT INTO rounds(id,player,game,seed,started) VALUES(?,?,?,?,?)').run(run,id,game,seed,Date.now());
    return {id:run,seed};
  }
  if(op==='rate'){
    if(!Number.isInteger(body.value)||body.value<1||body.value>5)throw Error('Invalid rating');
    db.prepare('INSERT INTO ratings VALUES(?,?,?) ON CONFLICT(player,game) DO UPDATE SET stars=excluded.stars').run(id,game,body.value);return {ok:true};
  }
  if(op==='finish'){
    const run=db.prepare('SELECT * FROM rounds WHERE player=? AND id=?').get(id,body.id);
    if(!run)throw Error('Unknown round');if(run.score!==null)return {score:run.score};
    const score=verify(run.game,run.seed,body.actions,Date.now()-run.started);
    db.prepare('UPDATE rounds SET score=? WHERE id=? AND score IS NULL').run(score,run.id);return {score};
  }
  throw Error('Unknown request');
}
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),send=(code,object)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(object));};
  try{
    if(url.pathname==='/api/status'){send(200,{local:true});return;}
    if(url.pathname.startsWith('/api/')){
      if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')||(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)){send(403,{error:'Invalid request'});return;}
      let body='';for await(const buf of req){body+=buf;if(body.length>250000){send(413,{error:'Round too large'});return;}}
      send(200,api(url.pathname.slice(5),JSON.parse(body),req,res));return;
    }
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(!/^(?:art\/)?[a-z0-9-]+\.(?:html|css|js|png|svg)$/.test(name)){res.writeHead(404).end();return;}
    const bytes=await readFile(path.join(root,'dist',name));res.writeHead(200,{'Content-Type':mime[path.extname(name)],'X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:bytes);
  }catch(err){send(err.code==='ENOENT'?404:400,{error:err.code==='ENOENT'?'Not found':err.message});}
});
server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('Pocket Arcade running at http://127.0.0.1:'+server.address().port));
