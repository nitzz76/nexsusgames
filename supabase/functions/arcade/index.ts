// Public leaderboard reads are allowed. Every write authenticates its Supabase user.
import '../_shared/engine.js';
const rules = (globalThis as unknown as {ArcadeRules:{
  specs: Record<string,unknown>,verify:(game:string,seed:number,actions:string[],elapsed:number)=>number
}}).ArcadeRules;
const base = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const apiKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const cors = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS'};
const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{...cors,'Cache-Control':'no-store'}});
async function db(path:string,method='GET',body?:unknown,prefer='return=representation'){
  const r=await fetch(base+'/rest/v1/'+path,{method,headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json',Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body)});
  if(!r.ok)throw Error('Database request failed');
  const text=await r.text();return text?JSON.parse(text):null;
}
Deno.serve(async request=>{
  if(request.method==='OPTIONS')return new Response(null,{headers:cors});
  if(request.method!=='POST')return reply(405,{error:'POST required'});
  try{
    let size=0;const reader=request.body?.getReader();if(!reader)return reply(400,{error:'Missing body'});
    const decoder=new TextDecoder();let raw='';
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>250000){await reader.cancel();return reply(413,{error:'Round too large'});}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
    const {op,game,id,actions,value}=JSON.parse(raw);
    const partnerRating=op==='rate'&&typeof game==='string'&&/^ftg-[0-9]{1,10}$/.test(game);
    if(op!=='finish'&&!partnerRating&&!Object.hasOwn(rules.specs,game))return reply(400,{error:'Unknown game'});
    if(op==='leaders')return reply(200,{rows:await db('rpc/arcade_leaders','POST',{game_id:game})});
    const auth=request.headers.get('Authorization');if(!auth)return reply(401,{error:'Sign in required'});
    const ur=await fetch(base+'/auth/v1/user',{headers:{apikey:apiKey,Authorization:auth}});if(!ur.ok)return reply(401,{error:'Session expired'});
    const user=await ur.json();
    if(op==='start'||op==='rate'){
      const name=String(user.user_metadata?.display_name||'Player').trim().slice(0,24)||'Player';
      await db('arcade_players','POST',{id:user.id,name},'resolution=merge-duplicates,return=minimal');
      if(op==='rate'){
        if(!Number.isInteger(value)||value<1||value>5)return reply(400,{error:'Invalid rating'});
        await db('arcade_ratings','POST',{player:user.id,game,stars:value},'resolution=merge-duplicates,return=minimal');return reply(200,{ok:true});
      }
      const seed=crypto.getRandomValues(new Uint32Array(1))[0];
      const [run]=await db('arcade_rounds?select=id,seed','POST',{player:user.id,game,seed});return reply(200,run);
    }
    if(op==='finish'){
      if(typeof id!=='string'||!/^([a-f0-9-]{36})$/i.test(id))return reply(400,{error:'Invalid round'});
      const q='arcade_rounds?id=eq.'+id+'&player=eq.'+user.id;
      const [run]=await db(q);if(!run)return reply(404,{error:'Unknown round'});if(run.score!==null)return reply(200,{score:run.score});
      const score=rules.verify(run.game,run.seed,actions,Date.now()-Date.parse(run.started));
      const rows=await db(q+'&score=is.null','PATCH',{score});return reply(200,{score:rows[0]?.score??(await db(q))[0].score});
    }
    return reply(400,{error:'Unknown operation'});
  }catch{return reply(400,{error:'The arcade could not process this request'});}
});
