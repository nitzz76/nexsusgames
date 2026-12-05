import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomUUID, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import './dist/engine.js';

const root=fileURLToPath(new URL('./',import.meta.url));
const dataDir=path.resolve(process.env.ARCADE_DATA_DIR||path.join(root,'.data'));
await mkdir(dataDir,{recursive:true});
const db=new DatabaseSync(path.join(dataDir,'arcade.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rounds(id TEXT PRIMARY KEY,player TEXT NOT NULL,game TEXT NOT NULL,seed INTEGER NOT NULL,started INTEGER NOT NULL,score INTEGER,duration_ms INTEGER,actions_count INTEGER);
CREATE INDEX IF NOT EXISTS ranks ON rounds(game,score DESC);
CREATE TABLE IF NOT EXISTS ratings(player TEXT NOT NULL,game TEXT NOT NULL,stars INTEGER NOT NULL,PRIMARY KEY(player,game));
CREATE TABLE IF NOT EXISTS player_accounts(name TEXT PRIMARY KEY, pin_hash TEXT NOT NULL, player_id TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admin_sessions(token TEXT PRIMARY KEY, created INTEGER NOT NULL);`);
try{db.exec('ALTER TABLE rounds ADD COLUMN duration_ms INTEGER');}catch{}
try{db.exec('ALTER TABLE rounds ADD COLUMN actions_count INTEGER');}catch{}

const ADMIN_USER=process.env.ARCADE_ADMIN_USER||'admin';
const ADMIN_PASS=process.env.ARCADE_ADMIN_PASS||'admin@123';
const hashSecret=(secret,salt='pocket-arcade-local')=>scryptSync(String(secret),salt,32).toString('hex');
const safeEq=(a,b)=>{const ba=Buffer.from(String(a)),bb=Buffer.from(String(b));return ba.length===bb.length&&timingSafeEqual(ba,bb);};

if(process.argv.includes('--admin')){
  console.log('Players');console.table(db.prepare('SELECT name,id FROM players ORDER BY name').all());
  console.log('Scores');console.table(db.prepare('SELECT p.name,r.game,r.score,ROUND(COALESCE(r.duration_ms,0)/1000.0,1) AS seconds,datetime(r.started/1000,\'unixepoch\') AS started_utc FROM rounds r JOIN players p ON p.id=r.player WHERE score IS NOT NULL ORDER BY started DESC LIMIT 100').all());
  console.log('Ratings');console.table(db.prepare('SELECT p.name,r.game,r.stars FROM ratings r JOIN players p ON p.id=r.player ORDER BY r.game,p.name').all());
  db.close();process.exit(0);
}
const {specs,verify}=globalThis.ArcadeRules;
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm'};
function getCookie(req,name){
  const m=(req.headers.cookie||'').match(new RegExp('(?:^|;\\s*)'+name+'=([a-f\\d-]{36})(?:;|$)'));
  return m?.[1]||null;
}
function isAdmin(req){
  const tok=getCookie(req,'arcade_admin_session');
  if(!tok)return false;
  return Boolean(db.prepare('SELECT token FROM admin_sessions WHERE token=?').get(tok));
}
function api(op,body,req,res){
  if(op==='admin-status')return {authenticated:isAdmin(req)};
  if(op==='admin-login'){
    const u=String(body.username||'').trim(),p=String(body.password||'');
    if(!safeEq(u,ADMIN_USER)||!safeEq(p,ADMIN_PASS))throw Error('Invalid admin credentials');
    const tok=randomUUID();
    db.prepare('INSERT INTO admin_sessions VALUES(?,?)').run(tok,Date.now());
    res.setHeader('Set-Cookie','arcade_admin_session='+tok+'; Path=/; HttpOnly; SameSite=Strict');
    return {ok:true};
  }
  if(op==='admin-logout'){
    const tok=getCookie(req,'arcade_admin_session');
    if(tok)db.prepare('DELETE FROM admin_sessions WHERE token=?').run(tok);
    res.setHeader('Set-Cookie','arcade_admin_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict');
    return {ok:true};
  }
  if(op==='admin-clear'){
    if(!isAdmin(req))throw Error('Admin authentication required');
    db.exec('DELETE FROM rounds; DELETE FROM ratings; DELETE FROM players WHERE id NOT IN (SELECT player_id FROM player_accounts);');
    return {ok:true};
  }
  if(op==='admin-report'){
    if(!isAdmin(req))throw Error('Admin authentication required');
    const summary=db.prepare(`
      SELECT p.name AS player,
             COUNT(r.id) AS rounds,
             COUNT(r.id) AS completed_rounds,
             MAX(r.score) AS best_score,
             ROUND(AVG(r.score), 1) AS avg_score,
             SUM(COALESCE(r.duration_ms,0)) AS total_ms,
             ROUND(AVG(CASE WHEN r.duration_ms > 0 THEN r.duration_ms END), 0) AS avg_ms,
             MAX(r.started) AS last_played
      FROM players p
      JOIN rounds r ON r.player=p.id AND r.score IS NOT NULL
      GROUP BY p.id
      ORDER BY total_ms DESC, best_score DESC
    `).all();
    const results=db.prepare(`
      SELECT r.id, p.name AS player, r.game, r.score, COALESCE(r.duration_ms,0) AS duration_ms,
             COALESCE(r.actions_count,0) AS actions_count, r.seed, r.started
      FROM rounds r
      JOIN players p ON p.id=r.player
      WHERE r.score IS NOT NULL
      ORDER BY r.started DESC
      LIMIT 300
    `).all();
    return {summary,results};
  }
  if(op==='player-login'){
    const name=String(body.name||'').trim().slice(0,24);
    const pin=String(body.pin||'').trim();
    if(!name)throw Error('Player name is required');
    if(pin.length<4)throw Error('PIN must be at least 4 characters');
    const acc=db.prepare('SELECT * FROM player_accounts WHERE lower(name)=lower(?)').get(name);
    let pid;
    if(acc){
      if(!safeEq(hashSecret(pin,acc.player_id),acc.pin_hash))throw Error('Incorrect PIN for '+acc.name);
      pid=acc.player_id;
    }else{
      pid=randomUUID();
      db.prepare('INSERT INTO players VALUES(?,?)').run(pid,name);
      db.prepare('INSERT INTO player_accounts VALUES(?,?,?)').run(name,hashSecret(pin,pid),pid);
    }
    res.setHeader('Set-Cookie','arcade_session='+pid+'; Path=/; HttpOnly; SameSite=Strict');
    return {ok:true,name:acc?acc.name:name};
  }
  if(op==='player-logout'){
    const pid=randomUUID();
    db.prepare('INSERT INTO players VALUES(?,?)').run(pid,'Player');
    res.setHeader('Set-Cookie','arcade_session='+pid+'; Path=/; HttpOnly; SameSite=Strict');
    return {ok:true};
  }

  let id=getCookie(req,'arcade_session');
  if(!id||!db.prepare('SELECT id FROM players WHERE id=?').get(id)){
    id=randomUUID();db.prepare('INSERT INTO players VALUES(?,?)').run(id,'Player');
    res.setHeader('Set-Cookie','arcade_session='+id+'; Path=/; HttpOnly; SameSite=Strict');
  }
  const {game}=body;
  const partnerRating=op==='rate'&&typeof game==='string'&&/^(?:ftg-[0-9]{1,10}|pzl-[a-z0-9-]+)$/.test(game);
  if(op!=='finish'&&!partnerRating&&!Object.hasOwn(specs,game))throw Error('Unknown game');
  if(op==='leaders'){
    return {rows:db.prepare('SELECT p.name,max(r.score) AS score FROM rounds r JOIN players p ON p.id=r.player WHERE game=? AND score IS NOT NULL GROUP BY p.id ORDER BY score DESC,p.name,p.id LIMIT 10').all(game)};
  }
  if(typeof body.name==='string'){
    const isAccount=db.prepare('SELECT 1 FROM player_accounts WHERE player_id=?').get(id);
    if(!isAccount)db.prepare('UPDATE players SET name=? WHERE id=?').run(body.name.trim().slice(0,24)||'Player',id);
  }
  if(op==='start'){
    const run=randomUUID(),seed=randomInt(0,2**32);
    db.prepare('INSERT INTO rounds(id,player,game,seed,started,duration_ms) VALUES(?,?,?,?,?,0)').run(run,id,game,seed,Date.now());
    return {id:run,seed};
  }
  if(op==='rate'){
    if(!Number.isInteger(body.value)||body.value<1||body.value>5)throw Error('Invalid rating');
    db.prepare('INSERT INTO ratings VALUES(?,?,?) ON CONFLICT(player,game) DO UPDATE SET stars=excluded.stars').run(id,game,body.value);return {ok:true};
  }
  if(op==='finish'){
    const run=db.prepare('SELECT * FROM rounds WHERE player=? AND id=?').get(id,body.id);
    if(!run)throw Error('Unknown round');if(run.score!==null)return {score:run.score};
    const elapsed=Math.max(0,Date.now()-run.started);
    const score=verify(run.game,run.seed,body.actions,elapsed);
    const moves=Array.isArray(body.actions)?body.actions.length:0;
    db.prepare('UPDATE rounds SET score=?,duration_ms=?,actions_count=? WHERE id=? AND score IS NULL').run(score,elapsed,moves,run.id);
    return {score};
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
    if(!/^(?:(?:art|puzzles)\/)?[a-z0-9-]+\.(?:html|css|js|png|svg|wasm)$/.test(name)){res.writeHead(404).end();return;}
    const bytes=await readFile(path.join(root,'dist',name));res.writeHead(200,{'Content-Type':mime[path.extname(name)],'X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:bytes);
  }catch(err){send(err.code==='ENOENT'?404:400,{error:err.code==='ENOENT'?'Not found':err.message});}
});
server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('Pocket Arcade running at http://127.0.0.1:'+server.address().port));
