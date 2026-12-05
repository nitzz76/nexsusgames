const Store = (() => {
  const prefix='pocket-arcade-v1:';
  function get(k,f){try{return JSON.parse(localStorage.getItem(prefix+k))??f;}catch{return f;}}
  function put(k,v){try{localStorage.setItem(prefix+k,JSON.stringify(v));}catch{}}
  const cfg=window.arcadeConfig||{localOnly:true};
  const localOnly=Boolean(cfg.localOnly||!cfg.supabaseUrl);
  let session=get('session',null), refreshing, localServer=false, ready;
  const profile=()=>get('playerAccount',null)||get('alias','Player');
  const bucket=()=>get('playerAccount',null)?'acct:'+get('playerAccount',null):'guest';
  const items=(k,f)=>get(bucket()+k,f);
  const setItems=(k,v)=>put(bucket()+k,v);
  async function request(url,opts={}){
    const response=await fetch(url,{...opts,signal:AbortSignal.timeout(9000)});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data)throw Error(data?.error_description||data?.msg||data?.message||data?.error||'Service unavailable');
    return data;
  }
  const json=(method,body,headers={})=>({method,headers:{'Content-Type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
  function saveSession(s){session=s;put('session',s);}
  async function token(){
    if(localOnly||!session)return null;
    if((session.expires_at||0)*1000>Date.now()+60000)return session.access_token;
    refreshing??=request(cfg.supabaseUrl+'/auth/v1/token?grant_type=refresh_token',json('POST',{refresh_token:session.refresh_token},{apikey:cfg.publishableKey})).then(s=>{saveSession(s);return s.access_token;}).finally(()=>{refreshing=null;});
    return refreshing;
  }
  async function account(mode,email,password,name){
    if(localOnly)throw Error('Local-only mode is active.');
    const path=mode==='signup'?'signup':'token?grant_type=password';
    const data=await request(cfg.supabaseUrl+'/auth/v1/'+path,json('POST',{email,password,...(mode==='signup'?{data:{display_name:name}}:{})},{apikey:cfg.publishableKey}));
    if(data.access_token){saveSession(data);return true;}return false;
  }
  async function signout(){
    try{const t=await token();if(t)await fetch(cfg.supabaseUrl+'/auth/v1/logout',{method:'POST',headers:{apikey:cfg.publishableKey,Authorization:'Bearer '+t},signal:AbortSignal.timeout(5000)});}finally{saveSession(null);}
  }
  async function init(){
    if(location.protocol==='file:')return;
    try{localServer=(await request('/api/status')).local===true;}catch{}
  }
  async function local(op,params={}){return request('/api/'+op,json('POST',params));}
  async function cloud(op,params={}){
    const t=await token();
    return request(cfg.supabaseUrl+'/functions/v1/arcade',json('POST',{op,...params},{apikey:cfg.publishableKey,...(t?{Authorization:'Bearer '+t}:{})}));
  }
  async function personal(key,value){
    if(localOnly||!session)return false;
    try{
      const t=await token();
      const user=await request(cfg.supabaseUrl+'/auth/v1/user',json('PUT',{data:{[key]:value}},{apikey:cfg.publishableKey,Authorization:'Bearer '+t}));
      if(session?.user?.id===user.id)saveSession({...session,user});
      return true;
    }catch{return false;}
  }
  async function begin(game){
    await ready;
    const mode=session?'cloud':localServer?'local':'device';
    if(mode!=='device'){try{return {...await (mode==='cloud'?cloud:local)('start',{game,name:profile()}),mode};}catch{}}
    if(mode==='cloud'&&localServer){try{return {...await local('start',{game,name:profile()}),mode:'local'};}catch{}}
    return {seed:crypto.getRandomValues(new Uint32Array(1))[0],mode:'device',id:crypto.randomUUID?.()||String(Date.now())};
  }
  async function finish(run,game,score,actions){
    const rows=items('scores',[]);
    rows.unshift({id:run.id,game,score,name:profile(),date:Date.now()});
    setItems('scores',rows.slice(0,500));
    if(run.mode==='device')return await personal('arcade_latest_'+game,{score,played_at:new Date().toISOString()})?'Latest score saved to your player profile.':'Score saved on this device.';
    try{await (run.mode==='cloud'?cloud:local)('finish',{id:run.id,actions});return run.mode==='cloud'?'Score saved to the shared leaderboard.':'Score saved to the local server.';}
    catch{return 'Score saved on this device. Server sync was unavailable.';}
  }
  async function rate(game,value){
    const scores=items('ratings',{});scores[game]=value;setItems('ratings',scores);
    await ready;
    if(session||localServer){try{await (session?cloud:local)('rate',{game,value,name:profile()});return 'Rating saved to the backend.';}catch{}}
    if(await personal('arcade_rating_'+game,value))return 'Rating saved to your player profile.';
    return 'Rating saved on this device.';
  }
  async function leaders(game,scope){
    await ready;
    if(scope==='shared'){return (await cloud('leaders',{game})).rows;}
    if(scope==='server')return (await local('leaders',{game})).rows;
    return items('scores',[]).filter(r=>r.game===game).sort((a,b)=>b.score-a.score).slice(0,10);
  }
  async function playerLogin(name,pin){
    await ready;
    if(!localServer)throw Error('Local server is offline.');
    const res=await local('player-login',{name,pin});
    put('playerAccount',res.name);
    return res;
  }
  async function playerLogout(){
    put('playerAccount',null);
    put('alias','Player');
    if(localServer){try{await local('player-logout',{});}catch{}}
  }
  async function adminStatus(){
    await ready;
    if(!localServer)return {authenticated:false};
    return local('admin-status',{});
  }
  async function adminLogin(username,password){
    await ready;
    if(!localServer)throw Error('Local server is offline.');
    return local('admin-login',{username,password});
  }
  async function adminLogout(){
    if(localServer){try{await local('admin-logout',{});}catch{}}
  }
  async function adminReport(){
    await ready;
    if(!localServer)throw Error('Local server is offline.');
    return local('admin-report',{});
  }
  async function adminClear(){
    await ready;
    if(!localServer)throw Error('Local server is offline.');
    return local('admin-clear',{});
  }
  ready=init();
  return {get,put,items,setItems,account,signout,profile,begin,finish,rate,leaders,playerLogin,playerLogout,adminStatus,adminLogin,adminLogout,adminReport,adminClear,ready,get playerAccount(){return get('playerAccount',null);},get localOnly(){return localOnly;},get localServer(){return localServer;},get user(){return localOnly?null:session?.user;}};
})();
