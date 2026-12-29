(()=>{
const KEY=new URLSearchParams(location.search).get('key');
let acts={},busy=false;
const kicked=new Set();
const NAMES_G=['赤隊','藍隊','黃隊','綠隊','紫隊','橙隊','白隊','黑隊','灰隊','金隊'];
const pair=(a,b)=>[a,b].sort((x,y)=>x-y).join('-');
const setup=g=>{g.pacts=g.pacts||new Set();g.asks=g.asks||{}};

/* 盟約：同一串盟友固定同一隊，幫派重組也拆不散 */
function applyPacts(g){
 if(!g.pacts||!g.pacts.size)return;
 const al=alive(g),seen=new Set(),used=new Set();
 for(const c of al){
  if(seen.has(c))continue;
  const grp=[c];seen.add(c);
  for(const x of grp)for(const y of al)if(!seen.has(y)&&g.pacts.has(pair(x.id,y.id))){seen.add(y);grp.push(y)}
  if(grp.length<2)continue;
  const name=grp.map(x=>x.gang).find(n=>n&&!used.has(n))||NAMES_G.find(n=>!used.has(n)&&!al.some(x=>x.gang===n))||grp[0].name+'隊';
  used.add(name);grp.forEach(x=>x.gang=name);g.stores[name]=g.stores[name]||{e:0};
 }
 for(const c of al)if(c.gang&&al.filter(x=>x.gang===c.gang).length<2){c.gang=null;c.isLead=false}
 for(const k in g.stores)if(!al.some(c=>c.gang===k)){g.camp.e+=g.stores[k].e;delete g.stores[k]}
}
const oRegroup=regroup;regroup=g=>{oRegroup(g);applyPacts(g)};

const oDo=doAct;doAct=(g,c,d)=>{
 setup(g);
 const t=g.chars.find(x=>x.id===d.target&&x.alive);
 if(d.act==='ally'){
  if(!t||t===c)return;
  c.last='提議結盟 → '+t.name;
  const k=pair(c.id,t.id);
  const yes=g.asks[t.id+'>'+c.id]||(!t.token&&Math.random()<clamp(.2+t.coop/150-(t.grudge[c.id]||0)*.25,.02,.9));
  if(yes){g.pacts.add(k);delete g.asks[t.id+'>'+c.id];applyPacts(g);lg(g,`${c.name} 和 ${t.name} 結盟了`,'good')}
  else if(t.token){g.asks[c.id+'>'+t.id]=true;lg(g,`${c.name} 向 ${t.name} 提議結盟`,'mut')}
  else lg(g,`${t.name} 拒絕和 ${c.name} 結盟`,'mut');
  return}
 if(t&&(d.act==='attack'||d.act==='steal')&&g.pacts.delete(pair(c.id,t.id))){
  lg(g,`${c.name} 背叛了盟友 ${t.name}`,'bad');c.gang=null;c.isLead=false;applyPacts(g)}
 oDo(g,c,d)};

const oRun=runDay;runDay=(g,choices)=>{
 if(g!==G)return oRun(g,choices);
 const ch={...choices},mine=[];
 for(const c of g.chars){const a=c.token&&acts[c.token];
  if(a&&a.day===g.day&&(ACTS[a.act]||a.act==='ally')){ch[c.id]=a;c.manual=true;mine.push(c)}}
 oRun(g,ch);mine.forEach(c=>c.manual=false)};

const box=document.createElement('div');
box.style.cssText='position:fixed;right:12px;bottom:12px;z-index:99;padding:10px 14px;border-radius:8px;background:#222;color:#fff;font-size:14px;max-width:260px';
box.innerHTML='<div id="mpList">等玩家加入</div><label><input type="checkbox" id="mpAuto" checked> 全部選完就自動下一天</label>';
document.body.appendChild(box);

async function sync(){
 if(busy||!G)return;busy=true;
 try{
  setup(G);
  const views={};
  for(const c of G.chars.filter(c=>c.token))views[c.token]={day:G.day,over:G.over,
   me:{id:c.id,name:c.name,hp:Math.round(c.hp),energy:Math.round(c.energy),gang:c.gang,alive:c.alive},
   others:alive(G).filter(x=>x!==c).map(x=>({id:x.id,name:x.name,hp:Math.round(x.hp),gang:x.gang,asked:!!G.asks[x.id+'>'+c.id]})),
   mine:(c.mine||[]).slice(-40).reverse(),
   gangs:[...new Set(alive(G).map(x=>x.gang).filter(Boolean))].map(k=>({name:k,members:alive(G).filter(x=>x.gang===k).map(x=>x.name+(x.isLead?'★':'')+(x===c?'（你）':'')+' '+Math.round(x.hp))})),
   log:G.log.slice(-12).reverse().map(l=>`D${l.d} ${l.t}`)};
  const r=await(await fetch('/api/host?key='+KEY,{method:'POST',body:JSON.stringify({views})})).json();
  acts=r.acts;
  let added=false;
  for(const[token,name]of Object.entries(r.players))if(!kicked.has(token)&&!G.chars.some(c=>c.token===token)){
   const c=mk();applyTraits(c,G.p.means);c.name=name;c.token=token;G.chars.push(c);lg(G,name+' 加入了這座島','mut');added=true}
  for(const c of G.chars.filter(c=>c.token&&!r.players[c.token])){
   G.chars.splice(G.chars.indexOf(c),1);lg(G,c.name+' 離開了這座島','mut');added=true}
  if(added){applyPacts(G);renderAll()}
  const men=alive(G).filter(c=>c.token),done=men.filter(c=>acts[c.token]&&acts[c.token].day===G.day);
  $('#mpList').textContent=men.length?`已選好 ${done.length}／${men.length}：`+men.map(c=>c.name+(done.includes(c)?'✓':'…')).join(' '):'等玩家加入';
  if($('#mpAuto').checked&&men.length&&done.length===men.length&&!G.over&&!awaiting)step();
 }catch(e){$('#mpList').textContent='連不到伺服器'}
 busy=false}
/* 原本的 × 刪到真人時，一併請出房間（capture：要在原本的刪除之前拿到角色） */
$('#roster').addEventListener('click',e=>{
 if(!('rm' in e.target.dataset))return;
 const id=+e.target.closest('.card').dataset.id,c=G.chars.find(x=>x.id===id);
 if(c&&c.token){kicked.add(c.token);fetch('/api/kick?key='+KEY,{method:'POST',body:JSON.stringify({token:c.token})})}
},true);
setInterval(sync,1000);
})();
