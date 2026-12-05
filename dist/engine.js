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
    mines: ['Moonfield Sweep', 'Strategy', 'Use the numbers to find safe ground on the moon.', 0]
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
    const s={id,seed:seed>>>0,score:0,done:false,ticks:0};
    if(id==='drift')Object.assign(s,{lane:1,cars:[]});
    if(id==='snake'){Object.assign(s,{body:[77,76,75],dx:1,dy:0,next:[1,0]});apple(s);}
    if(id==='stack'){s.board=Array(160).fill(0);spawn(s);}
    if(id==='pairs')Object.assign(s,{tiles:shuffle(s,[0,1,2,3,4,5,6,7,0,1,2,3,4,5,6,7]),open:[],matched:[],moves:0});
    if(id==='breaker')Object.assign(s,{paddle:5,bx:6,by:11,vx:1,vy:-1,bricks:Array(36).fill(true),lives:3});
    if(id==='words'){Object.assign(s,{words:shuffle(s,vocabulary).slice(0,5),round:0,attempts:3,feedback:''});word(s);}
    if(id==='lights')Object.assign(s,{sequence:[random(s,4)],position:0});
    if(id==='cross')s.board=Array(9).fill('');
    if(id==='runner')Object.assign(s,{height:0,speed:0,obstacles:[{x:224,width:14,height:23}],nextSpawn:42});
    if(id==='hoop')Object.assign(s,{attempts:0,made:0,phase:0,shot:null,last:'Line up your shot'});
    if(id==='pong')Object.assign(s,{player:88,opponent:88,points:0,against:0,serve:0,ball:null});
    if(id==='merge'){s.board=Array(16).fill(0);addGem(s);addGem(s);}
    if(id==='mines')Object.assign(s,{mines:null,revealed:Array(49).fill(false),flagged:Array(49).fill(false)});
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
    const pace=Math.min(8,4+s.ticks/230);
    for(const o of s.obstacles){
      o.x-=pace;
      if(o.x<59&&o.x+o.width>42&&s.height<o.height){s.done=true;return;}
    }
    s.obstacles=s.obstacles.filter(o=>o.x+o.width>0);
    if(s.ticks>=s.nextSpawn){
      s.obstacles.push({x:240,width:12+random(s,7),height:15+random(s,13)});
      s.nextSpawn=s.ticks+Math.max(30,48-Math.floor(s.ticks/120))+random(s,14);
    }
    s.score++;
  }
  function hoops(s,action){
    if((action==='space'||action==='up')&&!s.shot){
      const accuracy=1-Math.abs(24-s.phase)/24;
      s.shot={frame:0,good:accuracy>=0.75,accuracy};
      s.last='Ball in the air';
    }
    if(action!=='tick')return;
    if(!s.shot){s.phase=(s.phase+1)%48;return;}
    if(++s.shot.frame<22)return;
    s.attempts++;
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
    s.opponent=Math.max(22,Math.min(190,s.opponent+Math.max(-2,Math.min(2,target-s.opponent))));
    b.x+=b.vx;b.y+=b.vy;
    if(b.y<25||b.y>229){b.y=Math.max(25,Math.min(229,b.y));b.vy*=-1;}
    const side=b.vx<0?19:221,top=b.vx<0?s.player:s.opponent;
    if((b.vx<0?b.x<=side&&b.x-b.vx>side:b.x>=side&&b.x-b.vx<side)&&b.y>=top-3&&b.y<=top+43){
      b.vx=Math.sign(-b.vx)*Math.min(10,Math.abs(b.vx)+0.6);
      b.vy=(b.y-top-20)/5;
    }
    if(b.x<0||b.x>240){
      if(b.x>240){s.points++;s.score+=100;}else s.against++;
      s.ball=null;s.done=s.points===5||s.against===5;
    }
  }
  function cross(s,index){
    if(s.board[index])return;
    const win=v=>lines.some(l=>l.every(i=>s.board[i]===v));
    s.board[index]='X';
    if(win('X')){s.score=300;s.done=true;return;}
    const free=shuffle(s,[0,1,2,3,4,5,6,7,8].filter(i=>!s.board[i]));
    if(!free.length){s.score=100;s.done=true;return;}
    const winning=v=>free.find(i=>{s.board[i]=v;const ok=win(v);s.board[i]='';return ok;});
    const choice=winning('O')??winning('X')??(free.includes(4)?4:free[0]);
    s.board[choice]='O'; if(win('O'))s.done=true;
  }
  function step(s,a){
    if(s.done||typeof a!=='string')return;
    const t=a==='tick',index=/^[0-9]{1,2}$/.test(a)?Number(a):-1;
    if(t)s.ticks++;
    switch(s.id) {
      case 'drift':
        if(a==='left'||a==='right')s.lane=Math.max(0,Math.min(2,s.lane+(a==='left'?-1:1)));
        if(t){s.cars.forEach(c=>c.y++);s.cars=s.cars.filter(c=>c.y<=8);if(s.ticks%3===1)s.cars.push({lane:random(s,3),y:0});if(s.cars.some(c=>c.lane===s.lane&&c.y===7))s.done=true;else s.score+=5;}
        break;
      case 'snake': {
        const dirs={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
        if(Object.hasOwn(dirs,a)){const [x,y]=dirs[a];if(x!==-s.dx||y!==-s.dy)s.next=[x,y];}
        if(t){[s.dx,s.dy]=s.next;const x=s.body[0]%12+s.dx,y=Math.floor(s.body[0]/12)+s.dy,n=y*12+x,grow=n===s.food;
          if(x<0||x>=12||y<0||y>=12||(grow?s.body:s.body.slice(0,-1)).includes(n)){s.done=true;break;}
          s.body.unshift(n);if(grow){s.score+=100;apple(s);}else s.body.pop();
        }break;}
      case 'stack': {
        const x=s.x+(a==='left'?-1:a==='right'?1:0);
        if(fit(s,x,s.y,s.shape))s.x=x;
        if(a==='up'){const rot=s.shape[0].map((_,i)=>s.shape.map(r=>r[i]).reverse());if(fit(s,s.x,s.y,rot))s.shape=rot;}
        if(t||a==='down')drop(s);
        if(a==='space'){while(fit(s,s.x,s.y+1,s.shape))s.y++;drop(s);}break;}
      case 'breaker':
        if(a==='left'||a==='right')s.paddle=Math.max(0,Math.min(9,s.paddle+(a==='left'?-1:1)));
        if(t){if(s.bx+s.vx<0||s.bx+s.vx>=12)s.vx*=-1;if(s.by+s.vy<0)s.vy=1;let x=s.bx+s.vx,y=s.by+s.vy;
          if(y>=1&&y<=3&&s.bricks[(y-1)*12+x]){s.bricks[(y-1)*12+x]=false;s.vy*=-1;s.score+=25;if(!s.bricks.some(Boolean))s.done=true;}
          else if(y===14&&s.vy>0&&x>=s.paddle&&x<s.paddle+3){s.vy=-1;if(x===s.paddle)s.vx=-1;if(x===s.paddle+2)s.vx=1;y=13;}
          else if(y>=15){s.lives--;s.done=s.lives===0;x=s.paddle+1;y=10;s.vy=-1;s.vx=random(s,2)?1:-1;}
          s.bx=x;s.by=y;
        }break;
      case 'pairs':
        if(index>=0&&index<16&&!s.matched.includes(index)){if(s.open.length===2)s.open=[];if(s.open.includes(index))break;s.open.push(index);
          if(s.open.length===2){s.moves++;if(s.tiles[s.open[0]]===s.tiles[index]){s.matched.push(...s.open);s.open=[];s.score+=100;if(s.matched.length===16){s.done=true;s.score+=Math.max(0,200-(s.moves-8)*10);}}}}break;
      case 'words':
        if(a==='skip'||/^[a-z]{5}$/.test(a)){if(a===s.words[s.round]){s.score+=s.attempts*50;s.feedback='Correct!';}else if(a!=='skip'&&--s.attempts>0){s.feedback='Try again.';break;}else s.feedback='The word was '+s.words[s.round]+'.';
          s.round++;s.attempts=3;if(s.round===s.words.length)s.done=true;else word(s);
        }break;
      case 'lights':
        if(index>=0&&index<4){if(index!==s.sequence[s.position])s.done=true;else if(++s.position===s.sequence.length){s.score+=s.sequence.length*25;s.position=0;if(s.sequence.length===12)s.done=true;else s.sequence.push(random(s,4));}}break;
      case 'cross': if(index>=0&&index<9)cross(s,index);break;
      case 'runner': run(s,a);break;
      case 'hoop': hoops(s,a);break;
      case 'pong': rally(s,a);break;
      case 'merge': slide(s,a);break;
      case 'mines':
        if(index>=0)sweep(s,index);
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
  globalThis.ArcadeRules={specs,create,step,verify,neighbors};
})();
