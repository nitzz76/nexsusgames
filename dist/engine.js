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
    cross: ['Tic Tac Toe', 'Strategy', 'Play as X. Get three in a row to win.', 0]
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
    return s;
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
    }
  }
  function verify(id,seed,actions,elapsed) {
    if(!Array.isArray(actions)||actions.length>24000||!Number.isFinite(elapsed)||elapsed<0||actions.length>150+elapsed/12)throw Error('Invalid replay');
    const s=create(id,seed);
    for(const a of actions){if(typeof a!=='string'||a.length>8||s.done)throw Error('Invalid move');step(s,a);}
    if(specs[id][3]&&s.ticks*specs[id][3]>elapsed+1500)throw Error('Invalid round timing');
    return s.score;
  }
  globalThis.ArcadeRules={specs,create,step,verify};
})();
