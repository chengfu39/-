const http=require('http'),fs=require('fs'),os=require('os'),crypto=require('crypto');
const PORT=process.env.PORT||3000,KEY=process.env.HOST_KEY||crypto.randomBytes(4).toString('hex');
const players={},acts={},views={},seen={};let log=[];
const drop=t=>{delete players[t];delete acts[t];delete views[t];delete seen[t]};
const file=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');
 const send=(d,type='application/json',code=200)=>{res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});res.end(type==='application/json'?JSON.stringify(d):d)};
 const isHost=u.searchParams.get('key')===KEY;
 let body='';req.on('data',d=>{body+=d;if(body.length>5e6)req.destroy()});
 req.on('end',()=>{try{
  const b=body?JSON.parse(body):{};
  if(u.pathname==='/')return send(file('player.html'),'text/html');
  if(u.pathname==='/host'&&isHost)return send(file('island.html')+'\n<script>'+file('host.js')+'</script>','text/html');
  if(u.pathname==='/api/join'){
   if(Object.keys(players).length>=20)return send({error:'房間滿了'});
   let name=String(b.name||'').replace(/[<>&"'`|]/g,'').trim().slice(0,8)||'無名';
   while(Object.values(players).includes(name))name+='2';
   const token=crypto.randomBytes(8).toString('hex');players[token]=name;seen[token]=Date.now();return send({token})}
  if(u.pathname==='/api/state'){const t=u.searchParams.get('token');
   if(!players[t])return send({gone:true});seen[t]=Date.now();return send({view:views[t]||null,log,act:acts[t]||null})}
  if(u.pathname==='/api/leave'){drop(b.token);return send({ok:true})}
  if(u.pathname==='/api/kick'&&isHost){drop(b.token);return send({ok:true})}
  if(u.pathname==='/api/act'){if(players[b.token])acts[b.token]={act:b.act,target:+b.target,day:+b.day,dest:b.dest==='camp'?'camp':'me',allies:[].concat(b.allies||[]).slice(0,30).map(Number)};return send({ok:true})}
  if(u.pathname==='/api/host'&&isHost){for(const t in players)if(Date.now()-seen[t]>90000)drop(t);
   log=b.log||log;for(const t in b.views)if(players[t])views[t]=b.views[t];return send({players,acts})}
  send('找不到','text/plain',404);
 }catch(e){send({error:'請求失敗'},'application/json',400)}});
}).listen(PORT,()=>{
 console.log('\n主持人（只有你開）： http://localhost:'+PORT+'/host?key='+KEY);
 for(const n of Object.values(os.networkInterfaces()).flat())if(n.family==='IPv4'&&!n.internal)console.log('玩家（同一個 Wi-Fi）： http://'+n.address+':'+PORT);
});
