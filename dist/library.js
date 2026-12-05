const ArcadeLibrary=(()=>{
  const pageSize=24;
  const puzzleGenres={
    filling:'Number',keen:'Number',signpost:'Number',singles:'Number',solo:'Number',towers:'Number',unequal:'Number',
    cube:'Tile',dominosa:'Tile',fifteen:'Tile',flip:'Tile',flood:'Tile',inertia:'Tile',net:'Tile',netslide:'Tile',rect:'Tile',samegame:'Tile',sixteen:'Tile',twiddle:'Tile',unruly:'Tile',
    guess:'Board',map:'Board',pegs:'Board',untangle:'Board'
  };
  let entries=[],byId=new Map(),loading,loaded=false,failed=false;
  let collection='all',genre='',search='',page=1,lastLibrary='arcade';
  function reset(){collection='all';genre='';search='';page=1;}
  function sourceLabel(game){return game.puzzle?'HTML5 Puzzle':'Original';}
  function originals(){
    return catalog.map(id=>({id,title:games[id][0],genre:games[id][1],cover:art(id),href:gameHref(id),puzzle:false}));
  }
  function readPuzzle([slug,title]){
    return {id:'pzl-'+slug,slug,title,genre:puzzleGenres[slug]||'Logic',cover:'puzzles/'+slug+'.png',href:'#puzzle/'+slug,puzzle:true};
  }
  function load(){
    if(loading)return loading;
    loading=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src='puzzle-catalog.js';
      script.onload=()=>{
        const extra=(globalThis.PocketPuzzles||[]).map(readPuzzle);
        entries=[...originals(),...extra];
        byId=new Map(entries.map(g=>[g.id,g]));
        loaded=true;failed=false;resolve();
      };
      script.onerror=()=>{failed=true;loading=null;script.remove();resolve();};
      document.head.append(script);
    });
    return loading;
  }
  function refreshWhenLoaded(){
    if(loaded||failed)return;
    load().then(()=>{
      const allBtn=document.querySelector('[data-collection="all"]');
      if(allBtn)allBtn.innerHTML=icon('grid')+'All ('+entries.length+')';
      const searchEl=$('search');
      if(searchEl)searchEl.placeholder='Search '+entries.length+' games…';
      if(route()==='puzzle')player();
      else if(['arcade','favorites'].includes(route())&&$('cards')){options();cards();}
    });
  }
  function options(){
    const select=$('genre-filter');
    const values=[...new Set(entries.filter(g=>collection==='all'||(collection==='puzzle')===g.puzzle).map(g=>g.genre))].sort();
    if(!values.includes(genre))genre='';
    select.innerHTML='<option value="">All genres</option>'+values.map(n=>'<option>'+esc(n)+'</option>').join('');
    select.value=genre;
  }
  function bestScoresMap(){
    const map=new Map();
    for(const r of Store.items('scores',[])){
      if(r.score>(map.get(r.game)||0))map.set(r.game,r.score);
    }
    return map;
  }
  const bigTiles=new Set(['moto','cross','metro','wave','slice','drift']);
  const origColors={
    moto:'#fb923c',metro:'#38bdf8',cross:'#e879f9',wave:'#a855f7',slice:'#22c55e',chess:'#f59e0b',car:'#ef4444',
    climb:'#ef4444',penalty:'#10b981',crowd:'#0ea5e9',drift:'#e879f9',snake:'#34d399',
    stack:'#fbbf24',breaker:'#fb7185',runner:'#c084fc',hoop:'#fb923c',pong:'#2dd4bf',
    merge:'#a78bfa',mines:'#60a5fa',pairs:'#818cf8',words:'#22d3ee',lights:'#facc15'
  };
  const puzzleSlugs=(globalThis.PocketPuzzles||[]).map(([s])=>s);
  function gameTint(g){
    const idx=g.puzzle?catalog.length+(globalThis.PocketPuzzles?.findIndex(([s])=>s===g.slug)??0):catalog.indexOf(g.id);
    const i=idx>=0?idx:0;
    const h=Math.round((i*137.508)%360);
    const s=78+(i%3)*7;
    const l=58+(i%2)*8;
    return 'hsl('+h+' '+s+'% '+l+'%)';
  }
  function card(g,favorites,bestMap){
    const saved=favorites.has(g.id),title=esc(g.title),tint=gameTint(g);
    const best=bestMap?.get(g.id);
    return '<article class="card'+(g.puzzle?' card-puzzle':'')+'" style="--tint:'+tint+'"><a class="card-link" href="'+esc(g.href)+'" aria-label="Play '+title+'"><span class="cover"><img src="'+esc(g.cover)+'" alt="" loading="lazy" decoding="async"></span><span class="card-foot"><span><strong class="card-title">'+title+'</strong><span class="genre">'+esc(g.genre)+(best?' · Best '+best.toLocaleString():'')+'</span></span><span class="card-play">'+icon('play')+'</span></span></a><button class="favorite '+(saved?'saved':'')+'" data-fav="'+esc(g.id)+'" aria-label="'+(saved?'Remove '+title+' from':'Add '+title+' to')+' favorites" aria-pressed="'+saved+'">'+icon('heart')+'</button></article>';
  }
  function cards(){
    const favs=new Set(Store.items('favorites',[])),bestMap=bestScoresMap(),isFav=route()==='favorites';
    const term=search.trim().toLowerCase();
    const matches=entries.filter(g=>(!isFav||favs.has(g.id))&&(collection==='all'||(collection==='puzzle')===g.puzzle)&&(!genre||g.genre===genre)&&(!term||g.title.toLowerCase().includes(term)));
    const pages=Math.max(1,Math.ceil(matches.length/pageSize));
    page=Math.max(1,Math.min(page,pages));
    const start=(page-1)*pageSize;
    $('cards').innerHTML=matches.slice(start,start+pageSize).map(g=>card(g,favs,bestMap)).join('');
    $('total').textContent=matches.length.toLocaleString()+(matches.length===1?' game':' games');
    $('no-games').hidden=matches.length>0;
    $('no-games').textContent=!loaded&&!failed?'Loading games…':isFav&&!favs.size?'Tap the heart on a game to save it here.':'No games match these filters.';
    $('catalog-state').hidden=!failed;
    $('pagination').hidden=pages===1;
    $('page-no').value=page;$('page-no').max=pages;$('page-count').textContent='of '+pages.toLocaleString();
    $('previous-page').disabled=page===1;$('next-page').disabled=page===pages;
    $('range').textContent=matches.length?(start+1).toLocaleString()+'–'+Math.min(start+pageSize,matches.length).toLocaleString()+' of '+matches.length.toLocaleString():'';
  }
  function turn(value){
    if(!Number.isSafeInteger(value)||value<1){$('page-no').value=page;return;}
    page=value;cards();$('library-title').focus({preventScroll:true});$('library-title').scrollIntoView({block:'start'});
  }
  function randomGame(){
    const pool=entries.length?entries:originals();
    const pick=pool[Math.floor(Math.random()*pool.length)];
    if(pick)location.href=pick.href;
  }
  function show(){
    if(!entries.length)entries=originals();
    lastLibrary=route();const fav=lastLibrary==='favorites',heading=fav?'h1':'h2';
    $('main').innerHTML='<section class="library poki-library"><div class="toolbar catalog-toolbar"><div class="chips" aria-label="Game collection">'+[['all','All ('+entries.length+')'],['original','Originals'],['puzzle','Puzzles']].map(([key,title])=>'<button class="chip '+(key===collection?'active':'')+'" data-collection="'+key+'" aria-pressed="'+(key===collection)+'">'+(key==='all'?icon('grid'):'')+title+'</button>').join('')+'</div>'+
      '<select id="genre-filter" aria-label="Filter by genre"></select><label class="search">'+icon('search')+'<input id="search" type="search" aria-label="Search games" placeholder="Search '+entries.length+' games…" value="'+esc(search)+'"></label><button type="button" class="secondary surprise-btn" id="surprise-me">'+icon('bolt')+'Surprise me</button></div>'+
      '<div class="title-row poki-title-row"><'+heading+' tabindex="-1" id="library-title">'+(fav?'Favorites':'Popular Games')+'</'+heading+'><span class="count" id="total"></span></div>'+
      '<p id="catalog-state" class="empty" hidden>Puzzle catalog could not load. <button id="retry-catalog" class="text-btn">Try again</button></p><div class="cards poki-grid" id="cards"></div><p class="empty" id="no-games" hidden></p>'+
      '<div id="pagination" class="catalog-pages" hidden><span id="range"></span><form id="page-form"><button class="secondary" type="button" id="previous-page">Previous</button><label>Page <input id="page-no" type="number" min="1" required aria-label="Page number"></label><span id="page-count"></span><button class="secondary" type="button" id="next-page">Next</button></form></div></section>';
    options();cards();refreshWhenLoaded();
    $('surprise-me').onclick=randomGame;
    $('retry-catalog').onclick=()=>{failed=false;refreshWhenLoaded();};
    $('search').oninput=e=>{search=e.target.value;page=1;cards();};
    $('genre-filter').onchange=e=>{genre=e.target.value;page=1;cards();};
    document.querySelectorAll('[data-collection]').forEach(b=>b.onclick=()=>{
      collection=b.dataset.collection;genre='';page=1;
      document.querySelectorAll('[data-collection]').forEach(c=>{const on=c===b;c.classList.toggle('active',on);c.setAttribute('aria-pressed',String(on));});
      options();cards();
    });
    $('page-form').onsubmit=e=>{e.preventDefault();turn(Number($('page-no').value));};
    $('previous-page').onclick=()=>turn(page-1);$('next-page').onclick=()=>turn(page+1);
  }
  function favorite(id){
    const list=Store.items('favorites',[]),saved=list.includes(id);
    Store.setItems('favorites',saved?list.filter(k=>k!==id):[...list,id]);
    if(route()==='puzzle'){updateHeart(id);return;}
    cards();document.querySelector('[data-fav="'+id+'"]')?.focus({preventScroll:true});
  }
  function updateHeart(id){
    const saved=Store.items('favorites',[]).includes(id),b=$('player-heart');
    if(!b)return;
    b.innerHTML=icon('heart')+(saved?'Saved':'Save game');b.setAttribute('aria-pressed',String(saved));
  }
  function player(){
    const slug=location.hash.slice('#puzzle/'.length),id='pzl-'+slug;
    if(!loaded){
      $('main').innerHTML='<p class="empty">'+(failed?'The game catalog could not load. <button class="text-btn" id="retry-player">Try again</button>':'Loading HTML5 puzzle…')+'</p>';
      if(failed)$('retry-player').onclick=()=>{failed=false;player();};else refreshWhenLoaded();return;
    }
    const g=byId.get(id);
    if(!g){$('main').innerHTML='<section class="subpage"><h1>Game unavailable</h1><a class="secondary" href="#arcade">Back to arcade</a></section>';return;}
    const tint=gameTint(g);
    document.documentElement.style.setProperty('--game-accent',tint);
    document.documentElement.style.setProperty('--game-accent2','#2563eb');
    if($('puzzle-frame')?.dataset.id===id){updateHeart(id);GameUI.rating(id);return;}
    const back=lastLibrary==='favorites'?'favorites':'arcade';
    const favs=new Set(Store.items('favorites',[])),bestMap=bestScoresMap();
    const others=entries.filter(x=>x.id!==id).sort(()=>Math.random()-0.5).slice(0,4);
    $('main').innerHTML='<section class="partner-player puzzle-player"><a class="back-link" href="#'+back+'">← Back to '+(back==='arcade'?'arcade':'favorites')+'</a>'+
      '<div class="partner-heading"><div><p class="genre">'+esc(g.genre)+' · Open-Source HTML5</p><h1>'+esc(g.title)+'</h1></div>'+
      '<div class="button-row"><button class="secondary" id="puzzle-fullscreen" type="button">Fullscreen</button><a class="secondary" href="puzzles/'+esc(g.slug)+'.html" target="_blank" rel="noopener">New tab</a><button class="secondary" id="player-heart" data-fav="'+esc(id)+'"></button></div></div>'+
      '<div class="puzzle-frame-wrap" id="puzzle-frame-wrap"><iframe class="puzzle-frame" id="puzzle-frame" data-id="'+esc(id)+'" src="puzzles/'+esc(g.slug)+'.html" title="'+esc(g.title)+'" allowfullscreen></iframe></div>'+
      '<div class="partner-actions"><div class="partner-rating"><span>Rate this game</span><div class="rating" id="rating"></div></div><span class="muted">MIT-licensed HTML5/WASM · Runs 100% locally</span></div>'+
      '<section class="more-games"><h2>More Games to Play</h2><div class="cards poki-grid">'+others.map(x=>card(x,favs,bestMap)).join('')+'</div></section></section>';
    updateHeart(id);GameUI.rating(id);
    $('puzzle-fullscreen').onclick=()=>{
      const wrap=$('puzzle-frame-wrap');
      if(wrap.requestFullscreen)wrap.requestFullscreen().catch(()=>{});
    };
    window.scrollTo(0,0);
  }
  return {show,player,favorite,reset};
})();
