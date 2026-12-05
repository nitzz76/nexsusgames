const $=id=>document.getElementById(id);
const icon=n=>'<svg aria-hidden="true"><use href="#i-'+n+'"/></svg>';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const art=id=>'art/'+id+'.png';
const games=ArcadeRules.specs;
const pageGame=document.body.dataset.game;
const gameHref=id=>'play-'+id+'.html';
const artMarkup=(id,cls='')=>'<img class="'+cls+'" src="'+art(id)+'" alt="">';
const genres={Arcade:'#fa9372',Puzzle:'#b999fa',Memory:'#ffc368',Word:'#62d9be',Strategy:'#79b8fa',Platformer:'#fc9bc4',Sports:'#92e5a8'};
const newGames=['runner','hoop','pong','merge','mines'];
const catalog=[...newGames,...Object.keys(games).filter(id=>!newGames.includes(id))];
const featureIds=['drift','snake','breaker'];
const heroLines=['Dodge traffic. Chase your high score.','Grab the fruit. Keep your tail in check.','Catch the bounce. Clear every brick.'];
let feature=0,filter='All games',query='',boardGame='drift',boardScope='',boardRevision=0,toastTimer;
let soundOn=Store.get('sound',false),audioCtx;
function beep(hz=440){
  if(!soundOn)return;
  try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume().catch(()=>{});const a=audioCtx.createOscillator(),v=audioCtx.createGain();a.type='square';a.frequency.value=hz;v.gain.setValueAtTime(.025,audioCtx.currentTime);v.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.09);a.connect(v);v.connect(audioCtx.destination);a.start();a.stop(audioCtx.currentTime+.1);}catch{}
}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400);}
function soundButton(){$('sound').innerHTML=icon(soundOn?'sound':'mute');$('sound').setAttribute('aria-label',soundOn?'Mute sound':'Enable sound');$('sound').setAttribute('aria-pressed',String(soundOn));}
$('sound').onclick=()=>{soundOn=!soundOn;Store.put('sound',soundOn);soundButton();beep();};
const route=()=>pageGame?'play':location.hash.startsWith('#leaderboards')?'leaderboards':location.hash==='#favorites'?'favorites':'arcade';
function selectBoard(){
  const id=location.hash.split('/')[1];
  if(Object.hasOwn(games,id)){boardGame=id;boardScope='';}
}
function hero(){
  const id=featureIds[feature],parts=games[id][0].split(' ');
  return '<div class="hero"><img class="hero-art" src="'+art(feature===0?'hero':id)+'" alt=""><div class="hero-shade"></div><div class="hero-copy"><div class="feature-tag">'+icon('bolt')+'Featured game</div><h1>'+parts[0]+' <span>'+parts.slice(1).join(' ')+'</span></h1><p>'+heroLines[feature]+'</p><a class="primary" href="'+gameHref(id)+'">'+icon('play')+'Play now</a></div><div class="hero-dots">'+featureIds.map((n,i)=>'<button class="'+(i===feature?'selected':'')+'" data-feature="'+i+'" aria-label="Feature '+games[n][0]+'" aria-pressed="'+(i===feature)+'"></button>').join('')+'</div></div>';
}
function cards(){
  const fav=Store.items('favorites',[]);
  const ids=catalog.filter(id=>(route()!=='favorites'||fav.includes(id))&&(filter==='All games'||games[id][1]===filter)&&games[id][0].toLowerCase().includes(query.toLowerCase().trim()));
  $('cards').innerHTML=ids.map(id=>{const [title,genre]=games[id],saved=fav.includes(id);
    return '<article class="card" style="--tint:'+genres[genre]+'"><a class="card-link" href="'+gameHref(id)+'" aria-label="Play '+title+'"><span class="cover">'+artMarkup(id)+'</span><span class="card-foot"><span><strong class="card-title">'+title+'</strong><span class="genre">'+genre+'</span></span><span class="card-play">'+icon('play')+'</span></span></a><button class="favorite '+(saved?'saved':'')+'" data-fav="'+id+'" aria-label="'+(saved?'Remove '+title+' from':'Add '+title+' to')+' favorites" aria-pressed="'+saved+'">'+icon('heart')+'</button></article>';
  }).join('');
  $('no-games').hidden=ids.length>0;$('no-games').textContent=route()==='favorites'&&!fav.length?'Tap the heart on a game to save it here.':'No games match your search.';
  if(route()==='favorites')$('total').textContent=fav.length+' games';
}
function library(){
  const fav=route()==='favorites';
  $('main').innerHTML=(fav?'':'<section id="featured" aria-label="Featured games">'+hero()+'</section>')+'<section class="library"><div class="title-row"><h'+(fav?'1':'2')+'>'+(fav?'Favorites':'Game library')+'</h'+(fav?'1':'2')+'><span class="count" id="total">'+Object.keys(games).length+' games</span></div><div class="toolbar"><div class="chips" aria-label="Game genres">'+['All games',...Object.keys(genres)].map(n=>'<button class="chip '+(n===filter?'active':'')+'" aria-pressed="'+(n===filter)+'" data-filter="'+n+'">'+(n==='All games'?icon('grid'):'')+n+'</button>').join('')+'</div><label class="search">'+icon('search')+'<input id="search" type="search" aria-label="Search games" placeholder="Search games…" value="'+esc(query)+'"></label></div><div class="cards" id="cards"></div><p class="empty" id="no-games" hidden></p></section>';
  $('search').oninput=e=>{query=e.target.value;cards();};cards();
}
async function leaderboard(){
  const version=++boardRevision;await Store.ready;if(version!==boardRevision||route()!=='leaderboards')return;
  boardScope||=Store.localServer?'server':Store.user&&!newGames.includes(boardGame)?'shared':'device';
  $('main').innerHTML='<section class="subpage"><div class="title-row"><h1>Leaderboards</h1></div><div class="board-choice"><select id="board-game" aria-label="Leaderboard game">'+Object.entries(games).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')+'</select><select id="scope" aria-label="Leaderboard scope"><option value="device">This device</option>'+(Store.localServer?'<option value="server">Local server</option>':'')+'<option value="shared">Online players</option></select></div><div id="results" aria-live="polite"><p>Loading scores…</p></div></section>';
  $('board-game').value=boardGame;$('scope').value=boardScope;
  $('board-game').onchange=e=>{boardGame=e.target.value;boardScope='';leaderboard();};$('scope').onchange=e=>{boardScope=e.target.value;leaderboard();};
  try{const rows=await Store.leaders(boardGame,boardScope);if(version!==boardRevision||!$('results'))return;
    $('results').innerHTML=rows.length?'<table class="rank-table"><thead><tr><th>Rank</th><th>Player</th><th>Score</th></tr></thead><tbody>'+rows.map((r,i)=>'<tr><td>'+String(i+1).padStart(2,'0')+'</td><td>'+esc(r.name)+'</td><td>'+Number(r.score).toLocaleString()+'</td></tr>').join('')+'</tbody></table>':'<p class="empty">No scores yet for '+games[boardGame][0]+'.</p><a class="primary" href="'+gameHref(boardGame)+'">'+icon('play')+'Play now</a>';
  }catch{if(version===boardRevision&&$('results'))$('results').innerHTML='<p class="empty">Online rankings are unavailable. Select This device to see your saved scores.</p>';}
}
function render(){boardRevision++;document.querySelectorAll('[data-nav]').forEach(a=>{if(a.dataset.nav===route())a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});$('player-name').textContent=Store.profile();if(pageGame){if(!$('game-body'))GameUI.open(pageGame);}else if(route()==='leaderboards')leaderboard();else library();}
$('main').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.feature!==undefined){feature=Number(b.dataset.feature);$('featured').innerHTML=hero();$('featured').querySelector('[data-feature="'+feature+'"]').focus();}
  if(b.dataset.filter){filter=b.dataset.filter;library();document.querySelector('[data-filter="'+filter+'"]').focus();}
  if(b.dataset.fav){const id=b.dataset.fav,list=Store.items('favorites',[]);Store.setItems('favorites',list.includes(id)?list.filter(x=>x!==id):[...list,id]);cards();document.querySelector('[data-fav="'+id+'"]')?.focus();}
};
function panel(title,html){
  $('panel').innerHTML='<div class="modal-head"><h2 id="dialog-title">'+esc(title)+'</h2><button class="close" id="close-dialog" aria-label="Close">'+icon('close')+'</button></div>'+html;
  $('dialog').setAttribute('aria-labelledby','dialog-title');if(!$('dialog').open)$('dialog').showModal();$('close-dialog').onclick=()=>$('dialog').close();
}
function profileForm(mode='profile'){
  const user=Store.user;
  if(mode==='profile'){
    panel('Player profile','<p class="muted">'+(user?'Signed in as '+esc(user.email):'Play as a guest, or sign in with your email for online scores.')+'</p>'+(user?'<p>Player name · '+esc(Store.profile())+'</p><button class="secondary" id="logout">Sign out</button>':'<form id="alias-form" class="profile-form"><label>Guest name<input class="field" id="alias" maxlength="24" required value="'+esc(Store.profile())+'"></label><div class="button-row"><button class="secondary">Save name</button><button type="button" class="primary" id="enter-auth">Sign in</button></div></form>'));
    if(user)$('logout').onclick=async()=>{try{await Store.signout();}finally{$('dialog').close();boardScope='';render();}};
    else{$('alias-form').onsubmit=e=>{e.preventDefault();Store.put('alias',$('alias').value.trim().slice(0,24)||'Player');$('dialog').close();render();};$('enter-auth').onclick=()=>profileForm('login');}return;
  }
  const signup=mode==='signup';
  panel(signup?'Create account':'Sign in','<form id="auth" class="profile-form"><p class="muted">Use your Pocket Arcade player account.</p>'+(signup?'<label>Player name<input class="field" id="alias" maxlength="24" required autocomplete="nickname"></label>':'')+'<label>Email<input class="field" type="email" id="email" required autocomplete="email"></label><label>Password<input class="field" id="password" type="password" minlength="6" required autocomplete="'+(signup?'new-password':'current-password')+'"></label><span class="msg" id="auth-msg" role="status"></span><div class="button-row"><button class="primary">'+(signup?'Create account':'Sign in')+'</button><button type="button" id="switch" class="text-btn">'+(signup?'Already registered? Sign in':'Create an account')+'</button></div></form>');
  $('switch').onclick=()=>profileForm(signup?'login':'signup');$('auth').onsubmit=async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;const msg=$('auth-msg');try{const ok=await Store.account(mode,$('email').value,$('password').value,$('alias')?.value.trim());if(ok){$('dialog').close();boardScope='';render();toast('Signed in');}else msg.textContent='Check your email to confirm your account, then sign in.';}catch(err){msg.textContent=err.message;}finally{btn.disabled=false;}};
}
$('profile').onclick=()=>profileForm();
window.addEventListener('hashchange',()=>{filter='All games';query='';selectBoard();if($('dialog').open)$('dialog').close();render();});
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog')){const r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close();}});
soundButton();selectBoard();render();
