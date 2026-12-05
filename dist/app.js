const $=id=>document.getElementById(id);
const icon=n=>'<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const art=id=>'art/'+id+'.png';
const games=ArcadeRules.specs;
const pageGame=document.body.dataset.game;
const gameHref=id=>'play-'+id+'.html';
const artMarkup=(id,cls='')=>'<img class="'+cls+'" src="'+art(id)+'" alt="">';
const genres={Arcade:'#fa9372',Puzzle:'#b999fa',Logic:'#b999fa',Number:'#62d9be',Tile:'#ffc368',Board:'#79b8fa',Memory:'#ffc368',Word:'#62d9be',Strategy:'#79b8fa',Platformer:'#fc9bc4',Sports:'#92e5a8'};
const newGames=['car','chess','moto','metro','cross','wave','slice','climb','penalty','crowd','drift','runner','hoop','pong','merge','mines'];
const catalog=[...newGames,...Object.keys(games).filter(id=>!newGames.includes(id))];
const featureIds=['moto','metro','wave','slice','drift'];
const heroLines=['Jump ramps and hold wheelies over neon gaps.','Switch tracks, jump barriers, grab coins.','Climb and dive through neon spike tunnels.','Slash flying fruit and dodge bombs!','Dodge traffic. Chase your high score.'];
let feature=0,boardGame='drift',boardScope='',boardRevision=0,toastTimer;
let soundOn=Store.get('sound',true),audioCtx;
let theme=Store.get('theme','dark');
function applyTheme(){
  document.documentElement.dataset.theme=theme;
  const btn=$('theme-toggle');
  if(btn){
    btn.innerHTML=icon(theme==='light'?'moon':'sun');
    btn.setAttribute('aria-label',theme==='light'?'Switch to dark theme':'Switch to light theme');
    btn.setAttribute('title',theme==='light'?'Dark mode':'Light mode');
  }
}
applyTheme();
if($('theme-toggle'))$('theme-toggle').onclick=()=>{
  theme=theme==='light'?'dark':'light';
  Store.put('theme',theme);
  applyTheme();
  const frame=$('puzzle-frame');
  if(frame?.contentDocument)frame.contentDocument.documentElement.dataset.theme=theme;
};
function tone(hz,dur=0.09,type='triangle',vol=0.04,endHz=null,delay=0){
  if(!soundOn)return;
  try{
    audioCtx??=new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
    const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type=type;o.frequency.setValueAtTime(hz,t);
    if(endHz)o.frequency.exponentialRampToValueAtTime(Math.max(40,endHz),t+dur);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+dur+0.01);
  }catch{}
}
function beep(hz=440){tone(hz,0.08,'triangle',0.035);}
function sfx(kind){
  if(!soundOn)return;
  if(kind==='jump')tone(220,0.14,'triangle',0.05,540);
  else if(kind==='coin'){tone(660,0.08,'sine',0.05,880);tone(988,0.11,'sine',0.04,null,0.06);}
  else if(kind==='hit')tone(190,0.09,'triangle',0.05,85);
  else if(kind==='slash')tone(720,0.1,'sawtooth',0.03,200);
  else if(kind==='move')tone(340,0.04,'sine',0.025,260);
  else if(kind==='win'){tone(523,0.1,'triangle',0.05);tone(659,0.1,'triangle',0.05,null,0.09);tone(784,0.18,'triangle',0.05,null,0.18);}
  else if(kind==='over'){tone(320,0.14,'sawtooth',0.04,220);tone(210,0.22,'sawtooth',0.04,110,0.13);}
  else beep();
}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400);}
function soundButton(){$('sound').innerHTML=icon(soundOn?'sound':'mute');$('sound').setAttribute('aria-label',soundOn?'Mute sound':'Enable sound');$('sound').setAttribute('aria-pressed',String(soundOn));}
$('sound').onclick=()=>{soundOn=!soundOn;Store.put('sound',soundOn);soundButton();beep();};
const route=()=>pageGame?'play':location.hash.startsWith('#puzzle/')?'puzzle':location.hash.startsWith('#leaderboards')?'leaderboards':location.hash==='#favorites'?'favorites':location.hash==='#admin'?'admin':'arcade';
function selectBoard(){
  const id=location.hash.split('/')[1];
  if(Object.hasOwn(games,id)){boardGame=id;boardScope='';}
}
function hero(){
  const id=featureIds[feature],parts=games[id][0].split(' ');
  return '<div class="hero"><img class="hero-art" src="'+art(feature===0?'hero':id)+'" alt=""><div class="hero-shade"></div><div class="hero-copy"><div class="feature-tag">'+icon('bolt')+'Featured game</div><h1>'+parts[0]+' <span>'+parts.slice(1).join(' ')+'</span></h1><p>'+heroLines[feature]+'</p><a class="primary" href="'+gameHref(id)+'">'+icon('play')+'Play now</a></div><div class="hero-dots">'+featureIds.map((n,i)=>'<button class="'+(i===feature?'selected':'')+'" data-feature="'+i+'" aria-label="Feature '+games[n][0]+'" aria-pressed="'+(i===feature)+'"></button>').join('')+'</div></div>';
}
async function leaderboard(){
  const version=++boardRevision;await Store.ready;if(version!==boardRevision||route()!=='leaderboards')return;
  boardScope||=Store.localServer?'server':Store.user&&!newGames.includes(boardGame)?'shared':'device';
  $('main').innerHTML='<section class="subpage"><div class="title-row"><h1>Leaderboards</h1></div><div class="board-choice"><select id="board-game" aria-label="Leaderboard game">'+Object.entries(games).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')+'</select><select id="scope" aria-label="Leaderboard scope"><option value="device">This device</option>'+(Store.localServer?'<option value="server">Local server</option>':'')+(Store.localOnly?'':'<option value="shared">Online players</option>')+'</select></div><div id="results" aria-live="polite"><p>Loading scores…</p></div></section>';
  $('board-game').value=boardGame;$('scope').value=boardScope;
  $('board-game').onchange=e=>{boardGame=e.target.value;boardScope='';leaderboard();};$('scope').onchange=e=>{boardScope=e.target.value;leaderboard();};
  try{const rows=await Store.leaders(boardGame,boardScope);if(version!==boardRevision||!$('results'))return;
    $('results').innerHTML=rows.length?'<table class="rank-table"><thead><tr><th>Rank</th><th>Player</th><th>Score</th></tr></thead><tbody>'+rows.map((r,i)=>'<tr><td>'+String(i+1).padStart(2,'0')+'</td><td>'+esc(r.name)+'</td><td>'+Number(r.score).toLocaleString()+'</td></tr>').join('')+'</tbody></table>':'<p class="empty">No scores yet for '+games[boardGame][0]+'.</p><a class="primary" href="'+gameHref(boardGame)+'">'+icon('play')+'Play now</a>';
  }catch{if(version===boardRevision&&$('results'))$('results').innerHTML='<p class="empty">Online rankings are unavailable. Select This device to see your saved scores.</p>';}
}
function fmtDuration(ms){
  const sec=Math.max(0,(ms||0)/1000);
  const m=Math.floor(sec/60),rem=(sec%60).toFixed(1);
  return m?(m+'m '+rem+'s'):(rem+'s');
}
async function adminView(){
  $('main').innerHTML='<section class="subpage admin-page"><div class="title-row"><h1>Admin Dashboard</h1></div><p>Checking admin session…</p></section>';
  let status={authenticated:false};
  try{status=await Store.adminStatus();}catch{}
  if(route()!=='admin')return;
  if(!status.authenticated){
    $('main').innerHTML='<section class="admin-login-shell"><div class="admin-login-box">'+
      '<div class="admin-badge">'+icon('user')+'<span>Admin Portal</span></div>'+
      '<h1>Admin Login</h1>'+
      '<p class="admin-sub">Sign in to view hidden playing-time attributes and detailed player reports.</p>'+
      '<form id="admin-page-form" class="profile-form">'+
      '<label>Admin username<input class="field" id="adm-user" required autocomplete="username" placeholder="Enter admin username"></label>'+
      '<label>Admin password<input class="field" type="password" id="adm-pass" required autocomplete="current-password" placeholder="Enter admin password"></label>'+
      '<span class="msg" id="adm-msg" role="status"></span>'+
      '<button class="primary admin-submit">Sign in as Admin</button></form></div></section>';
    $('admin-page-form').onsubmit=async e=>{
      e.preventDefault();const btn=e.submitter;btn.disabled=true;
      try{await Store.adminLogin($('adm-user').value,$('adm-pass').value);toast('Admin signed in');adminView();}
      catch(err){$('adm-msg').textContent=err.message;}finally{btn.disabled=false;}
    };
    return;
  }
  try{
    const {summary,results}=await Store.adminReport();
    if(route()!=='admin')return;
    const totalRounds=results.length;
    const totalMs=summary.reduce((a,r)=>a+Number(r.total_ms||0),0);
    $('main').innerHTML='<section class="subpage admin-page">'+
      '<div class="title-row"><h1>Admin Detailed Report</h1><div class="button-row"><button class="secondary" id="adm-csv">Export CSV</button><button class="secondary" id="adm-clear">Clear Report</button><button class="secondary" id="adm-refresh">Refresh</button><button class="secondary" id="adm-logout">Admin Sign out</button></div></div>'+
      '<div class="admin-kpis">'+
        '<div class="kpi-card"><span>Active Players</span><strong>'+summary.length+'</strong></div>'+
        '<div class="kpi-card"><span>Recorded Rounds</span><strong>'+totalRounds+'</strong></div>'+
        '<div class="kpi-card"><span>Total Playing Time</span><strong>'+fmtDuration(totalMs)+'</strong></div>'+
      '</div>'+
      '<div class="title-row" style="margin-top:18px"><h2>Detailed Round Report</h2><input class="field" id="adm-filter" placeholder="Filter by player, game, or status…"></div>'+
      '<div id="adm-results-wrap"></div></section>';
    const renderResults=()=>{
      const q=($('adm-filter')?.value||'').trim().toLowerCase();
      const rows=results.filter(r=>{
        const st=r.score===null?'unfinished':'completed';
        return !q||r.player.toLowerCase().includes(q)||(games[r.game]?.[0]||r.game).toLowerCase().includes(q)||st.includes(q);
      });
      $('adm-results-wrap').innerHTML=rows.length?'<table class="rank-table"><thead><tr><th>Player</th><th>Game</th><th>Score</th><th>Time Taken</th><th>Moves</th><th>Status</th><th>Played At</th></tr></thead><tbody>'+
        rows.map(r=>'<tr><td>'+esc(r.player)+'</td><td>'+esc(games[r.game]?.[0]||r.game)+'</td><td>'+(r.score===null?'—':Number(r.score).toLocaleString())+'</td><td>'+fmtDuration(r.duration_ms)+'</td><td>'+Number(r.actions_count||0).toLocaleString()+'</td><td>'+(r.score===null?'Unfinished':'Completed')+'</td><td>'+new Date(r.started).toLocaleString()+'</td></tr>').join('')+
      '</tbody></table>':'<p class="empty">No matching results.</p>';
    };
    renderResults();
    $('adm-filter').oninput=renderResults;
    $('adm-refresh').onclick=adminView;
    $('adm-clear').onclick=async()=>{
      if(!confirm('Clear all recorded rounds and reset the report?'))return;
      await Store.adminClear();toast('Report cleared');adminView();
    };
    $('adm-logout').onclick=async()=>{await Store.adminLogout();toast('Admin signed out');adminView();};
    $('adm-csv').onclick=()=>{
      const head=['RoundID','Player','Game','Score','TimeMs','Moves','Status','Seed','StartedISO'];
      const lines=results.map(r=>[r.id,r.player,games[r.game]?.[0]||r.game,r.score??'',r.duration_ms,r.actions_count,r.score===null?'Unfinished':'Completed',r.seed,new Date(r.started).toISOString()].map(v=>'"'+String(v).replaceAll('"','""')+'"').join(','));
      const blob=new Blob([[head.join(','),...lines].join('\n')],{type:'text/csv'});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='pocket-arcade-admin-report.csv';a.click();
    };
  }catch(err){
    $('main').innerHTML='<section class="subpage admin-page"><h1>Admin Dashboard</h1><p class="empty">'+esc(err.message)+'</p></section>';
  }
}
function render(){
  boardRevision++;
  const current=route(),active=current==='puzzle'?'arcade':current;
  document.querySelectorAll('[data-nav]').forEach(a=>{if(a.dataset.nav===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('player-name').textContent=Store.profile();
  if(pageGame){if(!$('game-body'))GameUI.open(pageGame);}
  else if(current==='admin')adminView();
  else if(current==='leaderboards')leaderboard();
  else if(current==='puzzle')ArcadeLibrary.player();
  else ArcadeLibrary.show();
}
$('main').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.feature!==undefined){feature=Number(b.dataset.feature);$('featured').innerHTML=hero();$('featured').querySelector('[data-feature="'+feature+'"]').focus();}
  if(b.dataset.fav)ArcadeLibrary.favorite(b.dataset.fav);
};
function panel(title,html){
  $('panel').innerHTML='<div class="modal-head"><h2 id="dialog-title">'+esc(title)+'</h2><button class="close" id="close-dialog" aria-label="Close">'+icon('close')+'</button></div>'+html;
  $('dialog').setAttribute('aria-labelledby','dialog-title');if(!$('dialog').open)$('dialog').showModal();$('close-dialog').onclick=()=>$('dialog').close();
}
async function profileForm(mode='player'){
  const tabs='<div class="login-tabs"><button type="button" class="chip '+(mode==='player'?'active':'')+'" id="tab-player">Player Login</button><button type="button" class="chip '+(mode==='admin'?'active':'')+'" id="tab-admin">Admin Login</button></div>';
  if(mode==='admin'){
    let adm={authenticated:false};
    try{adm=await Store.adminStatus();}catch{}
    if(adm.authenticated){
      panel('Account',tabs+'<p class="muted">Signed in as <strong>Admin</strong>.</p><div class="button-row"><button type="button" class="primary" id="adm-open">Open Dashboard</button><button type="button" class="secondary" id="adm-modal-logout">Log out</button></div>');
      $('tab-player').onclick=()=>profileForm('player');
      $('adm-open').onclick=()=>{$('dialog').close();location.hash='#admin';};
      $('adm-modal-logout').onclick=async()=>{await Store.adminLogout();$('dialog').close();render();toast('Admin logged out');};
      return;
    }
    panel('Account Login',tabs+'<form id="adm-modal-form" class="profile-form"><p class="muted">Admin access to view all player results and playing time.</p><label>Admin username<input class="field" id="adm-u" required value="admin"></label><label>Admin password<input class="field" type="password" id="adm-p" required></label><span class="msg" id="adm-m" role="status"></span><div class="button-row"><button class="primary">Sign in as Admin</button></div></form>');
    $('tab-player').onclick=()=>profileForm('player');
    $('adm-modal-form').onsubmit=async e=>{
      e.preventDefault();const btn=e.submitter;btn.disabled=true;
      try{await Store.adminLogin($('adm-u').value,$('adm-p').value);$('dialog').close();location.hash='#admin';toast('Admin signed in');}
      catch(err){$('adm-m').textContent=err.message;}finally{btn.disabled=false;}
    };
    return;
  }
  const acct=Store.playerAccount;
  panel(acct?'Player Account':'Account Login',tabs+(acct?'<p class="muted">Signed in as player <strong>'+esc(acct)+'</strong>.</p><div class="button-row"><button type="button" class="primary" id="p-logout">Log out</button></div>':
    '<form id="player-login-form" class="profile-form"><p class="muted">Sign in or create a local player account with a PIN to track your scores &amp; play time, or play right away as Guest.</p><label>Player name<input class="field" id="p-name" maxlength="24" required value="'+esc(Store.profile())+'"></label><label>4+ digit PIN<input class="field" type="password" id="p-pin" minlength="4" required placeholder="e.g. 1234"></label><span class="msg" id="p-msg" role="status"></span><div class="button-row"><button class="primary">Player Sign in</button><button type="button" class="secondary" id="guest-save">Continue as Guest</button></div></form>'));
  $('tab-admin').onclick=()=>profileForm('admin');
  if(acct){
    $('p-logout').onclick=async()=>{await Store.playerLogout();$('dialog').close();render();toast('Logged out');};
  }else{
    $('guest-save').onclick=()=>{Store.put('alias',$('p-name').value.trim().slice(0,24)||'Player');$('dialog').close();render();toast('Playing as '+Store.profile());};
    $('player-login-form').onsubmit=async e=>{
      e.preventDefault();const btn=e.submitter;btn.disabled=true;
      try{const res=await Store.playerLogin($('p-name').value,$('p-pin').value);$('dialog').close();render();toast('Signed in as '+res.name);}
      catch(err){$('p-msg').textContent=err.message;}finally{btn.disabled=false;}
    };
  }
}
$('profile').onclick=()=>profileForm();
window.addEventListener('hashchange',event=>{
  if(!new URL(event.oldURL).hash.startsWith('#puzzle/')&&route()!=='puzzle')ArcadeLibrary.reset();
  selectBoard();if($('dialog').open)$('dialog').close();render();
});
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog')){const r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close();}});
soundButton();selectBoard();render();
