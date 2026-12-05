const GameUI=(()=>{
  let current=null,revision=0,raf=0,flashes=[],botTimer=0,paused=false,levelStop=false,settingsOpen=false,showing=false,frequency=0,flagMode=false;
  let lastFrame=0,accum=0,prevState=null,particles=[],trail=[],popups=[];
  const rules=globalThis.ArcadeRules;
  const hints={
    drift:'Use Left/Right, A/D, or swipe to dodge neon traffic.',
    snake:'Use Arrow keys, WASD, or swipe. Eat the glowing fruit.',
    stack:'Move Left/Right, Up to rotate, Space to hard-drop.',
    breaker:'Move your paddle with Left/Right or drag on canvas.',
    pairs:'Flip two tiles at a time. Match all pairs in fewer moves.',
    words:'Type a 5-letter word from the scrambled letters.',
    lights:'Watch the neon pads light up, then repeat the sequence.',
    cross:'Play as X against the CPU. Get three in a row to win.',
    runner:'Press Space, Up, or tap the stage to jump over hazards.',
    hoop:'Press Space, Shoot, or tap when the marker hits the green zone.',
    pong:'Move Up/Down or drag on canvas. First to 5 points wins.',
    metro:'Left/Right (A/D) to switch tracks, Up/Space to jump barriers, Down/S to slide under gates.',
    moto:'Press Space/Up or tap to jump ramps. Use Left/Right in mid-air to balance!',
    slice:'Click or tap flying fruit to slash it! Avoid black bombs and don\'t miss 5 fruits.',
    wave:'Hold Space/Up or press & hold on the stage to climb; release to dive between spikes.',
    climb:'Right/D for gas, Left/A to brake, Space/Up or tap to jump boulders & grab fuel!',
    penalty:'Press Space or tap Shoot when the target aims past the diving keeper!',
    crowd:'Left/Right (A/D) or swipe to steer your squad through + and x gates!',
    chess:'Click a White piece to see legal moves, then click a highlighted square.',
    car:'Use Arrow keys / WASD (or swipe/buttons) to weave through 4-lane highway traffic.',
    merge:'Use Arrow keys, WASD, or swipe to merge matching gems.',
    mines:'Reveal safe tiles. Right-click or use Flag mode to mark mines.'
  };
  const gameThemes={
    metro:['#38bdf8','#2563eb'],drift:['#e879f9','#7c3aed'],snake:['#34d399','#059669'],
    stack:['#fbbf24','#d97706'],breaker:['#fb7185','#e11d48'],runner:['#c084fc','#db2777'],
    hoop:['#fb923c','#ea580c'],pong:['#2dd4bf','#0d9488'],merge:['#a78bfa','#6366f1'],
    mines:['#60a5fa','#2563eb'],pairs:['#818cf8','#0284c7'],words:['#22d3ee','#0d9488'],
    lights:['#facc15','#0284c7'],cross:['#3b82f6','#1d4ed8'],
    moto:['#fb923c','#0284c7'],slice:['#22c55e','#ef4444'],
    wave:['#38bdf8','#a855f7'],climb:['#ef4444','#22c55e'],
    penalty:['#10b981','#2563eb'],crowd:['#38bdf8','#3b82f6'],chess:['#f59e0b','#6366f1'],car:['#ef4444','#facc15']
  };
  function applyTheme(id){
    const [a,b]=gameThemes[id]||['#38bdf8','#2563eb'];
    document.documentElement.style.setProperty('--game-accent',a);
    document.documentElement.style.setProperty('--game-accent2',b);
  }
  const chessGlyphs={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
  let chessSel=-1;
  const glyphs=['◆','✿','☾','★','♥','☀','♞','♫'];
  const pads=['#ff6e5a','#5ce6d0','#ffd15c','#b092ff'];
  const blocks=['','#4be8ed','#ffd059','#b88cff','#ff885e','#62a2ff','#6be896','#ff6696'];

  function clear(){
    cancelAnimationFrame(raf);raf=0;
    clearTimeout(botTimer);botTimer=0;
    flashes.forEach(clearTimeout);flashes=[];
    showing=false;levelStop=false;settingsOpen=false;particles=[];trail=[];popups=[];prevState=null;chessSel=-1;
  }
  function hasPlayed(r){return r&&!r.ended&&(r.actions.some(a=>a!=='tick')||r.s.ticks>10);}
  function cancel(){revision++;clear();if(hasPlayed(current))save(current);current=null;}
  function save(r){r.ended=true;return Store.finish(r.run,r.game,r.s.score,r.actions);}
  function bestScore(id){
    const rows=Store.items('scores',[]);
    let best=0;
    for(const r of rows)if(r.game===id&&r.score>best)best=r.score;
    return best;
  }
  function gameContent(html,focus){
    $('game-body').innerHTML=html;
    if(focus)$(focus)?.focus({preventScroll:true});
  }
  function fitCanvas(){
    const c=$('screen'),st=$('stage');
    if(!c||!st)return;
    const rect=st.getBoundingClientRect();
    const resMode=Store.get('resMode','auto');
    const sysDpr=window.devicePixelRatio||1;
    const dpr=resMode==='perf'?1:resMode==='hd'?Math.min(1.5,sysDpr):resMode==='native'?Math.min(2.5,sysDpr):Math.min(2,sysDpr);
    const w=Math.max(320,Math.round(rect.width*dpr));
    const h=Math.max(200,Math.round(rect.height*dpr));
    if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  }
  window.addEventListener('resize',fitCanvas);
  function toggleFullscreen(){
    const shell=$('game-shell');
    if(!shell)return;
    const entering=!shell.classList.contains('is-fullscreen');
    shell.classList.toggle('is-fullscreen',entering);
    document.body.classList.toggle('fs-lock',entering);
    if(entering){
      if(!document.fullscreenElement&&shell.requestFullscreen)shell.requestFullscreen().catch(()=>{});
    }else if(document.fullscreenElement&&document.exitFullscreen){
      document.exitFullscreen().catch(()=>{});
    }
    const btn=$('stage-fs');
    if(btn)btn.textContent=entering?'Exit Fullscreen':'Fullscreen';
    const hbtn=$('play-fullscreen');
    if(hbtn)hbtn.textContent=entering?'Exit Fullscreen':'Fullscreen';
    requestAnimationFrame(fitCanvas);
  }
  document.addEventListener('fullscreenchange',()=>{
    const shell=$('game-shell');
    if(!document.fullscreenElement&&shell?.classList.contains('is-fullscreen')){
      shell.classList.remove('is-fullscreen');
      document.body.classList.remove('fs-lock');
      if($('stage-fs'))$('stage-fs').textContent='Fullscreen';
      if($('play-fullscreen'))$('play-fullscreen').textContent='Fullscreen';
    }
  });
  function open(id){
    cancel();
    applyTheme(id);
    const [title,genre,desc]=rules.specs[id];
    $('main').innerHTML='<section class="play-page"><a class="back-link" href="./#arcade">← Back to arcade</a>'+
      '<div class="play-header"><div><p class="play-genre">'+genre+' · Instant HTML5</p><h1>'+title+'</h1><p>'+desc+'</p></div>'+
      '<div class="button-row"><button class="secondary" id="play-fullscreen" type="button">Fullscreen</button><a class="secondary" href="./#leaderboards/'+id+'">'+icon('trophy')+'Leaderboard</a></div></div>'+
      '<div id="game-body"></div><div class="play-details"><div><h2>How to play</h2><p>'+hints[id]+'</p></div>'+
      '<div class="game-foot"><small>Rate this game</small><div class="rating" id="rating"></div></div></div></section>';
    rating(id);
    $('play-fullscreen').onclick=toggleFullscreen;
    start(id);
  }
  function rating(id){
    const value=Store.items('ratings',{})[id]||0;
    $('rating').innerHTML=[1,2,3,4,5].map(i=>'<button class="'+(i<=value?'lit':'')+'" aria-label="Rate '+i+' out of 5" aria-pressed="'+(value===i)+'" data-rate="'+i+'">★</button>').join('');
    $('rating').onclick=async e=>{const n=e.target.closest('[data-rate]');if(n){const promise=Store.rate(id,+n.dataset.rate);rating(id);toast(await promise);}};
  }
  function spawnBurst(x,y,color,count=14){
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2,sp=1.5+Math.random()*4.2;
      particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:1,color,size:3+Math.random()*4});
    }
  }
  function spawnPopup(x,y,text,color='#ffd15c'){
    popups.push({x,y,text,color,life:1});
  }
  function cloneSnap(s){
    return {
      ticks:s.ticks,lane:s.lane,height:s.height,player:s.player,opponent:s.opponent,
      paddle:s.paddle,bx:s.bx,by:s.by,phase:s.phase,
      ball:s.ball?{x:s.ball.x,y:s.ball.y}:null,
      cars:s.cars?s.cars.map(c=>({lane:c.lane,y:c.y})):null,
      obstacles:s.obstacles?s.obstacles.map(o=>({x:o.x,width:o.width,height:o.height})):null,
      items:s.items?s.items.map(it=>({lane:it.lane,z:it.z,kind:it.kind,x:it.x})):null,
      ramps:s.ramps?s.ramps.map(r=>({x:r.x,w:r.w,h:r.h})):null,
      fruits:s.fruits?s.fruits.map(f=>({id:f.id,x:f.x,y:f.y,kind:f.kind,bomb:f.bomb})):null,
      gates:s.gates?s.gates.map(g=>({x:g.x,gapY:g.gapY,gapH:g.gapH,lane:g.lane,z:g.z,op:g.op,val:g.val})):null,
      y:s.y,angle:s.angle,dist:s.dist,aim:s.aim,gk:s.gk,x:s.x,
      enemies:s.enemies?s.enemies.map(e=>({x:e.x,y:e.y,kind:e.kind})):null,
      shot:s.shot?{frame:s.shot.frame,good:s.shot.good,tx:s.shot.tx,saved:s.shot.saved}:null
    };
  }
  const pcKeyHints={
    drift:[['← / → or A / D','Steer'],['P','Pause'],['F','Fullscreen']],
    snake:[['Arrows / WASD','Move'],['P','Pause'],['F','Fullscreen']],
    stack:[['← / →','Move'],['↑','Rotate'],['↓ / Space','Drop']],
    breaker:[['← / → or A / D','Move Paddle'],['P','Pause'],['F','Fullscreen']],
    metro:[['← / →','Switch Track'],['↑ / Space','Jump'],['↓','Slide']],
    moto:[['Space / ↑','Jump'],['← / →','Balance'],['P','Pause']],
    climb:[['→ / D','Gas'],['← / A','Brake'],['Space / ↑','Jump']],
    slice:[['Mouse Click','Slash Fruit'],['P','Pause'],['F','Fullscreen']],
    wave:[['Hold Space / ↑','Climb'],['Release','Dive'],['P','Pause']],
    penalty:[['Space / Click','Shoot'],['P','Pause'],['F','Fullscreen']],
    crowd:[['← / → or A / D','Steer Squad'],['P','Pause'],['F','Fullscreen']],
    runner:[['Space / ↑','Jump'],['P','Pause'],['F','Fullscreen']],
    hoop:[['Space / Click','Shoot'],['P','Pause'],['F','Fullscreen']],
    pong:[['↑ / ↓ or W / S','Move Paddle'],['P','Pause'],['F','Fullscreen']],
    merge:[['Arrow Keys / WASD','Slide Gems'],['R','Restart'],['F','Fullscreen']],
    chess:[['Mouse Click','Select & Move'],['R','Restart'],['F','Fullscreen']],
    car:[['Arrows / WASD','Drive (4 Directions)'],['P','Pause'],['F','Fullscreen']],
    cross:[['Mouse Click','Place X'],['R','Restart'],['F','Fullscreen']],
    pairs:[['Mouse Click','Flip Tile'],['R','Restart'],['F','Fullscreen']],
    lights:[['Mouse Click','Repeat Sequence'],['R','Restart'],['F','Fullscreen']],
    mines:[['Left Click','Reveal'],['Right Click','Flag Mine'],['R','Restart']],
    words:[['Keyboard','Type 5-Letter Word'],['Enter','Submit'],['R','Restart']]
  };
  function isTouchMode(){
    const mode=Store.get('controlMode','auto');
    if(mode==='touch')return true;
    if(mode==='pc')return false;
    return window.matchMedia('(pointer: coarse)').matches||('ontouchstart' in window&&window.innerWidth<=900);
  }
  function applyControlMode(id){
    const touch=isTouchMode();
    $('controls')?.classList.toggle('hidden-controls',!touch);
    const bar=$('pc-hints');
    if(bar){
      bar.classList.toggle('hidden-controls',touch);
      const list=pcKeyHints[id]||[['Arrows / Click','Play'],['F','Fullscreen']];
      bar.innerHTML=list.map(([k,v])=>'<span class="key-hint"><kbd>'+k+'</kbd> '+v+'</span>').join('');
    }
  }
  function openSettings(){
    if(!current||current.ended||levelStop)return;
    settingsOpen=true;
    if(frequency)paused=true;
    const st=$('stage');if(!st)return;
    let ov=$('settings-overlay');
    if(!ov){ov=document.createElement('div');ov.id='settings-overlay';ov.className='level-overlay';st.append(ov);}
    const modeLabel={auto:'Auto ('+(isTouchMode()?'Mobile':'PC')+')',touch:'Mobile Touch',pc:'PC Keyboard'}[Store.get('controlMode','auto')];
    const resLabel={auto:'Auto (System Rig)',native:'Native HiDPI',hd:'1080p HD',perf:'720p Fast'}[Store.get('resMode','auto')];
    ov.innerHTML='<div class="level-card settings-card"><div class="feature-tag">Game Settings</div><h3>'+rules.specs[current.game][0]+'</h3><p>'+hints[current.game]+'</p>'+
      '<div class="settings-list">'+
        '<button class="secondary" id="set-sound" type="button">Sound: '+(soundOn?'On':'Off')+'</button>'+
        '<button class="secondary" id="set-ctrl" type="button">Controls: '+modeLabel+'</button>'+
        '<button class="secondary" id="set-res" type="button">Resolution: '+resLabel+'</button>'+
        '<button class="secondary" id="set-restart" type="button">Restart Game</button>'+
        '<button class="secondary" id="set-fs" type="button">'+($('game-shell')?.classList.contains('is-fullscreen')?'Exit Fullscreen':'Fullscreen')+'</button>'+
      '</div>'+
      '<button class="primary" id="close-settings" type="button" style="width:100%;margin-top:14px">Resume Game</button></div>';
    $('set-sound').onclick=()=>{
      $('sound')?.click();
      $('set-sound').textContent='Sound: '+(soundOn?'On':'Off');
    };
    $('set-ctrl').onclick=()=>{
      const order=['auto','touch','pc'];
      const cur=Store.get('controlMode','auto');
      const next=order[(order.indexOf(cur)+1)%order.length];
      Store.put('controlMode',next);
      applyControlMode(current.game);
      const lbl={auto:'Auto ('+(isTouchMode()?'Mobile':'PC')+')',touch:'Mobile Touch',pc:'PC Keyboard'}[next];
      $('set-ctrl').textContent='Controls: '+lbl;
    };
    $('set-res').onclick=()=>{
      const order=['auto','native','hd','perf'];
      const cur=Store.get('resMode','auto');
      const next=order[(order.indexOf(cur)+1)%order.length];
      Store.put('resMode',next);
      fitCanvas();
      const lbl={auto:'Auto (System Rig)',native:'Native HiDPI',hd:'1080p HD',perf:'720p Fast'}[next];
      $('set-res').textContent='Resolution: '+lbl;
    };
    $('set-restart').onclick=()=>start(current.game);
    $('set-fs').onclick=()=>{toggleFullscreen();$('set-fs').textContent=$('game-shell')?.classList.contains('is-fullscreen')?'Exit Fullscreen':'Fullscreen';};
    $('close-settings').onclick=closeSettings;
    $('close-settings').focus({preventScroll:true});
    draw(0);
  }
  function closeSettings(){
    if(!settingsOpen)return;
    settingsOpen=false;
    if(frequency)paused=false;
    $('settings-overlay')?.remove();
    if($('pause'))$('pause').textContent='Pause';
    lastFrame=performance.now();
    draw(0);
  }
  async function start(id){
    clear();const rev=++revision;
    const run=await Store.begin(id);
    if(rev!==revision||!$('game-body'))return;
    const s=rules.create(id,run.seed);
    current={game:id,run,s,actions:[],ended:false,best:bestScore(id)};
    paused=false;levelStop=false;settingsOpen=false;flagMode=false;frequency=rules.specs[id][3];
    gameContent(
      '<div id="game-shell" class="game-shell">'+
        '<div class="scorebar">'+
          '<span class="scorebar-left"><span>Score <strong id="points">0</strong></span><span class="level-pill">Lv <strong id="level-num">1</strong></span><span class="best-pill">Best <strong id="best-points">'+current.best.toLocaleString()+'</strong></span></span>'+
          '<span class="scorebar-right"><span id="game-status" role="status"></span>'+
            '<div class="hud-btns">'+(frequency?'<button id="pause" class="hud-btn" type="button">Pause</button>':'')+'<button id="btn-settings" class="hud-btn" type="button">Settings</button><button id="stage-fs" class="hud-btn" type="button">Fullscreen</button></div>'+
          '</span>'+
        '</div>'+
        '<div class="stage" id="stage"></div>'+
        '<div id="controls" class="control-row"></div>'+
        '<div id="pc-hints" class="pc-hints"></div>'+
        '<div class="button-row game-actions"><button id="restart-btn" class="secondary">Restart</button><button id="bank" class="secondary">Save &amp; finish</button></div>'+
      '</div>'
    );
    applyControlMode(id);
    $('bank').onclick=end;
    $('restart-btn').onclick=()=>start(id);
    $('btn-settings').onclick=()=>settingsOpen?closeSettings():openSettings();
    $('stage-fs').onclick=toggleFullscreen;
    if(frequency)$('pause').onclick=togglePause;
    if(frequency){
      $('stage').innerHTML='<canvas id="screen" class="hd-canvas" width="960" height="540" role="img" aria-label="'+rules.specs[id][0]+' game board"></canvas>';
      fitCanvas();
      const keys={snake:['left','up','down','right'],stack:['left','up','down','right','space'],
        metro:['left','up','down','right'],moto:['left','space','right'],car:['left','up','down','right'],
        wave:['space'],climb:['left','space','right'],penalty:['space'],crowd:['left','right'],
        runner:['space'],hoop:['space'],pong:['up','down']}[id]||['left','right'];
      directions(keys,id);
      bindCanvasInput(id);
      prevState=cloneSnap(s);
      lastFrame=performance.now();accum=0;
      const loop=now=>{
        if(rev!==revision||!current||current.ended)return;
        const dt=Math.min(100,now-lastFrame);lastFrame=now;
        const stepMs=Math.max(20,Math.round(frequency*Math.pow(0.92,(current.s.level||1)-1)));
        if(!paused){
          accum+=dt;
          while(accum>=stepMs){
            accum-=stepMs;
            prevState=cloneSnap(current.s);
            act('tick',true);
            if(!current||current.ended)return;
          }
          updateEffects(dt/16.67);
        }
        draw(accum/stepMs);
        raf=requestAnimationFrame(loop);
      };
      raf=requestAnimationFrame(loop);
    } else if(id==='words'){
      $('stage').innerHTML='<form id="guess-form" class="words-form"><div id="letters" class="letters"></div><label for="guess">Your word</label><p><input class="field" id="guess" maxlength="5" minlength="5" pattern="[A-Za-z]{5}" required autocomplete="off" autocapitalize="none" spellcheck="false"></p><button class="primary">Guess</button><button type="button" class="secondary" id="skip">Skip</button><p id="word-msg" aria-live="polite"></p></form>';
      $('guess-form').onsubmit=e=>{e.preventDefault();const input=$('guess');act(input.value.trim().toLowerCase());input.value='';if(!current?.ended)input.focus();};$('skip').onclick=()=>act('skip');$('guess').focus();
    } else if(id==='chess'){
      $('stage').innerHTML='<div class="tile-board chess-board" id="tiles"></div>';
      $('tiles').onclick=e=>{
        const b=e.target.closest('[data-sq]');if(!b||!current||current.ended||current.s.turn==='bot')return;
        const sq=Number(b.dataset.sq),st=current.s,p=st.board[sq];
        const legal=rules.chessLegal(st,true);
        if(chessSel>=0){
          const mv=legal.find(m=>m.from===chessSel&&m.to===sq);
          if(mv){chessSel=-1;beep(440);act(rules.sqToAlg(mv.from)+rules.sqToAlg(mv.to));return;}
        }
        if(p&&p>='A'&&p<='Z'){chessSel=chessSel===sq?-1:sq;beep(320);draw(0);}
        else{chessSel=-1;draw(0);}
      };
    } else {
      $('stage').innerHTML='<div class="tile-board" id="tiles"></div>';
      $('tiles').onclick=e=>{const b=e.target.closest('[data-tile]');if(b&&!showing&&current?.s?.turn!=='bot'){beep(280+Number(b.dataset.tile)*30);act((id==='mines'&&flagMode?'f':'')+b.dataset.tile);}};
      if(id==='merge'){
        directions(['left','up','down','right'],id);
        bindSwipe($('stage'));
      }
      if(id==='mines'){
        $('controls').innerHTML='<button id="flag" aria-pressed="false">Flag mode off</button>';
        $('flag').onclick=()=>{flagMode=!flagMode;$('flag').textContent=flagMode?'Flag mode on':'Flag mode off';$('flag').setAttribute('aria-pressed',String(flagMode));};
        $('tiles').oncontextmenu=e=>{const b=e.target.closest('[data-tile]');if(b){e.preventDefault();act('f'+b.dataset.tile);}};
      }
    }
    draw(0);if(id==='lights')sequence();
    if(id!=='words'&&!frequency)($('controls').querySelector('button')||$('tiles')?.querySelector('button')||$('bank')).focus({preventScroll:true});
    beep(550);
  }
  function bindSwipe(el){
    let sx=0,sy=0;
    el.addEventListener('pointerdown',e=>{sx=e.clientX;sy=e.clientY;});
    el.addEventListener('pointerup',e=>{
      const dx=e.clientX-sx,dy=e.clientY-sy;
      if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;
      act(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));
    });
  }
  function bindCanvasInput(id){
    const c=$('screen');if(!c)return;
    let sx=0,sy=0;
    c.addEventListener('pointerdown',e=>{
      sx=e.clientX;sy=e.clientY;
      if(id==='runner'||id==='hoop'||id==='moto'||id==='penalty'||id==='climb'){act('space');return;}
      if(id==='wave'){act('up');return;}
      const r=c.getBoundingClientRect();
      const nx=(e.clientX-r.left)/r.width,ny=(e.clientY-r.top)/r.height;
      if(id==='slice'&&current?.s?.fruits){
        const px=nx*240,py=ny*256;
        const hit=current.s.fruits.find(f=>Math.hypot(f.x-px,f.y-py)<30);
        if(hit){
          spawnBurst(hit.x*4,hit.y*2.1,hit.bomb?'#ff4d4d':['#22c55e','#facc15','#fb7185','#fb923c'][hit.kind],18);
          if(!hit.bomb)spawnPopup(hit.x*4,hit.y*2.1-18,'+25','#fde047');
          act(String(hit.id));
        }
        return;
      }
      if(id==='drift'||id==='breaker'||id==='crowd'){act(nx<0.5?'left':'right');}
    });
    c.addEventListener('pointerup',e=>{
      if(id==='wave'){act('release');return;}
      const dx=e.clientX-sx,dy=e.clientY-sy;
      if(Math.max(Math.abs(dx),Math.abs(dy))<22){if(id==='metro')act('up');return;}
      if(id==='snake'||id==='stack'||id==='metro'||id==='car')act(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));
      else if(id==='pong')act(dy>0?'down':'up');
    });
  }
  function updateEffects(step){
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];
      p.x+=p.vx*step;p.y+=p.vy*step;p.vx*=0.95;p.vy*=0.95;p.life-=0.035*step;
      if(p.life<=0)particles.splice(i,1);
    }
    for(let i=popups.length-1;i>=0;i--){
      const p=popups[i];p.y-=0.9*step;p.life-=0.025*step;
      if(p.life<=0)popups.splice(i,1);
    }
    if(trail.length>14)trail.shift();
  }
  function directions(keys,id){
    const labels={left:'◀',right:'▶',up:id==='stack'?'Rotate':'▲',down:'▼',space:{runner:'Jump',hoop:'Shoot',moto:'Jump',climb:'Jump',penalty:'Shoot',wave:'Climb'}[id]||'Drop'};
    $('controls').innerHTML=keys.map(k=>'<button aria-label="'+(k==='space'||id==='stack'&&k==='up'?labels[k]:k)+'" data-action="'+k+'">'+labels[k]+'</button>').join('');
    $('controls').onclick=e=>{const b=e.target.closest('[data-action]');if(b)act(b.dataset.action);};
  }
  function togglePause(){if(!current||current.ended||levelStop||settingsOpen||!$('pause'))return;paused=!paused;$('pause').textContent=paused?'Play':'Pause';draw(0);}
  function showLevelStop(lv){
    levelStop=true;paused=true;
    const st=$('stage');if(!st)return;
    let ov=$('level-overlay');
    if(!ov){ov=document.createElement('div');ov.id='level-overlay';ov.className='level-overlay';st.append(ov);}
    ov.innerHTML='<div class="level-card"><div class="feature-tag">Checkpoint</div><h3>Level '+(lv-1)+' Complete!</h3><p>Next up: <strong>Level '+lv+'</strong> (higher speed &amp; difficulty)</p><button class="primary" id="continue-level" type="button">'+icon('play')+'Continue to Level '+lv+'</button></div>';
    $('continue-level').onclick=resumeLevel;
    $('continue-level').focus({preventScroll:true});
  }
  function resumeLevel(){
    if(!levelStop)return;
    levelStop=false;paused=false;
    $('level-overlay')?.remove();
    if($('pause'))$('pause').textContent='Pause';
    lastFrame=performance.now();
    if(current?.game==='lights'&&showing)sequence();
    draw(0);
  }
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
  function act(a,fromLoop=false){
    const r=current;if(!r||r.ended||paused||levelStop||settingsOpen||(showing&&r.game==='lights'))return;
    const previous=r.s.score,oldLength=r.s.sequence?.length,oldBricks=r.s.bricks?.filter(Boolean).length;
    const oldFood=r.s.food,oldMade=r.s.made,oldCoins=r.s.coins,oldLevel=r.s.level||1;
    const oldVy=r.s.ball?.vy??r.s.vy,oldVx=r.s.ball?.vx,oldGoals=r.s.goals,oldCount=r.s.count;
    if(!fromLoop&&a!=='bot'){
      if((r.game==='runner'||r.game==='metro'||r.game==='moto'||r.game==='climb')&&(a==='space'||a==='up'))sfx('jump');
      else if(r.game==='slice')sfx('slash');
      else if(r.game==='hoop'||r.game==='penalty')sfx('jump');
      else if(r.game==='drift'||r.game==='crowd'||r.game==='stack'||r.game==='merge'||r.game==='car')sfx('move');
    }
    r.actions.push(a);rules.step(r.s,a);
    if(r.game==='pong'&&r.s.ball&&(r.s.ball.vx!==oldVx||r.s.ball.vy!==oldVy))sfx('hit');
    if(r.game==='breaker'&&oldVy!==undefined&&r.s.vy!==oldVy)sfx('hit');
    if(r.game==='penalty'&&r.s.goals>oldGoals)sfx('win');
    if(r.game==='crowd'&&r.s.count>oldCount)sfx('coin');
    if(r.s.score>previous){
      if(r.game==='metro'&&r.s.coins>oldCoins){
        sfx('coin');
        const cx=480+(r.s.lane-1)*240,cy=430-r.s.height*2;
        spawnBurst(cx,cy,'#ffd15c',16);spawnPopup(cx,cy-20,'+10','#ffd15c');
      }else if(r.game!=='drift'&&r.game!=='runner'&&r.game!=='metro'&&r.game!=='moto'&&r.game!=='wave'&&r.game!=='climb'&&r.game!=='crowd'&&r.game!=='car'){
        sfx('coin');
      }
      if(r.game==='snake'&&r.s.food!==oldFood){
        const fx=288+(oldFood%12)*32+16,fy=78+Math.floor(oldFood/12)*32+16;
        spawnBurst(fx,fy,'#ff6e91',16);spawnPopup(fx,fy-12,'+100','#bbf477');
      }
      if(r.game==='breaker'&&oldBricks!==undefined&&r.s.bricks.filter(Boolean).length<oldBricks){
        sfx('hit');spawnBurst(r.s.bx*80+40,r.s.by*32+16,'#ffab72',12);
      }
      if(r.game==='hoop'&&r.s.made>oldMade){
        sfx('win');spawnBurst(760,200,'#69d9a7',24);spawnPopup(750,155,'SWISH!','#69d9a7');
      }
      if(r.game==='stack'&&r.s.score-previous>=100){
        sfx('win');spawnBurst(480,270,'#65dbdf',26);spawnPopup(480,250,'+'+(r.s.score-previous),'#65dbdf');
      }
    }
    if(r.s.done||r.actions.length>=24000){end();return;}
    if((r.s.level||1)>oldLevel&&!r.s.done){
      sfx('win');
      if(r.game==='lights'&&r.s.sequence.length!==oldLength)showing=true;
      showLevelStop(r.s.level);
      draw(0);
      return;
    }
    if(!fromLoop)draw(0);
    if(r.game==='lights'&&r.s.sequence.length!==oldLength)sequence();
    if(r.s.turn==='bot'&&!botTimer){
      const rev=revision;
      botTimer=setTimeout(()=>{botTimer=0;if(revision===rev&&current&&!current.ended)act('bot');},1500);
    }
  }
  function end(){
    const r=current;if(!r||r.ended)return;clear();const rev=revision;
    if(r.s.score>=200||r.s.outcome==='win'||r.s.goals>=3)sfx('win');else sfx('over');
    if($('game-shell')?.classList.contains('is-fullscreen'))toggleFullscreen();
    const saved=save(r);
    let result='Round complete';
    if(r.s.done&&r.game==='cross')result=r.s.score===300?'You win!':r.s.score===100?'A draw':'The computer wins';
    if(r.s.done&&r.game==='pairs')result='All pairs found!';
    if(r.s.done&&r.game==='mines')result=r.s.hit===undefined?'Moonfield cleared!':'You hit a mine';
    if(r.s.done&&r.game==='pong')result=r.s.points===5?'You win!':'The computer wins';
    if(r.game==='hoop')result=r.s.made+' of '+r.s.attempts+' shots made';
    if(r.game==='chess')result=r.s.status||'Game over';
    if(r.s.reason)result=r.s.reason;
    const isNewBest=r.s.score>0&&r.s.score>=r.best;
    gameContent('<div class="stage result-stage"><div class="result-box"><div class="feature-tag">'+result+' · Level '+(r.s.level||1)+(isNewBest?' · NEW BEST':'')+'</div><h3>'+r.s.score.toLocaleString()+' points</h3><p id="saved" aria-live="polite">Saving score…</p><button class="primary" id="start-game">'+icon('play')+'Play again</button></div></div>','start-game');
    $('start-game').onclick=()=>start(r.game);saved.then(msg=>{if(revision===rev&&$('saved'))$('saved').textContent=msg;});
  }
  function draw(alpha=0){
    const s=current.s;
    $('points').textContent=s.score.toLocaleString();
    if($('level-num'))$('level-num').textContent=s.level||1;
    if($('best-points'))$('best-points').textContent=Math.max(current.best,s.score).toLocaleString();
    const status=$('game-status');
    if(frequency){
      status.textContent=paused?'Paused':s.id==='breaker'?s.lives+' balls left':
        s.id==='runner'?'Distance '+s.score+' m':s.id==='metro'?'Coins '+s.coins+' · '+s.ticks+' m':
        s.id==='moto'?'Distance '+Math.floor(s.score/2)+' m':s.id==='slice'?'Missed '+s.missed+' / 5':
        s.id==='wave'?'Distance '+s.score+' m':s.id==='climb'?'Fuel '+Math.ceil(s.fuel)+'%':
        s.id==='penalty'?'Goals '+s.goals+' · Kick '+(Math.min(5,s.kicks+1))+' / 5':
        s.id==='crowd'?'Squad: '+s.count:s.id==='car'?'Speed '+Math.round(80+s.level*18)+' km/h':
        s.id==='hoop'?(s.attempts+1)+' / 10 · '+s.last:
        s.id==='pong'?'You '+s.points+' · CPU '+s.against:'';
      const c=$('screen')?.getContext('2d');if(!c)return;
      fitCanvas();
      const cw=c.canvas.width,ch=c.canvas.height;
      const sc=Math.min(cw/960,ch/540),ox=(cw-960*sc)/2,oy=(ch-540*sc)/2;
      c.setTransform(1,0,0,1,0,0);
      c.fillStyle='#060912';c.fillRect(0,0,cw,ch);
      c.setTransform(sc,0,0,sc,ox,oy);
      paint(c,s,Math.max(0,Math.min(1,alpha)));
      if(paused&&!levelStop&&!settingsOpen){
        c.fillStyle='rgba(6,9,18,0.72)';c.fillRect(0,0,960,540);
        c.fillStyle='#ffffff';c.font='800 42px Inter,Segoe UI,sans-serif';c.textAlign='center';
        c.fillText('PAUSED',480,278);c.textAlign='left';
      }
      c.setTransform(1,0,0,1,0,0);
      return;
    }
    if(s.id==='words'){status.textContent='Word '+(s.round+1)+' of 5';$('letters').textContent=s.letters.toUpperCase();$('word-msg').textContent=(s.feedback?s.feedback+' ':'')+s.attempts+' guesses left';return;}
    const grid=$('tiles'),focus=document.activeElement?.dataset?.tile;
    if(s.id==='chess'){
      status.textContent=s.status||'Your turn (White)';
      const legal=chessSel>=0?rules.chessLegal(s,true).filter(m=>m.from===chessSel):[];
      const targets=new Set(legal.map(m=>m.to));
      grid.className='tile-board chess-board';
      grid.innerHTML=s.board.map((p,i)=>{
        const r=Math.floor(i/8),c=i%8,dark=(r+c)%2===1;
        const isSel=i===chessSel,isTarget=targets.has(i),isLast=s.lastMove&&(s.lastMove[0]===i||s.lastMove[1]===i);
        const cls=['chess-sq',dark?'dark':'light',isSel?'sel':'',isTarget?(p?'cap':'hint'):'',isLast?'last':''].filter(Boolean).join(' ');
        const pieceCls=p?(p>='A'&&p<='Z'?'w-piece':'b-piece'):'';
        return '<button class="'+cls+'" data-sq="'+i+'" aria-label="Square '+rules.sqToAlg(i)+'"><span class="'+pieceCls+'">'+(chessGlyphs[p]||'')+'</span></button>';
      }).join('');
      return;
    }
    let values,classes=[],size=4;
    if(s.id==='pairs'){status.textContent=s.moves+' turns';values=s.tiles.map((v,i)=>s.open.includes(i)||s.matched.includes(i)?glyphs[v]:'?');classes=values.map((_,i)=>s.matched.includes(i)?'match':s.open.includes(i)?'on':'');}
    if(s.id==='cross'){status.textContent=s.turn==='bot'?'CPU thinking…':'You are X';values=s.board.map(x=>x||'·');size=3;}
    if(s.id==='lights'){size=2;status.textContent=showing?'Watch the sequence':'Your turn · '+(s.position+1)+' of '+s.sequence.length;values=['1','2','3','4'];classes=values.map(()=>'light-pad');}
    if(s.id==='merge'){
      status.textContent='Largest gem · '+Math.max(...s.board);
      grid.className='tile-board merge-board';
      grid.innerHTML=s.board.map(v=>'<span class="gem '+(v?'filled':'')+'" style="--gem-hue:'+(320+Math.log2(v||1)*35)%360+'">'+(v||'')+'</span>').join('');
      return;
    }
    if(s.id==='mines'){
      size=7;grid.className='tile-board mines-board';
      status.textContent=s.flagged.filter(Boolean).length+' flags · 8 mines';
      values=s.revealed.map((revealed,i)=>revealed?(rules.neighbors(i).filter(n=>s.mines.includes(n)).length||''):s.flagged[i]?'⚑':'');
      classes=s.revealed.map((revealed,i)=>revealed?'revealed':s.flagged[i]?'flagged':'');
    }
    grid.style.gridTemplateColumns='repeat('+size+',1fr)';
    grid.innerHTML=values.map((v,i)=>'<button class="tile '+(classes[i]||'')+'" style="--pad:'+pads[i%4]+'" data-tile="'+i+'" aria-label="'+(s.id==='pairs'?'Tile '+(i+1)+', '+(v==='?'?'hidden':v):s.id==='cross'?'Square '+(i+1)+', '+(v==='·'?'empty':v):s.id==='mines'?'Tile '+(i+1)+', '+(s.revealed[i]?v||'clear':s.flagged[i]?'flagged':'covered'):'Pad '+v)+'">'+v+'</button>').join('');
    if(focus!==undefined)grid.querySelector('[data-tile="'+focus+'"]')?.focus({preventScroll:true});
  }
  function rrect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
  function lerp(a,b,t){return a+(b-a)*t;}
  function drawEffects(c){
    for(const p of particles){
      c.globalAlpha=Math.max(0,p.life);c.fillStyle=p.color;
      c.beginPath();c.arc(p.x,p.y,p.size,0,Math.PI*2);c.fill();
    }
    c.globalAlpha=1;
    c.font='800 22px Inter,Segoe UI,sans-serif';c.textAlign='center';
    for(const p of popups){
      c.globalAlpha=Math.max(0,p.life);c.fillStyle=p.color;
      c.fillText(p.text,p.x,p.y);
    }
    c.globalAlpha=1;c.textAlign='left';
  }
  function drawSky(c,ticks,topCol,botCol,sunX=760,sunY=110){
    const sky=c.createLinearGradient(0,0,0,540);
    sky.addColorStop(0,topCol);sky.addColorStop(1,botCol);
    c.fillStyle=sky;c.fillRect(0,0,960,540);
    // Distant stars / clouds
    c.fillStyle='rgba(255,255,255,0.22)';
    for(let i=0;i<18;i++){
      const sx=((i*137-ticks*0.4)%960+960)%960,sy=28+(i*53)%180;
      c.beginPath();c.arc(sx,sy,1.5+(i%2),0,Math.PI*2);c.fill();
    }
    const sun=c.createRadialGradient(sunX,sunY,12,sunX,sunY,78);
    sun.addColorStop(0,'#fef08a');sun.addColorStop(0.55,'#fb923c');sun.addColorStop(1,'rgba(251,146,60,0)');
    c.fillStyle=sun;c.beginPath();c.arc(sunX,sunY,78,0,Math.PI*2);c.fill();
  }
  function paint(c,s,alpha){
    const p=prevState||s;
    const ticks=lerp(p.ticks??s.ticks,s.ticks,alpha);

    if(s.id==='moto'){
      drawSky(c,ticks,'#0c4a6e','#7dd3fc',790,96);
      // Parallax mountains
      c.fillStyle='#0369a1';c.beginPath();c.moveTo(0,410);
      for(let x=0;x<=960;x+=80)c.lineTo(x,330-Math.abs(Math.sin((x+ticks*1.5)*0.008))*75);
      c.lineTo(960,410);c.closePath();c.fill();
      c.fillStyle='#0f172a';c.fillRect(0,410,960,130);
      c.shadowColor='#38bdf8';c.shadowBlur=12;c.fillStyle='#38bdf8';c.fillRect(0,408,960,5);c.shadowBlur=0;
      for(let i=0;i<12;i++){
        const rx=((i*90-ticks*12)%960+960)%960;
        c.fillStyle='rgba(255,255,255,0.25)';c.fillRect(rx,465,44,5);
      }
      for(let i=0;i<s.ramps.length;i++){
        const rm=s.ramps[i],pr=p.ramps?.[i]||rm;
        const rx=(Math.abs(pr.x-rm.x)<60?lerp(pr.x,rm.x,alpha):rm.x)*4;
        const rw=rm.w*4,rh=rm.h*2.2;
        const rg=c.createLinearGradient(rx,410-rh,rx+rw,410);
        rg.addColorStop(0,'#fb923c');rg.addColorStop(1,'#ea580c');
        c.fillStyle=rg;c.beginPath();c.moveTo(rx,410);c.lineTo(rx+rw,410-rh);c.lineTo(rx+rw,410);c.closePath();c.fill();
        c.strokeStyle='#fde047';c.lineWidth=3;c.beginPath();c.moveTo(rx,410);c.lineTo(rx+rw,410-rh);c.stroke();
      }
      const my=410-lerp(p.y??s.y,s.y,alpha)*2.2;
      c.save();c.translate(184,my-26);c.rotate((lerp(p.angle??s.angle,s.angle,alpha)*Math.PI)/180);
      // Wheels with glowing rims
      for(const wx of [-30,30]){
        c.fillStyle='#090d16';c.beginPath();c.arc(wx,16,17,0,Math.PI*2);c.fill();
        c.strokeStyle='#38bdf8';c.lineWidth=3;c.beginPath();c.arc(wx,16,10,0,Math.PI*2);c.stroke();
      }
      // Sportbike chassis & rider
      c.fillStyle='#f97316';rrect(c,-34,-8,68,20,8);c.fill();
      c.fillStyle='#e2e8f0';rrect(c,-12,-22,26,16,6);c.fill();
      c.fillStyle='#f8fafc';c.beginPath();c.arc(8,-28,12,0,Math.PI*2);c.fill();
      c.fillStyle='#0ea5e9';rrect(c,6,-33,14,9,4);c.fill();
      c.restore();drawEffects(c);return;
    }

    if(s.id==='climb'){
      drawSky(c,ticks,'#0369a1','#bae6fd',800,88);
      const dist=lerp(p.dist??s.dist,s.dist,alpha)*4;
      // Distant hills
      c.fillStyle='rgba(2,132,199,0.28)';c.beginPath();c.moveTo(0,540);
      for(let x=0;x<=960;x+=40)c.lineTo(x,300+Math.sin((x+dist*0.3)*0.008)*45);
      c.lineTo(960,540);c.closePath();c.fill();
      // Foreground terrain
      const hillY=x=>375+Math.sin((x+dist)*0.012)*52+Math.cos((x+dist)*0.006)*26;
      const grd=c.createLinearGradient(0,320,0,540);
      grd.addColorStop(0,'#22c55e');grd.addColorStop(1,'#15803d');
      c.fillStyle=grd;c.beginPath();c.moveTo(0,540);
      for(let x=0;x<=960;x+=16)c.lineTo(x,hillY(x));
      c.lineTo(960,540);c.closePath();c.fill();
      c.strokeStyle='#86efac';c.lineWidth=4;c.beginPath();
      for(let x=0;x<=960;x+=16){if(x===0)c.moveTo(x,hillY(x));else c.lineTo(x,hillY(x));}
      c.stroke();
      for(const it of (s.items||[])){
        const ix=it.x*4,iy=hillY(ix);
        if(it.kind==='fuel'){
          c.shadowColor='#fde047';c.shadowBlur=12;c.fillStyle='#ef4444';rrect(c,ix-16,iy-42,32,38,6);c.fill();c.shadowBlur=0;
          c.fillStyle='#fde047';rrect(c,ix-8,iy-30,16,12,3);c.fill();
        }else{
          c.fillStyle='#334155';c.beginPath();c.arc(ix,iy-16,20,0,Math.PI*2);c.fill();
          c.fillStyle='#64748b';c.beginPath();c.arc(ix-5,iy-21,7,0,Math.PI*2);c.fill();
        }
      }
      const cy=hillY(210)-lerp(p.y??s.y,s.y,alpha)*2.2;
      c.fillStyle='#ef4444';rrect(c,164,cy-48,92,30,10);c.fill();
      c.fillStyle='#fca5a5';rrect(c,186,cy-62,48,18,6);c.fill();
      for(const wx of [184,236]){
        c.fillStyle='#0f172a';c.beginPath();c.arc(wx,cy-14,16,0,Math.PI*2);c.fill();
        c.fillStyle='#94a3b8';c.beginPath();c.arc(wx,cy-14,7,0,Math.PI*2);c.fill();
      }
      c.fillStyle='rgba(15,23,42,0.6)';rrect(c,24,24,200,18,9);c.fill();
      c.fillStyle=s.fuel<25?'#ef4444':'#22c55e';rrect(c,27,27,Math.max(0,194*(s.fuel/100)),12,6);c.fill();
      drawEffects(c);return;
    }

    if(s.id==='slice'){
      const bgS=c.createRadialGradient(480,270,40,480,270,560);
      bgS.addColorStop(0,'#78350f');bgS.addColorStop(1,'#291205');
      c.fillStyle=bgS;c.fillRect(0,0,960,540);
      c.strokeStyle='rgba(255,255,255,0.05)';c.lineWidth=2;
      for(let y=60;y<540;y+=70){c.beginPath();c.moveTo(0,y);c.lineTo(960,y);c.stroke();}
      const cols=['#22c55e','#ef4444','#facc15','#fb923c'];
      for(let i=0;i<s.fruits.length;i++){
        const f=s.fruits[i],pf=p.fruits?.find(q=>q.id===f.id)||f;
        const fx=lerp(pf.x,f.x,alpha)*4,fy=lerp(pf.y,f.y,alpha)*2.1;
        if(f.bomb){
          c.fillStyle='#0f172a';c.beginPath();c.arc(fx,fy,30,0,Math.PI*2);c.fill();
          c.strokeStyle='#475569';c.lineWidth=3;c.stroke();
          c.shadowColor='#ef4444';c.shadowBlur=12;c.fillStyle='#ef4444';c.beginPath();c.arc(fx+14,fy-24,7,0,Math.PI*2);c.fill();c.shadowBlur=0;
        }else{
          c.shadowColor=cols[f.kind];c.shadowBlur=16;c.fillStyle=cols[f.kind];
          c.beginPath();c.arc(fx,fy,30,0,Math.PI*2);c.fill();c.shadowBlur=0;
          c.fillStyle='rgba(255,255,255,0.28)';c.beginPath();c.arc(fx,fy,22,0,Math.PI*2);c.fill();
          c.fillStyle='rgba(255,255,255,0.6)';c.beginPath();c.arc(fx-9,fy-9,7,0,Math.PI*2);c.fill();
        }
      }
      drawEffects(c);return;
    }

    if(s.id==='wave'){
      drawSky(c,ticks,'#090d24','#1e1b4b',820,100);
      const wy=lerp(p.y??s.y,s.y,alpha)*2.1;
      trail.push({x:240,y:wy});
      c.shadowColor='#38bdf8';c.shadowBlur=14;c.strokeStyle='#38bdf8';c.lineWidth=7;c.beginPath();
      trail.forEach((pt,i)=>{const tx=pt.x-(trail.length-i)*24;if(i===0)c.moveTo(tx,pt.y);else c.lineTo(tx,pt.y);});
      c.stroke();c.shadowBlur=0;
      for(let i=0;i<s.gates.length;i++){
        const g=s.gates[i],pg=p.gates?.[i]||g;
        const gx=(Math.abs(pg.x-g.x)<60?lerp(pg.x,g.x,alpha):g.x)*4;
        const topH=(g.gapY-g.gapH/2)*2.1,botY=(g.gapY+g.gapH/2)*2.1;
        c.shadowColor='#d946ef';c.shadowBlur=14;c.fillStyle='#d946ef';
        rrect(c,gx,0,58,topH,8);c.fill();
        rrect(c,gx,botY,58,540-botY,8);c.fill();c.shadowBlur=0;
      }
      c.shadowColor='#7dd3fc';c.shadowBlur=18;c.fillStyle='#e0f2fe';
      c.beginPath();c.moveTo(266,wy);c.lineTo(222,wy-18);c.lineTo(222,wy+18);c.closePath();c.fill();c.shadowBlur=0;
      drawEffects(c);return;
    }

    if(s.id==='penalty'){
      const fld=c.createLinearGradient(0,0,0,540);
      fld.addColorStop(0,'#090d16');fld.addColorStop(0.45,'#1e293b');fld.addColorStop(0.46,'#16a34a');fld.addColorStop(1,'#15803d');
      c.fillStyle=fld;c.fillRect(0,0,960,540);
      // Floodlights
      for(const lx of [160,800]){c.fillStyle='rgba(255,255,255,0.12)';c.beginPath();c.moveTo(lx,0);c.lineTo(lx-140,260);c.lineTo(lx+140,260);c.closePath();c.fill();}
      c.strokeStyle='#ffffff';c.lineWidth=8;c.strokeRect(240,95,480,155);
      c.strokeStyle='rgba(255,255,255,0.22)';c.lineWidth=2;
      for(let x=260;x<720;x+=30){c.beginPath();c.moveTo(x,95);c.lineTo(x,250);c.stroke();}
      const gkX=240+lerp(p.gk??s.gk,s.gk,alpha)*2;
      c.fillStyle='#facc15';rrect(c,gkX-24,154,48,86,10);c.fill();
      c.fillStyle='#ffffff';c.beginPath();c.arc(gkX-30,180,10,0,Math.PI*2);c.arc(gkX+30,180,10,0,Math.PI*2);c.fill();
      if(s.shot){
        const t=lerp(p.shot?.frame??s.shot.frame,s.shot.frame,alpha)/18;
        const bx=lerp(480,240+s.shot.tx*2,t),by=lerp(450,175,t);
        c.fillStyle='#ffffff';c.beginPath();c.arc(bx,by,20-t*6,0,Math.PI*2);c.fill();
      }else{
        const ax=480+lerp(p.aim??s.aim,s.aim,alpha)*200;
        c.strokeStyle='#ef4444';c.lineWidth=4;c.beginPath();c.arc(ax,175,20,0,Math.PI*2);c.stroke();
        c.fillStyle='#ffffff';c.beginPath();c.arc(480,450,20,0,Math.PI*2);c.fill();
      }
      drawEffects(c);return;
    }

    if(s.id==='crowd'){
      drawSky(c,ticks,'#0369a1','#1e3a8a',780,75);
      const projX=(lane,z)=>480+(lane-1)*(90+(1-z)*220);
      const projY=z=>155+(1-z)*355;
      c.fillStyle='#1e293b';c.beginPath();c.moveTo(310,155);c.lineTo(650,155);c.lineTo(940,510);c.lineTo(20,510);c.closePath();c.fill();
      for(const g of s.gates.slice().sort((a,b)=>b.z-a.z)){
        const cx=projX(g.lane,g.z),cy=projY(g.z),sc=0.35+(1-g.z)*0.95;
        const good=g.op!=='-';
        c.fillStyle=good?'rgba(56,189,248,0.88)':'rgba(239,68,68,0.88)';
        rrect(c,cx-68*sc,cy-82*sc,136*sc,82*sc,10*sc);c.fill();
        c.fillStyle='#ffffff';c.font='800 '+Math.round(32*sc)+'px Inter,sans-serif';c.textAlign='center';
        c.fillText(g.op+g.val,cx,cy-30*sc);c.textAlign='left';
      }
      const px=projX(lerp(p.lane??s.lane,s.lane,alpha),0.14),py=projY(0.14);
      const dots=Math.min(20,s.count);
      for(let i=0;i<dots;i++){
        const ox=((i%5)-2)*18,oy=Math.floor(i/5)*15;
        c.fillStyle='#38bdf8';c.beginPath();c.arc(px+ox,py-16-oy,10,0,Math.PI*2);c.fill();
      }
      c.fillStyle='#ffffff';c.font='800 26px Inter,sans-serif';c.textAlign='center';
      c.fillText(String(s.count),px,py-66);c.textAlign='left';
      drawEffects(c);return;
    }

    if(s.id==='metro'){
      drawSky(c,ticks,'#0f0c29','#302b63',800,88);
      for(let i=0;i<16;i++){
        const bx=i*64-10,bh=40+(i*31)%70;
        c.fillStyle=i%2?'#1b163a':'#251e4d';c.fillRect(bx,185-bh,56,bh);
        c.fillStyle='rgba(255,180,120,0.4)';c.fillRect(bx+10,194-bh,6,10);c.fillRect(bx+28,208-bh,6,10);
      }
      const gnd=c.createLinearGradient(0,185,0,540);
      gnd.addColorStop(0,'#1b182e');gnd.addColorStop(1,'#0b0c16');
      c.fillStyle=gnd;c.fillRect(0,185,960,355);
      const projX=(lane,z)=>480+(lane-1)*(90+(1-z)*220);
      const projY=z=>185+(1-z)*325;
      for(let k=0;k<12;k++){
        const z=((k/12)-(ticks*0.032)%(1/12)+1)%1,y=projY(z),t=1-z,w=36+t*100;
        c.fillStyle='rgba(120,105,160,'+(0.18+t*0.35)+')';
        for(let l=0;l<3;l++)c.fillRect(projX(l,z)-w/2,y-2,w,5);
      }
      for(let l=0;l<3;l++)for(const off of [-1,1]){
        c.strokeStyle=l===1?'#38bdf8':'#a855f7';c.lineWidth=3;
        c.beginPath();c.moveTo(projX(l,1)+off*14,projY(1));c.lineTo(projX(l,0)+off*66,projY(0));c.stroke();
      }
      const sorted=s.items.map((it,idx)=>{
        const pi=p.items?.[idx];
        const z=(pi&&pi.lane===it.lane&&pi.kind===it.kind&&pi.z>=it.z)?lerp(pi.z,it.z,alpha):it.z;
        return {lane:it.lane,kind:it.kind,z};
      }).filter(it=>it.z>=0&&it.z<=1).sort((a,b)=>b.z-a.z);
      for(const it of sorted){
        const t=1-it.z,cx=projX(it.lane,it.z),cy=projY(it.z),sc=0.3+t*1.1;
        if(it.kind==='coin'){
          const bob=Math.sin(ticks*0.4+it.z*10)*5*sc;
          c.shadowColor='#ffd15c';c.shadowBlur=12;c.fillStyle='#ffd15c';
          c.beginPath();c.ellipse(cx,cy-20*sc+bob,14*sc*(0.65+0.35*Math.abs(Math.cos(ticks*0.3))),14*sc,0,0,Math.PI*2);c.fill();c.shadowBlur=0;
        }else if(it.kind==='barrier'){
          const bw=100*sc,bh=34*sc;
          c.fillStyle='#fb7185';rrect(c,cx-bw/2,cy-bh,bw,bh,6*sc);c.fill();
          c.fillStyle='#fff1f2';c.fillRect(cx-bw/2+8*sc,cy-bh+7*sc,bw-16*sc,7*sc);
        }else if(it.kind==='gate'){
          const bw=112*sc,bh=82*sc;
          c.fillStyle='#64748b';c.fillRect(cx-bw/2,cy-bh,8*sc,bh);c.fillRect(cx+bw/2-8*sc,cy-bh,8*sc,bh);
          c.shadowColor='#ec4899';c.shadowBlur=12;c.fillStyle='#ec4899';rrect(c,cx-bw/2-5*sc,cy-bh,bw+10*sc,32*sc,6*sc);c.fill();c.shadowBlur=0;
        }else if(it.kind==='train'){
          const bw=108*sc,bh=102*sc;
          const tg=c.createLinearGradient(cx-bw/2,cy-bh,cx+bw/2,cy);
          tg.addColorStop(0,'#3b82f6');tg.addColorStop(1,'#1d4ed8');
          c.fillStyle=tg;rrect(c,cx-bw/2,cy-bh,bw,bh,10*sc);c.fill();
          c.fillStyle='#0f172a';rrect(c,cx-bw/2+12*sc,cy-bh+16*sc,bw-24*sc,30*sc,6*sc);c.fill();
          c.fillStyle='#fde047';rrect(c,cx-bw/2,cy-bh+54*sc,bw,9*sc,2*sc);c.fill();
          c.shadowColor='#fef08a';c.shadowBlur=14;c.fillStyle='#fef08a';
          c.beginPath();c.arc(cx-bw/4,cy-20*sc,7*sc,0,Math.PI*2);c.arc(cx+bw/4,cy-20*sc,7*sc,0,Math.PI*2);c.fill();c.shadowBlur=0;
        }
      }
      const pl=lerp(p.lane??s.lane,s.lane,alpha),ph=lerp(p.height??s.height,s.height,alpha)*2;
      const px=projX(pl,0.14),py=projY(0.14),sliding=s.slide>0;
      c.fillStyle='rgba(0,0,0,0.45)';c.beginPath();c.ellipse(px,py+4,28,9,0,0,Math.PI*2);c.fill();
      const bodyH=sliding?28:54,bodyW=sliding?42:32,ry=py-ph-bodyH;
      c.shadowColor='#38bdf8';c.shadowBlur=16;c.fillStyle='#38bdf8';rrect(c,px-bodyW/2,ry,bodyW,bodyH,10);c.fill();c.shadowBlur=0;
      c.fillStyle='#0f172a';rrect(c,px-bodyW/2+5,ry+7,bodyW-10,12,4);c.fill();
      c.fillStyle='#fb923c';rrect(c,px-bodyW/2+6,ry+bodyH-14,bodyW-12,7,3);c.fill();
      drawEffects(c);return;
    }

    if(s.id==='runner'){
      drawSky(c,ticks,'#171132','#4d2659',760,95);
      for(let i=0;i<16;i++){
        const x=((i*72-ticks*2.5)%1152+1152)%1152-72,y=250+(i*54)%110;
        c.fillStyle=i%2?'#291d4a':'#3b275c';rrect(c,x,y,56,425-y,5);c.fill();
        c.fillStyle='#f09bb2';c.fillRect(x+10,y+18,6,12);
      }
      c.fillStyle='#1e1b38';c.fillRect(0,425,960,115);
      c.shadowColor='#ff6e9c';c.shadowBlur=14;c.fillStyle='#ff7ea8';c.fillRect(0,422,960,6);c.shadowBlur=0;
      for(let i=0;i<s.obstacles.length;i++){
        const o=s.obstacles[i],po=p.obstacles?.[i]||o;
        const ox=(Math.abs(po.x-o.x)<60?lerp(po.x,o.x,alpha):o.x)*4;
        const ow=o.width*3.2,oh=o.height*2.2;
        c.fillStyle='#fb7185';rrect(c,ox,425-oh,ow,oh,6);c.fill();
      }
      const h=lerp(p.height??s.height,s.height,alpha)*2.2,py=382-h;
      c.shadowColor='#68f7e4';c.shadowBlur=16;c.fillStyle='#68f7e4';rrect(c,168,py,38,44,10);c.fill();c.shadowBlur=0;
      c.fillStyle='#0f172a';rrect(c,184,py+9,22,12,4);c.fill();
      drawEffects(c);return;
    }

    if(s.id==='hoop'){
      drawSky(c,ticks,'#0f172a','#1e1b4b',200,90);
      c.fillStyle='#4b2f43';c.fillRect(0,420,960,120);
      c.fillStyle='#f3b68c';c.fillRect(0,416,960,6);
      c.fillStyle='#94a3b8';c.fillRect(820,136,12,280);
      c.fillStyle='rgba(210,220,255,0.2)';c.strokeStyle='#e2e8f0';c.lineWidth=4;rrect(c,760,136,68,72,6);c.fill();c.stroke();
      c.shadowColor='#fb923c';c.shadowBlur=12;c.fillStyle='#fb923c';rrect(c,710,202,64,9,4);c.fill();c.shadowBlur=0;
      if(s.shot){
        const f=lerp(p.shot?.frame??s.shot.frame,s.shot.frame,alpha),t=f/22;
        const x=180+(s.shot.good?560:470)*t,y=330-(s.shot.good?128:74)*t-640*t*(1-t);
        c.fillStyle='#fb923c';c.beginPath();c.arc(x,y,16,0,Math.PI*2);c.fill();
      }else{
        c.fillStyle='#fb923c';c.beginPath();c.arc(180,330,16,0,Math.PI*2);c.fill();
        c.fillStyle='#1e293b';rrect(c,240,468,480,24,12);c.fill();
        c.fillStyle='#22c55e';rrect(c,420,468,120,24,8);c.fill();
        const ph=lerp(p.phase??s.phase,s.phase,alpha);
        c.fillStyle='#ffffff';rrect(c,240+ph/48*480-5,460,10,40,5);c.fill();
      }
      drawEffects(c);return;
    }

    if(s.id==='pong'){
      c.fillStyle='#090d16';c.fillRect(0,0,960,540);
      c.fillStyle='#0f172a';rrect(c,24,36,912,468,16);c.fill();
      c.strokeStyle='#334155';c.lineWidth=4;rrect(c,24,36,912,468,16);c.stroke();
      c.strokeStyle='rgba(148,163,184,0.25)';c.lineWidth=3;c.beginPath();c.arc(480,270,64,0,Math.PI*2);c.stroke();
      for(let y=54;y<486;y+=28){c.fillStyle='#334155';c.fillRect(478,y,4,14);}
      const py=lerp(p.player??s.player,s.player,alpha)*2.1,oy=lerp(p.opponent??s.opponent,s.opponent,alpha)*2.1;
      c.shadowColor='#2dd4bf';c.shadowBlur=16;c.fillStyle='#2dd4bf';rrect(c,52,py,16,84,8);c.fill();
      c.shadowColor='#fb7185';c.shadowBlur=16;c.fillStyle='#fb7185';rrect(c,892,oy,16,84,8);c.fill();c.shadowBlur=0;
      const bx=(s.ball?lerp(p.ball?.x??s.ball.x,s.ball.x,alpha):120)*4;
      const by=(s.ball?lerp(p.ball?.y??s.ball.y,s.ball.y,alpha):126)*2.1;
      c.shadowColor='#fde047';c.shadowBlur=16;c.fillStyle='#fef08a';c.beginPath();c.arc(bx,by,11,0,Math.PI*2);c.fill();c.shadowBlur=0;
      drawEffects(c);return;
    }

    if(s.id==='car'){
      const grass=c.createLinearGradient(0,0,960,0);
      grass.addColorStop(0,'#14532d');grass.addColorStop(0.18,'#166534');grass.addColorStop(0.82,'#166534');grass.addColorStop(1,'#14532d');
      c.fillStyle=grass;c.fillRect(0,0,960,540);
      c.fillStyle='#1f2937';c.fillRect(180,0,600,540);
      for(let y=-60;y<540;y+=64){
        const k=y+(ticks*13)%64;
        for(const tx of [86,874]){
          c.fillStyle='#052e16';c.beginPath();c.arc(tx,k+22,28,0,Math.PI*2);c.fill();
          c.fillStyle='#22c55e';c.beginPath();c.arc(tx-4,k+18,16,0,Math.PI*2);c.fill();
        }
        c.fillStyle='#facc15';c.fillRect(172,k,10,32);c.fillRect(778,k,10,32);
        c.fillStyle='#ffffff';c.fillRect(172,k+32,10,32);c.fillRect(778,k+32,10,32);
        for(const lx of [328,478,628]){c.fillStyle='rgba(248,250,252,0.75)';c.fillRect(lx,k,5,32);}
      }
      const drawCar=(cx,cy,col,stripe,isPlayer)=>{
        c.fillStyle='rgba(0,0,0,0.42)';rrect(c,cx-24,cy-36,52,78,12);c.fill();
        c.fillStyle='#090d16';
        for(const [wx,wy] of [[-29,-24],[21,-24],[-29,12],[21,12]]){rrect(c,cx+wx,cy+wy,9,18,3);c.fill();}
        if(isPlayer){
          const bm=c.createLinearGradient(cx,cy-40,cx,cy-150);
          bm.addColorStop(0,'rgba(254,240,138,0.34)');bm.addColorStop(1,'rgba(254,240,138,0)');
          c.fillStyle=bm;c.beginPath();c.moveTo(cx-18,cy-38);c.lineTo(cx-46,cy-150);c.lineTo(cx+46,cy-150);c.lineTo(cx+18,cy-38);c.closePath();c.fill();
        }
        c.fillStyle=col;rrect(c,cx-25,cy-40,50,80,12);c.fill();
        c.fillStyle=stripe;c.fillRect(cx-4,cy-38,8,76);
        c.fillStyle='#0f172a';rrect(c,cx-18,cy-22,36,18,6);c.fill();
        c.fillStyle='#1e293b';rrect(c,cx-16,cy+12,32,12,4);c.fill();
        c.fillStyle='#fef08a';rrect(c,cx-19,cy-38,10,5,2);c.fill();rrect(c,cx+9,cy-38,10,5,2);c.fill();
        c.fillStyle='#ef4444';rrect(c,cx-19,cy+33,10,5,2);c.fill();rrect(c,cx+9,cy+33,10,5,2);c.fill();
      };
      const pal=[['#3b82f6','#bfdbfe'],['#eab308','#fef08a'],['#10b981','#a7f3d0'],['#a855f7','#e9d5ff']];
      s.enemies.forEach((e,i)=>{
        const pe=p.enemies?.[i];
        const ey=(pe&&Math.abs(pe.x-e.x)<5&&e.y>=pe.y?lerp(pe.y,e.y,alpha):e.y)*2.1;
        drawCar(e.x*4,ey,pal[e.kind][0],pal[e.kind][1],false);
      });
      drawCar(lerp(p.x??s.x,s.x,alpha)*4,lerp(p.y??s.y,s.y,alpha)*2.1,'#ef4444','#ffffff',true);
      drawEffects(c);return;
    }

    if(s.id==='drift'){
      // Grassy highway shoulders & roadside trees
      const grass=c.createLinearGradient(0,0,960,0);
      grass.addColorStop(0,'#064e3b');grass.addColorStop(0.22,'#065f46');grass.addColorStop(0.78,'#065f46');grass.addColorStop(1,'#064e3b');
      c.fillStyle=grass;c.fillRect(0,0,960,540);
      // 3-lane highway asphalt
      c.fillStyle='#1e293b';c.fillRect(210,0,540,540);
      for(let y=-60;y<540;y+=64){
        const k=y+(ticks*12)%64;
        // Roadside trees
        for(const tx of [95,865]){
          c.fillStyle='#022c22';c.beginPath();c.arc(tx,k+22,26,0,Math.PI*2);c.fill();
          c.fillStyle='#10b981';c.beginPath();c.arc(tx-4,k+18,16,0,Math.PI*2);c.fill();
        }
        // Curbs & lane dashes
        c.fillStyle='#ef4444';c.fillRect(202,k,10,32);c.fillRect(748,k,10,32);
        c.fillStyle='#ffffff';c.fillRect(202,k+32,10,32);c.fillRect(748,k+32,10,32);
        c.fillStyle='rgba(248,250,252,0.75)';c.fillRect(387,k,6,34);c.fillRect(567,k,6,34);
      }
      const car=(lane,y,bodyCol,stripeCol,playerCar=false)=>{
        const x=270+lane*180;
        // Shadow
        c.fillStyle='rgba(0,0,0,0.45)';rrect(c,x+4,y+6,58,92,14);c.fill();
        // 4 Tires
        c.fillStyle='#090d16';
        for(const [wx,wy] of [[-5,12],[51,12],[-5,62],[51,62]]){rrect(c,x+wx,y+wy,10,20,3);c.fill();}
        // Headlight beams for player car
        if(playerCar){
          const beam=c.createLinearGradient(x+28,y,x+28,y-140);
          beam.addColorStop(0,'rgba(254,240,138,0.34)');beam.addColorStop(1,'rgba(254,240,138,0)');
          c.fillStyle=beam;c.beginPath();c.moveTo(x+6,y+4);c.lineTo(x-22,y-140);c.lineTo(x+78,y-140);c.lineTo(x+50,y+4);c.closePath();c.fill();
        }
        // Aerodynamic body
        c.fillStyle=bodyCol;rrect(c,x,y,56,90,14);c.fill();
        // Racing stripe
        c.fillStyle=stripeCol;c.fillRect(x+23,y+2,10,86);
        // Front & rear windshields
        c.fillStyle='#0f172a';rrect(c,x+8,y+18,40,22,7);c.fill();
        c.fillStyle='#1e293b';rrect(c,x+10,y+58,36,14,5);c.fill();
        // Roof
        c.fillStyle=bodyCol;rrect(c,x+10,y+38,36,22,4);c.fill();
        // Headlights & taillights
        c.fillStyle='#fef08a';rrect(c,x+6,y+2,12,5,2);c.fill();rrect(c,x+38,y+2,12,5,2);c.fill();
        c.fillStyle='#ef4444';rrect(c,x+6,y+83,12,5,2);c.fill();rrect(c,x+38,y+83,12,5,2);c.fill();
      };
      s.cars.forEach((o,i)=>{
        const po=p.cars?.[i];
        const cy=(po&&po.lane===o.lane&&o.y>=po.y?lerp(po.y,o.y,alpha):o.y)*60;
        const pal=[['#ec4899','#fbcfe8'],['#f97316','#fed7aa'],['#8b5cf6','#ddd6fe']][o.lane];
        car(o.lane,cy,pal[0],pal[1],false);
      });
      car(lerp(p.lane??s.lane,s.lane,alpha),424,'#0ea5e9','#ffffff',true);
      drawEffects(c);return;
    }

    if(s.id==='snake'){
      c.fillStyle='#090d16';c.fillRect(0,0,960,540);
      const cell=36,ox=264,oy=54;
      c.strokeStyle='#1e293b';c.lineWidth=4;rrect(c,ox-8,oy-8,448,448,14);c.stroke();
      for(let y=0;y<12;y++)for(let x=0;x<12;x++){
        c.fillStyle=(x+y)%2?'#0f1f1c':'#132924';rrect(c,ox+x*cell+1,oy+y*cell+1,cell-2,cell-2,5);c.fill();
      }
      const fx=ox+(s.food%12)*cell+cell/2,fy=oy+Math.floor(s.food/12)*cell+cell/2;
      c.shadowColor='#fb7185';c.shadowBlur=16;c.fillStyle='#fb7185';c.beginPath();c.arc(fx,fy,12,0,Math.PI*2);c.fill();c.shadowBlur=0;
      s.body.forEach((pt,i)=>{
        const bx=ox+(pt%12)*cell+3,by=oy+Math.floor(pt/12)*cell+3;
        c.fillStyle=i===0?'#a3e635':i%2?'#34d399':'#10b981';
        rrect(c,bx,by,cell-6,cell-6,9);c.fill();
      });
      drawEffects(c);return;
    }

    if(s.id==='stack'){
      c.fillStyle='#090d16';c.fillRect(0,0,960,540);
      const cell=30,ox=330,oy=26;
      c.fillStyle='#111827';rrect(c,ox-8,oy-8,316,496,12);c.fill();
      const block=(x,y,v)=>{
        const bx=ox+x*cell+1,by=oy+y*cell+1;
        c.fillStyle=v?blocks[v]:'#1e293b';rrect(c,bx,by,cell-2,cell-2,5);c.fill();
        if(v){c.fillStyle='rgba(255,255,255,0.35)';rrect(c,bx+3,by+3,cell-8,4,2);c.fill();}
      };
      s.board.forEach((v,i)=>block(i%10,Math.floor(i/10),v));
      s.shape.forEach((row,y)=>row.forEach((v,x)=>{if(v)block(s.x+x,s.y+y,s.color);}));
      drawEffects(c);return;
    }

    // Brick Blitz (breaker) 960x540
    c.fillStyle='#090d16';c.fillRect(0,0,960,540);
    s.bricks.forEach((v,i)=>{
      if(!v)return;
      const x=(i%12)*80+4,y=(Math.floor(i/12)+1)*34;
      c.fillStyle=['#fb7185','#fb923c','#a855f7'][Math.floor(i/12)];
      rrect(c,x,y,72,24,6);c.fill();
    });
    const padX=lerp(p.paddle??s.paddle,s.paddle,alpha)*80;
    c.shadowColor='#2dd4bf';c.shadowBlur=14;c.fillStyle='#2dd4bf';rrect(c,padX,468,236,16,8);c.fill();c.shadowBlur=0;
    const bx=lerp(p.bx??s.bx,s.bx,alpha)*80+40,by=lerp(p.by??s.by,s.by,alpha)*34+17;
    c.shadowColor='#fde047';c.shadowBlur=14;c.fillStyle='#fef08a';c.beginPath();c.arc(bx,by,11,0,Math.PI*2);c.fill();c.shadowBlur=0;
    drawEffects(c);
  }

  document.addEventListener('keyup',e=>{
    if(!current||current.ended||current.game!=='wave')return;
    if(e.key===' '||e.key==='ArrowUp'||e.key==='w')act('release');
  });
  document.addEventListener('keydown',e=>{
    if(settingsOpen&&e.key==='Escape'){e.preventDefault();closeSettings();return;}
    if(levelStop&&(e.key===' '||e.key==='Enter')){e.preventDefault();resumeLevel();return;}
    if(!current||current.ended||levelStop||settingsOpen||$('dialog').open||(!frequency&&current.game!=='merge')||e.altKey||e.metaKey||e.ctrlKey||e.target.tagName==='INPUT')return;
    if(e.key.toLowerCase()==='r'){e.preventDefault();start(current.game);return;}
    if(e.key.toLowerCase()==='f'){e.preventDefault();toggleFullscreen();return;}
    const action={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',' ':'space'}[e.key];
    if(action){if(e.key===' '&&e.target.tagName==='BUTTON'&&e.target.dataset.action!=='space')return;e.preventDefault();act(action);}
    if(e.key.toLowerCase()==='p')togglePause();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&current&&!current.ended&&frequency&&!paused)togglePause();});
  window.addEventListener('pagehide',()=>{if(hasPlayed(current))end();});
  return {open,rating};
})();
