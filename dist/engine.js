// Deterministic game rules shared by the browser and score verifier.
(() => {
  const specs = {
    drift: ['Neon Drift', 'Arcade', 'Dodge traffic on the neon highway.', 200],
    snake: ['Pixel Snake', 'Arcade', 'Collect fruit and keep your tail clear.', 225],
    stack: ['Block Drop', 'Puzzle', 'Rotate and fit blocks to clear full rows.', 480],
    pairs: ['Ghost Pairs', 'Puzzle', 'Flip two tiles at a time to find each pair.', 0],
    breaker: ['Brick Blitz', 'Arcade', 'Bounce the ball and break every brick.', 90],
    words: ['Word Shuffle', 'Word', 'Unscramble the letters to find the word.', 0],
    lights: ['Color Echo', 'Memory', 'Watch the lights, then repeat the sequence.', 0],
    cross: ['Tic Tac Toe', 'Strategy', 'Play as X. Get three in a row to win.', 0],
    runner: ['Rooftop Rush', 'Platformer', 'Jump over rooftop obstacles as the city speeds up.', 40],
    hoop: ['Midnight Hoops', 'Sports', 'Time ten shots from the free-throw line.', 40],
    pong: ['Circuit Rally', 'Sports', 'Return the ball and be first to five points.', 40],
    merge: ['Gem Merge', 'Puzzle', 'Slide matching gems together to build bigger numbers.', 0],
    mines: ['Moonfield Sweep', 'Strategy', 'Use the numbers to find safe ground on the moon.', 0],
    metro: ['Metro Dash', 'Arcade', '3-lane rail runner: dodge trains, jump barriers, slide under gates, grab coins.', 40],
    moto: ['Moto Wheelie', 'Sports', 'Jump ramps and hold wheelies over neon highway gaps.', 40],
    slice: ['Fruit Slash', 'Arcade', 'Tap or click flying fruit before it drops. Avoid bombs!', 40],
    wave: ['Neon Wave', 'Arcade', 'Hold to climb, release to dive through neon spike tunnels.', 35],
    climb: ['Hill Climb', 'Sports', 'Gas, brake, and jump over boulders while grabbing fuel cans!', 40],
    penalty: ['Penalty Kick', 'Sports', 'Aim your shot past the diving goalkeeper. 5 kicks!', 40],
    crowd: ['Gate Multiplier', 'Arcade', 'Steer your squad through + and x gates to grow your team.', 40],
    chess: ['Chess', 'Strategy', 'Play as White against the CPU. Checkmate the black king!', 0],
    car: ['Highway Racer', 'Arcade', 'Weave in all 4 directions through fast 4-lane highway traffic!', 40]
  };
  const shapes = [[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]],[[0,1,1],[1,1,0]],[[1,1,0],[0,1,1]]];
  const vocabulary = ['pixel','comet','robot','orbit','laser','jewel','crown','flame','ghost','storm','sword','grape','pearl','tiger','piano','zebra','ocean','cloud','lemon','maple'];
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function random(s,n) { s.seed = (Math.imul(s.seed,1664525)+1013904223)>>>0; return Math.floor(s.seed / 4294967296*n); }
  function shuffle(s,values) { const a=values.slice(); for(let i=a.length-1;i>0;i--) { const j=random(s,i+1); [a[j],a[i]]=[a[i],a[j]]; } return a; }
  function apple(s) { const free=Array.from({length:144},(_,i)=>i).filter(i=>!s.body.includes(i)); if(!free.length) s.done=true; else s.food=free[random(s,free.length)]; }
  function spawn(s) { const id=random(s,shapes.length); s.shape=shapes[id]; s.color=id+1; s.x=3; s.y=0; if(!fit(s,s.x,s.y,s.shape)) s.done=true; }
  function fit(s,x,y,shape) { return shape.every((row,j)=>row.every((v,i)=>!v||(x+i>=0&&x+i<10&&y+j<16&&!s.board[(y+j)*10+x+i]))); }
  function drop(s) {
    if(fit(s,s.x,s.y+1,s.shape)) {s.y++;return;}
    s.shape.forEach((r,j)=>r.forEach((v,i)=>{if(v)s.board[(s.y+j)*10+s.x+i]=s.color;}));
    let rows=0;
    for(let y=15;y>=0;y--) {if(s.board.slice(y*10,y*10+10).every(Boolean)){s.board.splice(y*10,10);s.board.unshift(...Array(10).fill(0));rows++;y++;}}
    s.score+=10+100*rows*rows; spawn(s);
  }
  function word(s) { s.letters=shuffle(s,[...s.words[s.round]]).join(''); if(s.letters===s.words[s.round])s.letters=s.letters.slice(1)+s.letters[0]; }
  function create(id,seed) {
    if(!Object.hasOwn(specs,id))throw Error('Unknown game');
    const s={id,seed:seed>>>0,score:0,level:1,done:false,ticks:0};
    if(id==='drift')Object.assign(s,{lane:1,cars:[]});
    if(id==='snake'){Object.assign(s,{body:[77,76,75],dx:1,dy:0,next:[1,0]});apple(s);}
    if(id==='stack'){s.board=Array(160).fill(0);spawn(s);}
    if(id==='pairs')Object.assign(s,{tiles:shuffle(s,[0,1,2,3,4,5,6,7,0,1,2,3,4,5,6,7]),open:[],matched:[],moves:0});
    if(id==='breaker')Object.assign(s,{paddle:5,bx:6,by:11,vx:1,vy:-1,bricks:Array(36).fill(true),lives:3});
    if(id==='words'){Object.assign(s,{words:shuffle(s,vocabulary).slice(0,5),round:0,attempts:3,feedback:''});word(s);}
    if(id==='lights')Object.assign(s,{sequence:[random(s,4)],position:0});
    if(id==='cross'){s.board=Array(9).fill('');s.turn='player';}
    if(id==='runner')Object.assign(s,{height:0,speed:0,obstacles:[{x:224,width:14,height:23}],nextSpawn:42});
    if(id==='hoop')Object.assign(s,{attempts:0,made:0,phase:0,shot:null,last:'Line up your shot'});
    if(id==='pong')Object.assign(s,{player:88,opponent:88,points:0,against:0,serve:0,ball:null});
    if(id==='merge'){s.board=Array(16).fill(0);addGem(s);addGem(s);}
    if(id==='mines')Object.assign(s,{mines:null,revealed:Array(49).fill(false),flagged:Array(49).fill(false)});
    if(id==='metro')Object.assign(s,{lane:1,height:0,vy:0,slide:0,items:[],nextSpawn:18,coins:0});
    if(id==='moto')Object.assign(s,{y:0,vy:0,angle:0,ramps:[{x:220,w:36,h:26}],nextRamp:45});
    if(id==='slice')Object.assign(s,{fruits:[],nextFruit:8,missed:0});
    if(id==='wave')Object.assign(s,{y:128,hold:false,gates:[{x:220,gapY:128,gapH:88}],nextGate:34});
    if(id==='climb')Object.assign(s,{dist:0,vx:3,y:0,vy:0,fuel:100,items:[{x:200,kind:'rock'}],nextSpawn:32,reason:''});
    if(id==='penalty')Object.assign(s,{kicks:0,goals:0,aim:0,dir:1,shot:null,gk:120});
    if(id==='crowd')Object.assign(s,{lane:1,count:5,gates:[],nextGate:16,wave:0,reason:''});
    if(id==='chess')Object.assign(s,{
      board:[...'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR'].map(c=>c==='.'?'':c),
      turn:'w',castle:{K:true,Q:true,k:true,q:true},ep:-1,lastMove:null,outcome:'',status:'Your turn (White)'
    });
    if(id==='car')Object.assign(s,{x:112,y:190,enemies:[],nextEnemy:16});
    return s;
  }
  function addGem(s){
    const free=s.board.flatMap((value,i)=>value?[]:[i]);
    if(free.length)s.board[free[random(s,free.length)]]=random(s,10)===0?4:2;
  }
  function slide(s,action){
    if(!['left','right','up','down'].includes(action))return;
    const vertical=action==='up'||action==='down',reverse=action==='right'||action==='down';
    const before=s.board.join(',');
    for(let line=0;line<4;line++){
      const cells=Array.from({length:4},(_,i)=>vertical?i*4+line:line*4+i);
      if(reverse)cells.reverse();
      const values=cells.map(i=>s.board[i]).filter(Boolean),merged=[];
      for(let i=0;i<values.length;i++){
        let value=values[i];
        if(value===values[i+1]){value*=2;s.score+=value;i++;}
        merged.push(value);
      }
      cells.forEach((cell,i)=>{s.board[cell]=merged[i]||0;});
    }
    if(s.board.join(',')!==before)addGem(s);
    s.done=s.board.every((value,i)=>value&&(i%4===3||value!==s.board[i+1])&&value!==s.board[i+4]);
  }
  function neighbors(i){
    const x=i%7,y=Math.floor(i/7), result=[];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if((dx||dy)&&x+dx>=0&&x+dx<7&&y+dy>=0&&y+dy<7)result.push(i+dy*7+dx);
    }
    return result;
  }
  function sweep(s,index){
    if(index<0||index>=49||s.flagged[index]||s.revealed[index])return;
    s.mines??=shuffle(s,Array.from({length:49},(_,i)=>i).filter(i=>i!==index&&!neighbors(index).includes(i))).slice(0,8);
    if(s.mines.includes(index)){s.hit=index;s.done=true;return;}
    const queue=[index];
    while(queue.length){
      const cell=queue.pop();
      if(s.revealed[cell]||s.flagged[cell])continue;
      s.revealed[cell]=true;s.score+=10;
      const nearby=neighbors(cell);
      if(!nearby.some(i=>s.mines.includes(i)))queue.push(...nearby);
    }
    if(s.score===410){s.score+=190;s.done=true;}
  }
  function run(s,action){
    if((action==='space'||action==='up')&&s.height===0)s.speed=10;
    if(action!=='tick')return;
    s.height=Math.max(0,s.height+s.speed);
    if(s.height>0)s.speed-=0.85;
    else if(s.speed<0)s.speed=0;
    const pace=Math.min(10,4+s.ticks/200+(s.level-1)*0.65);
    for(const o of s.obstacles){
      o.x-=pace;
      if(o.x<59&&o.x+o.width>42&&s.height<o.height){s.done=true;return;}
    }
    s.obstacles=s.obstacles.filter(o=>o.x+o.width>0);
    if(s.ticks>=s.nextSpawn){
      s.obstacles.push({x:240,width:12+random(s,7),height:15+random(s,13+Math.min(8,s.level))});
      s.nextSpawn=s.ticks+Math.max(22,46-s.level*3-Math.floor(s.ticks/120))+random(s,12);
    }
    s.score++;
    s.level=1+Math.floor(s.score/1200);
  }
  function hoops(s,action){
    if((action==='space'||action==='up')&&!s.shot){
      const accuracy=1-Math.abs(24-s.phase)/24;
      s.shot={frame:0,good:accuracy>=0.75,accuracy};
      s.last='Ball in the air';
    }
    if(action!=='tick')return;
    if(!s.shot){s.phase=(s.phase+1+Math.floor((s.level-1)/2))%48;return;}
    if(++s.shot.frame<22)return;
    s.attempts++;
    s.level=1+Math.floor(s.attempts/5);
    if(s.shot.good){s.made++;s.score+=s.shot.accuracy>=0.92?125:100;s.last='Basket!';}
    else s.last='Missed. Aim for the green zone.';
    s.shot=null;s.phase=0;s.done=s.attempts===10;
  }
  function rally(s,action){
    if(action==='up'||action==='down')s.player=Math.max(22,Math.min(190,s.player+(action==='up'?-16:16)));
    if(action!=='tick')return;
    if(!s.ball){
      if(++s.serve<21)return;
      s.ball={x:120,y:126,vx:s.points+s.against===0?4:random(s,2)?4:-4,vy:random(s,2)?2:-2};
      s.serve=0;
    }
    const b=s.ball,target=b.vx>0?b.y-19:104;
    const cpuSpd=Math.min(5,2+(s.level-1)*0.5);
    s.opponent=Math.max(22,Math.min(190,s.opponent+Math.max(-cpuSpd,Math.min(cpuSpd,target-s.opponent))));
    b.x+=b.vx;b.y+=b.vy;
    if(b.y<25||b.y>229){b.y=Math.max(25,Math.min(229,b.y));b.vy*=-1;}
    const side=b.vx<0?19:221,top=b.vx<0?s.player:s.opponent;
    if((b.vx<0?b.x<=side&&b.x-b.vx>side:b.x>=side&&b.x-b.vx<side)&&b.y>=top-3&&b.y<=top+43){
      b.vx=Math.sign(-b.vx)*Math.min(10,Math.abs(b.vx)+0.6);
      b.vy=(b.y-top-20)/5;
    }
    if(b.x<0||b.x>240){
      if(b.x>240){s.points++;s.score+=100;s.level=1+s.points;}else s.against++;
      s.ball=null;s.done=s.points===5||s.against===5;
    }
  }
  function cross(s,index){
    if(s.turn!=='player'||s.board[index])return;
    const win=v=>lines.some(l=>l.every(i=>s.board[i]===v));
    s.board[index]='X';
    if(win('X')){s.score=300;s.done=true;return;}
    const free=s.board.filter(v=>!v);
    if(!free.length){s.score=100;s.done=true;return;}
    s.turn='bot';
  }
  function crossBot(s){
    if(s.done||s.turn!=='bot')return;
    const win=v=>lines.some(l=>l.every(i=>s.board[i]===v));
    const free=shuffle(s,[0,1,2,3,4,5,6,7,8].filter(i=>!s.board[i]));
    if(!free.length){s.score=100;s.done=true;return;}
    const winning=v=>free.find(i=>{s.board[i]=v;const ok=win(v);s.board[i]='';return ok;});
    const choice=winning('O')??winning('X')??(free.includes(4)?4:free[0]);
    s.board[choice]='O';
    if(win('O')){s.done=true;return;}
    s.turn='player';
  }
  function metroRun(s,action){
    if(action==='left')s.lane=Math.max(0,s.lane-1);
    if(action==='right')s.lane=Math.min(2,s.lane+1);
    if((action==='up'||action==='space')&&s.height===0){s.vy=9.5;s.slide=0;}
    if(action==='down'){if(s.height>0)s.vy=-10;else s.slide=16;}
    if(action!=='tick')return;
    s.height=Math.max(0,s.height+s.vy);
    if(s.height>0)s.vy-=0.9;else if(s.vy<0)s.vy=0;
    if(s.slide>0)s.slide--;
    const dz=Math.min(0.062,0.024+s.ticks*0.00003+(s.level-1)*0.004);
    for(const it of s.items){
      it.z-=dz;
      if(it.lane===s.lane){
        if(it.kind==='coin'&&it.z>=0.08&&it.z<=0.21&&s.height<28){it.hit=true;s.coins++;s.score+=10;}
        else if(it.kind==='barrier'&&it.z>=0.11&&it.z<=0.18&&s.height<12){s.done=true;return;}
        else if(it.kind==='gate'&&it.z>=0.11&&it.z<=0.18&&s.slide===0){s.done=true;return;}
        else if(it.kind==='train'&&it.z>=0.08&&it.z<=0.22){s.done=true;return;}
      }
    }
    s.items=s.items.filter(it=>it.z>-0.05&&!it.hit);
    if(s.ticks>=s.nextSpawn){
      const safeLane=random(s,3);
      const kinds=['barrier','gate','train'];
      for(let l=0;l<3;l++){
        if(l!==safeLane&&(random(s,10)<Math.min(9,5+s.level))){
          s.items.push({lane:l,z:1.0,kind:kinds[random(s,kinds.length)]});
        }
      }
      if(random(s,10)<8){
        for(let k=0;k<3;k++)s.items.push({lane:safeLane,z:0.95+k*0.09,kind:'coin'});
      }
      s.nextSpawn=s.ticks+Math.max(14,28-s.level*2-Math.floor(s.ticks/90))+random(s,7);
    }
    s.score++;
    s.level=1+Math.floor(s.score/1500);
  }
  function motoStep(s,a){
    if((a==='up'||a==='space')&&s.y===0){s.vy=10.5;}
    if(a==='right'&&s.y>0)s.angle=Math.min(45,s.angle+12);
    if(a==='left'&&s.y>0)s.angle=Math.max(-45,s.angle-12);
    if(a!=='tick')return;
    s.y=Math.max(0,s.y+s.vy);
    if(s.y>0)s.vy-=0.85;else{s.vy=0;if(Math.abs(s.angle)>38){s.done=true;return;}s.angle*=0.6;}
    const spd=Math.min(10,4.5+s.ticks/200+(s.level-1)*0.6);
    for(const r of s.ramps){
      r.x-=spd;
      if(r.x<56&&r.x+r.w>36&&s.y<r.h-4){s.done=true;return;}
    }
    s.ramps=s.ramps.filter(r=>r.x+r.w>0);
    if(s.ticks>=s.nextRamp){
      s.ramps.push({x:245,w:24+random(s,16),h:18+random(s,16+Math.min(8,s.level))});
      s.nextRamp=s.ticks+Math.max(20,42-s.level*2-Math.floor(s.ticks/140))+random(s,12);
    }
    s.score+=2;
    s.level=1+Math.floor(s.score/2400);
  }
  function sliceStep(s,a){
    if(/^[0-9]+$/.test(a)){
      const id=Number(a),idx=s.fruits.findIndex(f=>f.id===id);
      if(idx>=0){
        const f=s.fruits[idx];s.fruits.splice(idx,1);
        if(f.bomb){s.done=true;return;}
        s.score+=25;
        s.level=1+Math.floor(s.score/600);
      }
      return;
    }
    if(a!=='tick')return;
    for(const f of s.fruits){f.x+=f.vx;f.y+=f.vy;f.vy+=0.38;}
    const kept=[];
    for(const f of s.fruits){
      if(f.y>260){if(!f.bomb&&++s.missed>=5){s.done=true;return;}}
      else kept.push(f);
    }
    s.fruits=kept;
    if(s.ticks>=s.nextFruit){
      const n=1+random(s,1+Math.min(3,s.level));
      for(let i=0;i<n;i++){
        s.fruits.push({id:s.ticks*10+i,x:40+random(s,160),y:248,vx:(random(s,5)-2)*1.1,vy:-(9.5+random(s,4)),kind:random(s,4),bomb:random(s,Math.max(3,8-s.level))===0});
      }
      s.nextFruit=s.ticks+Math.max(11,26-s.level*2-Math.floor(s.ticks/150))+random(s,7);
    }
  }
  function waveStep(s,a){
    if(a==='up'||a==='space')s.hold=true;
    if(a==='down'||a==='release')s.hold=false;
    if(a!=='tick')return;
    s.y+=s.hold?-5.5:5.5;
    if(s.y<12||s.y>244){s.done=true;return;}
    const spd=Math.min(8.5,3.8+s.ticks/220+(s.level-1)*0.55);
    for(const g of s.gates){
      g.x-=spd;
      if(g.x<64&&g.x+24>48&&(s.y<g.gapY-g.gapH/2||s.y>g.gapY+g.gapH/2)){s.done=true;return;}
    }
    s.gates=s.gates.filter(g=>g.x+24>0);
    if(s.ticks>=s.nextGate){
      s.gates.push({x:244,gapY:68+random(s,120),gapH:Math.max(48,92-s.level*5-Math.floor(s.ticks/180))});
      s.nextGate=s.ticks+Math.max(18,36-s.level*2-Math.floor(s.ticks/200));
    }
    s.score+=3;
    s.level=1+Math.floor(s.score/3600);
  }
  function climbStep(s,a){
    if(a==='right')s.vx=Math.min(6.5,s.vx+1.1);
    if(a==='left')s.vx=Math.max(1.5,s.vx-1.1);
    if((a==='up'||a==='space')&&s.y===0)s.vy=9.2;
    if(a!=='tick')return;
    s.y=Math.max(0,s.y+s.vy);
    if(s.y>0)s.vy-=0.85;else if(s.vy<0)s.vy=0;
    s.dist+=s.vx;
    s.fuel=Math.max(0,s.fuel-(0.26+s.vx*0.06+(s.level-1)*0.04));
    for(const it of s.items){
      it.x-=s.vx;
      if(it.kind==='fuel'&&it.x>=40&&it.x<=72&&s.y<24){it.hit=true;s.fuel=Math.min(100,s.fuel+32);s.score+=50;}
      else if(it.kind==='rock'&&it.x>=44&&it.x<=66&&s.y<14){s.done=true;s.reason='Crashed into a boulder!';return;}
    }
    s.items=s.items.filter(it=>it.x>-20&&!it.hit);
    if(s.ticks>=s.nextSpawn){
      s.items.push({x:250,kind:random(s,10)<4?'fuel':'rock'});
      s.nextSpawn=s.ticks+Math.max(16,25-s.level*2)+random(s,14);
    }
    if(s.fuel<=0){s.done=true;s.reason='Out of fuel!';return;}
    s.score+=Math.floor(s.vx);
    s.level=1+Math.floor(s.score/3000);
  }
  function penaltyStep(s,a){
    if((a==='space'||a==='up')&&!s.shot){
      const tx=120+s.aim*65;
      s.gk=55+random(s,130);
      const saved=Math.abs(tx-s.gk)<26;
      s.shot={frame:0,tx,saved};
    }
    if(a!=='tick')return;
    if(!s.shot){
      const aimSpd=0.12+(s.level-1)*0.035;
      s.aim+=s.dir*aimSpd;
      if(s.aim>=1){s.aim=1;s.dir=-1;}
      if(s.aim<=-1){s.aim=-1;s.dir=1;}
      return;
    }
    if(++s.shot.frame<18)return;
    s.kicks++;
    s.level=1+Math.floor(s.kicks/3);
    if(!s.shot.saved){s.goals++;s.score+=100;}
    s.shot=null;
    if(s.kicks>=5)s.done=true;
  }
  function crowdStep(s,a){
    if(a==='left')s.lane=Math.max(0,s.lane-1);
    if(a==='right')s.lane=Math.min(2,s.lane+1);
    if(a!=='tick')return;
    const dz=0.03+Math.min(0.025,(s.level-1)*0.004);
    for(const g of s.gates){
      g.z-=dz;
      if(!g.hit&&g.z<=0.18&&g.z>=0.08&&g.lane===s.lane){
        g.hit=true;
        if(g.op==='x')s.count=Math.min(999,s.count*g.val);
        else if(g.op==='+')s.count+=g.val;
        else s.count-=g.val;
        if(s.count<=0){s.count=0;s.done=true;s.reason='Squad wiped out!';return;}
        s.score+=25;
      }
    }
    s.gates=s.gates.filter(g=>g.z>-0.05&&!g.hit);
    if(s.ticks>=2400){s.score+=s.count*20;s.done=true;s.reason='Stage Clear!';return;}
    if(s.ticks>=s.nextGate){
      s.wave++;
      if(s.wave%4===0){
        const cost=12+s.wave*3;
        for(let l=0;l<3;l++)s.gates.push({lane:l,z:1.0,op:'-',val:cost});
      }else{
        const ops=[['+',5],['+',10],['x',2],['-',8],['-',15]];
        for(let l=0;l<3;l++){
          const o=ops[random(s,ops.length)];
          s.gates.push({lane:l,z:1.0,op:o[0],val:o[1]});
        }
      }
      s.nextGate=s.ticks+Math.max(18,26-s.level);
    }
    s.score++;
    s.level=1+Math.floor(s.ticks/800);
  }
  const isW=p=>p>='A'&&p<='Z',isB=p=>p>='a'&&p<='z';
  const pieceVal={p:10,n:30,b:30,r:50,q:90,k:0};
  function chessAttacked(b,sq,byWhite){
    const r=Math.floor(sq/8),c=sq%8;
    const pr=byWhite?r+1:r-1;
    if(pr>=0&&pr<8){for(const dc of [-1,1])if(c+dc>=0&&c+dc<8&&b[pr*8+c+dc]===(byWhite?'P':'p'))return true;}
    for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){
      const nr=r+dr,nc=c+dc;if(nr>=0&&nr<8&&nc>=0&&nc<8&&b[nr*8+nc]===(byWhite?'N':'n'))return true;
    }
    for(const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1]]){
      for(let nr=r+dr,nc=c+dc;nr>=0&&nr<8&&nc>=0&&nc<8;nr+=dr,nc+=dc){
        const p=b[nr*8+nc];if(p){if(p===(byWhite?'R':'r')||p===(byWhite?'Q':'q'))return true;break;}
      }
    }
    for(const [dr,dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
      for(let nr=r+dr,nc=c+dc;nr>=0&&nr<8&&nc>=0&&nc<8;nr+=dr,nc+=dc){
        const p=b[nr*8+nc];if(p){if(p===(byWhite?'B':'b')||p===(byWhite?'Q':'q'))return true;break;}
      }
    }
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      if(!dr&&!dc)continue;
      const nr=r+dr,nc=c+dc;if(nr>=0&&nr<8&&nc>=0&&nc<8&&b[nr*8+nc]===(byWhite?'K':'k'))return true;
    }
    return false;
  }
  function chessApply(b,castle,ep,m){
    const nb=b.slice(),nc={...castle},p=nb[m.from];let nep=-1;
    nb[m.to]=m.promo||p;nb[m.from]='';
    if(m.epCap!==undefined)nb[m.epCap]='';
    if(m.rookFrom!==undefined){nb[m.rookTo]=nb[m.rookFrom];nb[m.rookFrom]='';}
    if(p==='K'){nc.K=false;nc.Q=false;}if(p==='k'){nc.k=false;nc.q=false;}
    if(m.from===63||m.to===63)nc.K=false;if(m.from===56||m.to===56)nc.Q=false;
    if(m.from===7||m.to===7)nc.k=false;if(m.from===0||m.to===0)nc.q=false;
    if((p==='P'||p==='p')&&Math.abs(m.to-m.from)===16)nep=(m.from+m.to)/2;
    return {b:nb,castle:nc,ep:nep};
  }
  function chessLegal(s,white){
    const b=s.board,own=white?isW:isB,opp=white?isB:isW,moves=[];
    for(let i=0;i<64;i++){
      const p=b[i];if(!p||!own(p))continue;
      const r=Math.floor(i/8),c=i%8,t=p.toLowerCase();
      const add=(to,extra={})=>{
        const m={from:i,to,...extra};
        const nxt=chessApply(b,s.castle,s.ep,m);
        const kSq=nxt.b.indexOf(white?'K':'k');
        if(kSq>=0&&!chessAttacked(nxt.b,kSq,!white))moves.push(m);
      };
      if(t==='p'){
        const dir=white?-1:1,startR=white?6:1,promR=white?0:7;
        const f1=(r+dir)*8+c;
        if(r+dir>=0&&r+dir<8&&!b[f1]){
          if(r+dir===promR)add(f1,{promo:white?'Q':'q'});else add(f1);
          if(r===startR&&!b[(r+dir*2)*8+c])add((r+dir*2)*8+c);
        }
        for(const dc of [-1,1]){
          if(c+dc<0||c+dc>=8)continue;
          const cap=(r+dir)*8+c+dc;
          if(b[cap]&&opp(b[cap])){if(r+dir===promR)add(cap,{promo:white?'Q':'q'});else add(cap);}
          else if(cap===s.ep)add(cap,{epCap:r*8+c+dc});
        }
      }else if(t==='n'){
        for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){
          const nr=r+dr,nc=c+dc;if(nr>=0&&nr<8&&nc>=0&&nc<8&&!own(b[nr*8+nc]))add(nr*8+nc);
        }
      }else if(t==='k'){
        for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
          if(!dr&&!dc)continue;
          const nr=r+dr,nc=c+dc;if(nr>=0&&nr<8&&nc>=0&&nc<8&&!own(b[nr*8+nc]))add(nr*8+nc);
        }
        if(white&&i===60&&!chessAttacked(b,60,false)){
          if(s.castle.K&&!b[61]&&!b[62]&&b[63]==='R'&&!chessAttacked(b,61,false))add(62,{rookFrom:63,rookTo:61});
          if(s.castle.Q&&!b[59]&&!b[58]&&!b[57]&&b[56]==='R'&&!chessAttacked(b,59,false))add(58,{rookFrom:56,rookTo:59});
        }
        if(!white&&i===4&&!chessAttacked(b,4,true)){
          if(s.castle.k&&!b[5]&&!b[6]&&b[7]==='r'&&!chessAttacked(b,5,true))add(6,{rookFrom:7,rookTo:5});
          if(s.castle.q&&!b[3]&&!b[2]&&!b[1]&&b[0]==='r'&&!chessAttacked(b,3,true))add(2,{rookFrom:0,rookTo:3});
        }
      }else{
        const dirs=t==='r'?[[-1,0],[1,0],[0,-1],[0,1]]:t==='b'?[[-1,-1],[-1,1],[1,-1],[1,1]]:[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
        for(const [dr,dc] of dirs){
          for(let nr=r+dr,nc=c+dc;nr>=0&&nr<8&&nc>=0&&nc<8;nr+=dr,nc+=dc){
            const sq=nr*8+nc;if(own(b[sq]))break;add(sq);if(b[sq])break;
          }
        }
      }
    }
    return moves;
  }
  const sqToAlg=i=>'abcdefgh'[i%8]+(8-Math.floor(i/8));
  const algToSq=a=>(8-Number(a[1]))*8+'abcdefgh'.indexOf(a[0]);
  function chessStep(s,a){
    if(s.done)return;
    if(a==='bot'){
      if(s.turn!=='bot')return;
      const bMoves=chessLegal(s,false);
      if(!bMoves.length){s.done=true;return;}
      let bestScore=-1e9,bestMoves=[];
      for(const bm of bMoves){
        const bCap=s.board[bm.to]||(bm.epCap!==undefined?s.board[bm.epCap]:'');
        let sc=(bCap?(pieceVal[bCap.toLowerCase()]||0)*10:0);
        const tr=Math.floor(bm.to/8),tc=bm.to%8;
        sc+=(3.5-Math.abs(3.5-tc))+(3.5-Math.abs(3.5-tr));
        const bNxt=chessApply(s.board,s.castle,s.ep,bm);
        const wk=bNxt.b.indexOf('K');
        if(wk>=0&&chessAttacked(bNxt.b,wk,false))sc+=15;
        if(sc>bestScore){bestScore=sc;bestMoves=[bm];}
        else if(sc===bestScore)bestMoves.push(bm);
      }
      const pick=bestMoves[random(s,bestMoves.length)];
      const wNxt=chessApply(s.board,s.castle,s.ep,pick);
      s.board=wNxt.b;s.castle=wNxt.castle;s.ep=wNxt.ep;s.lastMove=[pick.from,pick.to];
      const wMoves=chessLegal(s,true);
      const wk=s.board.indexOf('K'),wChk=chessAttacked(s.board,wk,false);
      if(!wMoves.length){
        s.done=true;
        if(wChk){s.outcome='loss';s.status='Checkmate — CPU wins';}
        else{s.score+=150;s.outcome='draw';s.status='Stalemate — Draw';}
        return;
      }
      s.turn='w';
      s.status=wChk?'Check! Your turn (White)':'Your turn (White)';
      return;
    }
    if(s.turn!=='w'||!/^[a-h][1-8][a-h][1-8]$/.test(a))return;
    const from=algToSq(a.slice(0,2)),to=algToSq(a.slice(2,4));
    const moves=chessLegal(s,true);
    const m=moves.find(x=>x.from===from&&x.to===to);
    if(!m)return;
    const cap=s.board[m.to]||(m.epCap!==undefined?s.board[m.epCap]:'');
    if(cap)s.score+=pieceVal[cap.toLowerCase()]||0;
    const nxt=chessApply(s.board,s.castle,s.ep,m);
    s.board=nxt.b;s.castle=nxt.castle;s.ep=nxt.ep;s.lastMove=[m.from,m.to];
    const bMoves=chessLegal(s,false);
    const bk=s.board.indexOf('k'),inChk=chessAttacked(s.board,bk,true);
    if(!bMoves.length){
      s.done=true;
      if(inChk){s.score+=500;s.outcome='win';s.status='Checkmate — You win!';}
      else{s.score+=150;s.outcome='draw';s.status='Stalemate — Draw';}
      return;
    }
    s.turn='bot';
    s.status=inChk?'Check! CPU thinking…':'CPU thinking…';
  }
  function carStep(s,a){
    if(a==='left')s.x=Math.max(48,s.x-14);
    if(a==='right')s.x=Math.min(176,s.x+14);
    if(a==='up')s.y=Math.max(40,s.y-12);
    if(a==='down')s.y=Math.min(212,s.y+12);
    if(a!=='tick')return;
    const spd=Math.min(8.5,3.8+s.ticks*0.008+(s.level-1)*0.55);
    for(const e of s.enemies){
      e.y+=spd;
      if(Math.abs(e.x-s.x)<18&&Math.abs(e.y-s.y)<30){s.done=true;return;}
    }
    s.enemies=s.enemies.filter(e=>e.y<275);
    if(s.ticks>=s.nextEnemy){
      const lanes=[56,92,130,166];
      s.enemies.push({x:lanes[random(s,4)],y:-36,kind:random(s,4)});
      s.nextEnemy=s.ticks+Math.max(12,24-s.level*2)+random(s,10);
    }
    s.score+=2;
    s.level=1+Math.floor(s.score/1200);
  }
  function step(s,a){
    if(s.done||typeof a!=='string')return;
    const t=a==='tick',index=/^[0-9]{1,2}$/.test(a)?Number(a):-1;
    if(t)s.ticks++;
    switch(s.id) {
      case 'drift':
        if(a==='left'||a==='right')s.lane=Math.max(0,Math.min(2,s.lane+(a==='left'?-1:1)));
        if(t){s.cars.forEach(c=>c.y++);s.cars=s.cars.filter(c=>c.y<=8);if(s.ticks%Math.max(2,4-Math.floor(s.level/2))===1)s.cars.push({lane:random(s,3),y:0});if(s.cars.some(c=>c.lane===s.lane&&c.y===7))s.done=true;else{s.score+=5;s.level=1+Math.floor(s.score/700);}}
        break;
      case 'snake': {
        const dirs={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
        if(Object.hasOwn(dirs,a)){const [x,y]=dirs[a];if(x!==-s.dx||y!==-s.dy)s.next=[x,y];}
        if(t){[s.dx,s.dy]=s.next;const x=s.body[0]%12+s.dx,y=Math.floor(s.body[0]/12)+s.dy,n=y*12+x,grow=n===s.food;
          if(x<0||x>=12||y<0||y>=12||(grow?s.body:s.body.slice(0,-1)).includes(n)){s.done=true;break;}
          s.body.unshift(n);if(grow){s.score+=100;s.level=1+Math.floor(s.score/1000);apple(s);}else s.body.pop();
        }break;}
      case 'stack': {
        const x=s.x+(a==='left'?-1:a==='right'?1:0);
        if(fit(s,x,s.y,s.shape))s.x=x;
        if(a==='up'){const rot=s.shape[0].map((_,i)=>s.shape.map(r=>r[i]).reverse());if(fit(s,s.x,s.y,rot))s.shape=rot;}
        if(t||a==='down')drop(s);
        if(a==='space'){while(fit(s,s.x,s.y+1,s.shape))s.y++;drop(s);}
        s.level=1+Math.floor(s.score/1000);break;}
      case 'breaker':
        if(a==='left'||a==='right')s.paddle=Math.max(0,Math.min(9,s.paddle+(a==='left'?-1:1)));
        if(t){if(s.bx+s.vx<0||s.bx+s.vx>=12)s.vx*=-1;if(s.by+s.vy<0)s.vy=1;let x=s.bx+s.vx,y=s.by+s.vy;
          if(y>=1&&y<=3&&s.bricks[(y-1)*12+x]){s.bricks[(y-1)*12+x]=false;s.vy*=-1;s.score+=25;s.level=1+Math.floor(s.score/450);if(!s.bricks.some(Boolean))s.done=true;}
          else if(y===14&&s.vy>0&&x>=s.paddle&&x<s.paddle+3){s.vy=-1;if(x===s.paddle)s.vx=-1;if(x===s.paddle+2)s.vx=1;y=13;}
          else if(y>=15){s.lives--;s.done=s.lives===0;x=s.paddle+1;y=10;s.vy=-1;s.vx=random(s,2)?1:-1;}
          s.bx=x;s.by=y;
        }break;
      case 'pairs':
        if(index>=0&&index<16&&!s.matched.includes(index)){if(s.open.length===2)s.open=[];if(s.open.includes(index))break;s.open.push(index);
          if(s.open.length===2){s.moves++;if(s.tiles[s.open[0]]===s.tiles[index]){s.matched.push(...s.open);s.open=[];s.score+=100;s.level=1+Math.floor(s.matched.length/8);if(s.matched.length===16){s.done=true;s.score+=Math.max(0,200-(s.moves-8)*10);}}}}break;
      case 'words':
        if(a==='skip'||/^[a-z]{5}$/.test(a)){if(a===s.words[s.round]){s.score+=s.attempts*50;s.feedback='Correct!';}else if(a!=='skip'&&--s.attempts>0){s.feedback='Try again.';break;}else s.feedback='The word was '+s.words[s.round]+'.';
          s.round++;s.attempts=Math.max(1,3-Math.floor(s.round/2));if(s.round===s.words.length)s.done=true;else{s.level=1+Math.floor(s.round/2);word(s);}
        }break;
      case 'lights':
        if(index>=0&&index<4){if(index!==s.sequence[s.position])s.done=true;else if(++s.position===s.sequence.length){s.score+=s.sequence.length*25;s.position=0;if(s.sequence.length===12)s.done=true;else{s.sequence.push(random(s,4));s.level=1+Math.floor((s.sequence.length-1)/3);}}}break;
      case 'cross': if(a==='bot')crossBot(s);else if(index>=0&&index<9)cross(s,index);break;
      case 'runner': run(s,a);break;
      case 'hoop': hoops(s,a);break;
      case 'pong': rally(s,a);break;
      case 'metro': metroRun(s,a);break;
      case 'moto': motoStep(s,a);break;
      case 'slice': sliceStep(s,a);break;
      case 'wave': waveStep(s,a);break;
      case 'climb': climbStep(s,a);break;
      case 'penalty': penaltyStep(s,a);break;
      case 'crowd': crowdStep(s,a);break;
      case 'chess': chessStep(s,a);s.level=1+Math.floor(s.score/150);break;
      case 'car': carStep(s,a);break;
      case 'merge': slide(s,a);s.level=Math.max(1,Math.floor(Math.log2(Math.max(2,Math.max(...s.board))))-1);break;
      case 'mines':
        if(index>=0){sweep(s,index);s.level=1+Math.floor(s.score/200);}
        else if(/^f[0-9]{1,2}$/.test(a)){
          const cell=Number(a.slice(1));
          if(cell<49&&!s.revealed[cell])s.flagged[cell]=!s.flagged[cell];
        }break;
    }
  }
  function verify(id,seed,actions,elapsed) {
    if(!Array.isArray(actions)||actions.length>24000||!Number.isFinite(elapsed)||elapsed<0||actions.length>150+elapsed/12)throw Error('Invalid replay');
    const s=create(id,seed);
    for(const a of actions){if(typeof a!=='string'||a.length>8||s.done)throw Error('Invalid move');step(s,a);}
    if(specs[id][3]&&s.ticks*specs[id][3]>elapsed+1500)throw Error('Invalid round timing');
    return s.score;
  }
  globalThis.ArcadeRules={specs,create,step,verify,neighbors,chessLegal,sqToAlg};
})();
