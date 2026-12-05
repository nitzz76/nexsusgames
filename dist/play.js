const GameUI=(()=>{
  let current=null,revision=0,clock,flashes=[],paused=false,showing=false,frequency=0;
  const rules=globalThis.ArcadeRules;
  const hints={drift:'Use Left and Right or tap the lane controls to dodge traffic.',snake:'Use the direction buttons, WASD, or arrow keys. Eat the pink fruit.',stack:'Move left or right, rotate with Up, and use Space to drop.',breaker:'Move your paddle with Left and Right. You have three balls.',pairs:'Turn over two tiles. Matching pairs stay face up.',words:'Type a five-letter word using all the letters. You get three guesses per word.',lights:'Watch the numbered pads light up, then tap them in the same order.',cross:'Choose an empty square. You play X and the computer plays O.'};
  const glyphs=['◆','✿','☾','★','♥','☀','♞','♫'],pads=['#ff806d','#69daca','#f5d36b','#ad95ff'],blocks=['','#65dbdf','#ffd065','#ba90f7','#ff916c','#6da4ff','#81db9a','#fd769a'];
  function clear(){clearInterval(clock);flashes.forEach(clearTimeout);flashes=[];showing=false;}
  function cancel(){revision++;clear();if(current&&!current.ended&&current.actions.length)save(current);current=null;}
  function save(r){r.ended=true;return Store.finish(r.run,r.game,r.s.score,r.actions);}
  function open(id){
    cancel();
    const [title,genre,desc]=rules.specs[id];
    panel(title,'<p class="game-help">'+genre+' · '+desc+'</p><div class="stage"><img class="cover-intro" src="'+art(id)+'" alt=""></div><p class="game-help">'+hints[id]+'</p><div class="button-row"><button class="primary" id="start-game">'+icon('play')+'Start game</button><button class="secondary" id="view-scores">Leaderboard</button></div><div class="game-foot"><small>Rate this game</small><div class="rating" id="rating"></div></div>');
    rating(id);$('start-game').onclick=()=>start(id);$('view-scores').onclick=()=>{boardGame=id;$('dialog').close();location.hash='leaderboards';if(route()==='leaderboards')leaderboard();};
  }
  function rating(id){
    const value=Store.items('ratings',{})[id]||0;
    $('rating').innerHTML=[1,2,3,4,5].map(i=>'<button class="'+(i<=value?'lit':'')+'" aria-label="Rate '+i+' out of 5" aria-pressed="'+(value===i)+'" data-rate="'+i+'">★</button>').join('');
    $('rating').onclick=async e=>{const n=e.target.closest('[data-rate]');if(n){const promise=Store.rate(id,+n.dataset.rate);rating(id);toast(await promise);}};
  }
  async function start(id){
    clear();const rev=++revision,btn=$('start-game');if(btn){btn.disabled=true;btn.textContent='Starting…';}
    const run=await Store.begin(id);
    if(rev!==revision||!$('dialog').open)return;
    const s=rules.create(id,run.seed);
    current={game:id,run,s,actions:[],ended:false};paused=false;frequency=rules.specs[id][3];
    panel(rules.specs[id][0],'<div class="scorebar"><span>Score <strong id="points">0</strong></span><span id="game-status" role="status"></span></div><div class="stage" id="stage"></div><div id="controls" class="control-row"></div><p class="game-help">'+hints[id]+'</p><div class="button-row">'+(frequency?'<button id="pause" class="secondary">Pause</button>':'')+'<button id="bank" class="secondary">Finish round</button></div>');
    $('bank').onclick=end;
    if(frequency){
      $('pause').onclick=togglePause;
      $('stage').innerHTML='<canvas id="screen" width="240" height="256" role="img" aria-label="'+rules.specs[id][0]+' game board"></canvas>';
      const keys=id==='snake'?['left','up','down','right']:id==='stack'?['left','up','down','right','space']:['left','right'];
      const labels={left:'◀',right:'▶',up:id==='stack'?'Rotate':'▲',down:'▼',space:'Drop'};
      $('controls').innerHTML=keys.map(k=>'<button aria-label="'+(id==='stack'&&k==='up'?'Rotate':k)+'" data-action="'+k+'">'+labels[k]+'</button>').join('');
      $('controls').onclick=e=>{const b=e.target.closest('[data-action]');if(b)act(b.dataset.action);};clock=setInterval(()=>act('tick'),frequency);
    } else if(id==='words'){
      $('stage').innerHTML='<form id="guess-form" class="words-form"><div id="letters" class="letters"></div><label for="guess">Your word</label><p><input class="field" id="guess" maxlength="5" minlength="5" pattern="[A-Za-z]{5}" required autocomplete="off" autocapitalize="none" spellcheck="false"></p><button class="primary">Guess</button><button type="button" class="secondary" id="skip">Skip</button><p id="word-msg" aria-live="polite"></p></form>';
      $('guess-form').onsubmit=e=>{e.preventDefault();const input=$('guess');act(input.value.trim().toLowerCase());input.value='';if(!current?.ended)input.focus();};$('skip').onclick=()=>act('skip');$('guess').focus();
    } else {
      $('stage').innerHTML='<div class="tile-board" id="tiles"></div>';
      $('tiles').onclick=e=>{const b=e.target.closest('[data-tile]');if(b&&!showing){beep(280+Number(b.dataset.tile)*100);act(b.dataset.tile);}};
    }
    draw();if(id==='lights')sequence();beep(550);
  }
  function togglePause(){if(!current||current.ended||!frequency)return;paused=!paused;$('pause').textContent=paused?'Resume':'Pause';draw();}
  function sequence(){
    if(!current||current.ended)return;
    const rev=revision;showing=true;
    const signal=(f,ms)=>flashes.push(setTimeout(()=>{if(revision===rev&&current&&!current.ended)f();},ms));
    $('game-status').textContent='Watch the sequence';
    const nodes=[...$('tiles').children];
    const seq=current.s.sequence;
    seq.forEach((n,i)=>{signal(()=>{nodes[n].classList.add('flash');beep(260+n*130);},350+i*650);signal(()=>nodes[n].classList.remove('flash'),770+i*650);});
    signal(()=>{showing=false;$('game-status').textContent='Your turn';},350+seq.length*650);
  }
  function act(a){
    const r=current;if(!r||r.ended||paused||(showing&&r.game==='lights'))return;
    const previous=r.s.score,oldLength=r.s.sequence?.length;
    r.actions.push(a);rules.step(r.s,a);if(r.s.score>previous&&r.game!=='drift')beep(660);
    if(r.s.done||r.actions.length>=24000){end();return;}draw();
    if(r.game==='lights'&&r.s.sequence.length!==oldLength)sequence();
  }
  function end(){
    const r=current;if(!r||r.ended)return;clear();const rev=revision;
    const saved=save(r);
    let result='Round complete';
    if(r.s.done&&r.game==='cross')result=r.s.score===300?'You win!':r.s.score===100?'A draw':'The computer wins';
    if(r.s.done&&r.game==='pairs')result='All pairs found!';
    panel(rules.specs[r.game][0],'<div class="result-box"><div class="feature-tag">'+result+'</div><h3>'+r.s.score.toLocaleString()+' points</h3><p id="saved" aria-live="polite">Saving score…</p><button class="primary" id="start-game">'+icon('play')+'Play again</button></div><div class="game-foot"><small>Rate this game</small><div class="rating" id="rating"></div></div>');
    rating(r.game);$('start-game').onclick=()=>start(r.game);saved.then(msg=>{if(revision===rev&&$('saved'))$('saved').textContent=msg;});
  }
  function draw(){
    const s=current.s;$('points').textContent=s.score.toLocaleString();const status=$('game-status');
    if(frequency){
      status.textContent=paused?'Paused':s.id==='breaker'?s.lives+' balls left':'';
      const c=$('screen').getContext('2d');if(!c)return;paint(c,s);
      if(paused){c.fillStyle='#0c0c19c9';c.fillRect(0,0,240,256);c.fillStyle='white';c.font='bold 18px monospace';c.textAlign='center';c.fillText('PAUSED',120,134);c.textAlign='left';}
      return;
    }
    if(s.id==='words'){status.textContent='Word '+(s.round+1)+' of 5';$('letters').textContent=s.letters.toUpperCase();$('word-msg').textContent=(s.feedback?s.feedback+' ':'')+s.attempts+' guesses left';return;}
    const grid=$('tiles'),focus=document.activeElement?.dataset?.tile;
    let values,classes=[],size=4;
    if(s.id==='pairs'){status.textContent=s.moves+' turns';values=s.tiles.map((v,i)=>s.open.includes(i)||s.matched.includes(i)?glyphs[v]:'?');classes=values.map((_,i)=>s.matched.includes(i)?'match':s.open.includes(i)?'on':'');}
    if(s.id==='cross'){status.textContent='You are X';values=s.board.map(x=>x||'·');size=3;}
    if(s.id==='lights'){size=2;status.textContent=showing?'Watch the sequence':'Your turn · '+(s.position+1)+' of '+s.sequence.length;values=['1','2','3','4'];classes=values.map(()=> 'light-pad');}
    grid.style.gridTemplateColumns='repeat('+size+',1fr)';
    grid.innerHTML=values.map((v,i)=>'<button class="tile '+(classes[i]||'')+'" style="--pad:'+pads[i%4]+'" data-tile="'+i+'" aria-label="'+(s.id==='pairs'?'Tile '+(i+1)+', '+(v==='?'?'hidden':v):s.id==='cross'?'Square '+(i+1)+', '+(v==='·'?'empty':v):'Pad '+v)+'">'+v+'</button>').join('');
    if(focus!==undefined)grid.querySelector('[data-tile="'+focus+'"]')?.focus({preventScroll:true});
  }
  function paint(c,s){
    const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    box(0,0,240,256,'#101324');const line='#262840';
    if(s.id==='drift'){
      box(0,0,240,256,'#211431');box(34,0,172,256,'#272235');
      for(let y=-20;y<256;y+=26){const k=y+(s.ticks*5)%26;box(29,k,5,14,'#ea58a3');box(206,k,5,14,'#43c8da');box(89,k,2,14,'#8e81a4');box(148,k,2,14,'#8e81a4');}
      const car=(lane,y,color)=>{const x=52+lane*58;box(x+1,y+3,22,26,'#101423');box(x+4,y,16,30,color);box(x,y+10,24,14,color);box(x+5,y+5,14,8,'#262e50');box(x+7,y+5,4,7,'#7499a9');box(x+5,y+24,5,3,'#ffbbb0');box(x+15,y+24,5,3,'#ffbbb0');};
      s.cars.forEach(o=>car(o.lane,o.y*28,['#e66698','#fca65e','#b387f2'][o.lane]));car(s.lane,196,'#4de4d6');
    }else if(s.id==='snake'){
      const cell=18,ox=12,oy=20;for(let y=0;y<12;y++)for(let x=0;x<12;x++)box(ox+x*cell,oy+y*cell,17,17,(x+y)%2?'#192a26':'#1d302b');
      s.body.forEach((p,i)=>box(ox+(p%12)*cell+1,oy+Math.floor(p/12)*cell+1,15,15,i?'#5cba77':'#bbf477'));const h=s.body[0];box(ox+h%12*cell+8+s.dx*4,oy+Math.floor(h/12)*cell+6+s.dy*4,3,3,'#16311f');box(ox+s.food%12*cell+3,oy+Math.floor(s.food/12)*cell+4,12,11,'#ff7188');
    }else if(s.id==='stack'){
      const cell=15,ox=45,oy=8;box(ox-2,oy-2,154,244,'#39324a');
      const block=(x,y,v)=>{box(ox+x*cell,oy+y*cell,cell,cell,'#17182a');box(ox+x*cell+1,oy+y*cell+1,13,13,v?blocks[v]:line);if(v)box(ox+x*cell+2,oy+y*cell+2,10,2,'#ffffff70');};
      s.board.forEach((v,i)=>block(i%10,Math.floor(i/10),v));s.shape.forEach((row,y)=>row.forEach((v,x)=>{if(v)block(s.x+x,s.y+y,s.color);}));
    }else{
      s.bricks.forEach((v,i)=>{if(v){const x=i%12*20,y=(Math.floor(i/12)+1)*15;box(x+1,y,18,11,['#fb769b','#ffab72','#b88dfa'][Math.floor(i/12)]);box(x+2,y+1,15,2,'#ffffff70');}});
      box(s.paddle*20,218,59,7,'#55e4d3');box(s.paddle*20+1,218,56,2,'#a7fff2');box(s.bx*20+7,s.by*15+5,7,7,'#ffe2a5');
    }
  }
  document.addEventListener('keydown',e=>{
    if(!current||current.ended||!$('dialog').open||!frequency||e.altKey||e.metaKey||e.ctrlKey||e.target.tagName==='INPUT')return;
    const action={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',' ':'space'}[e.key];
    if(action){if(e.key===' '&&e.target.tagName==='BUTTON'&&e.target.closest('#controls')===null)return;e.preventDefault();act(action);}
    if(e.key.toLowerCase()==='p')togglePause();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&current&&!current.ended&&frequency&&!paused)togglePause();});
  document.getElementById('dialog').addEventListener('close',cancel);
  return {open};
})();
