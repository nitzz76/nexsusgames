const ArcadeLibrary=(()=>{
  const pageSize=24;
  let entries=[],byId=new Map(),loading,loaded=false,failed=false;
  let collection='all',genre='',search='',page=1,lastLibrary='arcade';
  function reset(){collection='all';genre='';search='';page=1;}
  function sourceLabel(game){return game.partner?'FreeToGame':'Pocket Arcade';}
  function originals(){
    return catalog.map(id=>({id,title:games[id][0],genre:games[id][1],cover:art(id),href:gameHref(id),partner:false}));
  }
  const attribution='<a href="https://www.freetogame.com/" target="_blank" rel="noopener">FreeToGame</a>';
  function readPartner([key,title,genre,play]){
    return {id:'ftg-'+key,title,genre,partner:true,href:'#directory/'+key,play};
  }
  function directoryArt(g){
    const hue=(Number(g.id.slice(4))*47)%360;
    return '<span class="cover directory-art" style="--hue:'+hue+'" aria-hidden="true"><span>'+icon('pad')+'</span></span>';
  }
  function load(){
    if(loading)return loading;
    loading=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src='directory-data.js';
      script.onload=()=>{
        const extra=globalThis.WebDirectory.games.map(readPartner);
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
    load().then(()=>{if(route()==='directory')player();else if(['arcade','favorites'].includes(route())&&$('cards')){options();cards();}});
  }
  function options(){
    const select=$('genre-filter');
    const values=[...new Set(entries.filter(g=>collection==='all'||(collection==='partner')===g.partner).map(g=>g.genre))].sort();
    if(!values.includes(genre))genre='';
    select.innerHTML='<option value="">All genres</option>'+values.map(n=>'<option>'+esc(n)+'</option>').join('');
    select.value=genre;
  }
  function card(g,favorites){
    const saved=favorites.has(g.id),title=esc(g.title),tint=genres[g.genre]||'#88bfdd';
    return '<article class="card" style="--tint:'+tint+'"><a class="card-link" href="'+esc(g.href)+'" aria-label="Play '+title+'">'+(g.partner?directoryArt(g):'<span class="cover"><img src="'+esc(g.cover)+'" alt="" loading="lazy" decoding="async"></span>')+'<span class="card-foot"><span><strong class="card-title">'+title+'</strong><span class="genre">'+esc(g.genre)+' · '+sourceLabel(g)+'</span></span><span class="card-play">'+icon('play')+'</span></span></a><button class="favorite '+(saved?'saved':'')+'" data-fav="'+esc(g.id)+'" aria-label="'+(saved?'Remove '+title+' from':'Add '+title+' to')+' favorites" aria-pressed="'+saved+'">'+icon('heart')+'</button></article>';
  }
  function cards(){
    const favs=new Set(Store.items('favorites',[])),isFav=route()==='favorites';
    const term=search.trim().toLowerCase();
    const matches=entries.filter(g=>(!isFav||favs.has(g.id))&&(collection==='all'||(collection==='partner')===g.partner)&&(!genre||g.genre===genre)&&(!term||g.title.toLowerCase().includes(term)));
    const pages=Math.max(1,Math.ceil(matches.length/pageSize));
    page=Math.max(1,Math.min(page,pages));
    const start=(page-1)*pageSize;
    $('cards').innerHTML=matches.slice(start,start+pageSize).map(g=>card(g,favs)).join('');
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
  function show(){
    if(!entries.length)entries=originals();
    lastLibrary=route();const fav=lastLibrary==='favorites',heading=fav?'h1':'h2';
    $('main').innerHTML=(fav?'':'<section id="featured" aria-label="Featured games">'+hero()+'</section>')+
      '<section class="library"><div class="title-row"><'+heading+' tabindex="-1" id="library-title">'+(fav?'Favorites':'Game library')+'</'+heading+'><span class="count" id="total"></span></div>'+
      '<div class="toolbar catalog-toolbar"><div class="chips" aria-label="Game collection">'+[['all','All games'],['original','Pocket Arcade'],['partner','Web directory']].map(([key,title])=>'<button class="chip '+(key===collection?'active':'')+'" data-collection="'+key+'" aria-pressed="'+(key===collection)+'">'+(key==='all'?icon('grid'):'')+title+'</button>').join('')+'</div>'+
      '<select id="genre-filter" aria-label="Filter by genre"></select><label class="search">'+icon('search')+'<input id="search" type="search" aria-label="Search games" placeholder="Search games…" value="'+esc(search)+'"></label></div>'+
      '<p id="catalog-state" class="empty" hidden>Directory listings could not load. <button id="retry-catalog" class="text-btn">Try again</button></p><div class="cards" id="cards"></div><p class="empty" id="no-games" hidden></p>'+
      '<div id="pagination" class="catalog-pages" hidden><span id="range"></span><form id="page-form"><button class="secondary" type="button" id="previous-page">Previous</button><label>Page <input id="page-no" type="number" min="1" required aria-label="Page number"></label><span id="page-count"></span><button class="secondary" type="button" id="next-page">Next</button></form></div><p class="catalog-credit">Browser game listings from '+attribution+'. Directory games open on external sites.</p></section>';
    options();cards();refreshWhenLoaded();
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
    if(route()==='directory'){updateHeart(id);return;}
    cards();document.querySelector('[data-fav="'+id+'"]')?.focus({preventScroll:true});
  }
  function updateHeart(id){
    const saved=Store.items('favorites',[]).includes(id),b=$('player-heart');
    b.innerHTML=icon('heart')+(saved?'Saved':'Save game');b.setAttribute('aria-pressed',String(saved));
  }
  function player(){
    const key=location.hash.slice('#directory/'.length),id='ftg-'+key;
    if(!loaded){
      $('main').innerHTML='<p class="empty">'+(failed?'The game catalog could not load. <button class="text-btn" id="retry-player">Try again</button>':'Loading game…')+'</p>';
      if(failed)$('retry-player').onclick=()=>{failed=false;player();};else refreshWhenLoaded();return;
    }
    const g=byId.get(id);
    if(!g){$('main').innerHTML='<section class="subpage"><h1>Game unavailable</h1><a class="secondary" href="#arcade">Back to arcade</a></section>';return;}
    if($('directory-launch')?.dataset.id===id){updateHeart(id);GameUI.rating(id);return;}
    const back=lastLibrary==='favorites'?'favorites':'arcade';
    $('main').innerHTML='<section class="partner-player"><a class="back-link" href="#'+back+'">Back to '+(back==='arcade'?'arcade':'favorites')+'</a><div class="partner-heading"><div><p class="genre">'+esc(g.genre)+' · FreeToGame</p><h1>'+esc(g.title)+'</h1></div><button class="secondary" id="player-heart" data-fav="'+esc(id)+'"></button></div>'+
      '<div class="directory-launch-box">'+directoryArt(g)+'<div class="directory-launch-copy"><a class="primary" id="directory-launch" data-id="'+esc(id)+'" href="'+esc(g.play)+'" target="_blank" rel="noopener noreferrer">'+icon('play')+'Play on external site</a><p>Opens in a new tab via '+attribution+'.</p></div></div>'+
      '<div class="partner-actions"><div class="partner-rating"><span>Rate this game</span><div class="rating" id="rating"></div></div></div></section>';
    updateHeart(id);GameUI.rating(id);
    window.scrollTo(0,0);
  }
  return {show,player,favorite,reset};
})();
