// App de verdade com um clube FICTÍCIO em memória, para gravar tela sem tocar em produção.
//   node .claude/demo-server.mjs                  -> http://localhost:8011
//   /__in entra como admin · /__in?como=jogador entra como jogador (Bruno Teles)
// O app acha que hoje é HOJE (padrão 2026-12-24), para o ano aparecer cheio em qualquer mês.
// Reiniciar o servidor desfaz tudo o que foi lançado.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {randomUUID} from 'node:crypto';
const HOJE=process.env.HOJE||'2026-12-24';const U2='33333333-3333-3333-3333-333333333333';
const ROOT=path.resolve(import.meta.dirname,'../appfutebol_run'),C='11111111-1111-1111-1111-111111111111',U='22222222-2222-2222-2222-222222222222';
const DESVIO=new Date(HOJE+'T12:00:00-03:00').getTime()-Date.now();const now=()=>new Date(Date.now()+DESVIO).toISOString();const ym=now().slice(0,7);
const nomes=['Ana Admin','Bruno Teles','Caio Rezende','Daniel Couto','Eduardo Lins','Fábio Nery','Gustavo Pires','Igor Sampaio','João Pedro Luz','Leandro Matos','Marcos Vinícius Sá','Paulo Bastos','Renan Aguiar','Tiago Brandão','Vitor Queiroz'];
const mk=()=>{const L=[];const y=ym.slice(0,4);const add=(d,c,k,a,x={})=>L.push({id:randomUUID(),club_id:C,kind:k,category:c,amount:a,date:d,description:null,player_id:null,cycle_id:null,source:'manual',created_at:now(),...x});
add((y-1)+'-12-20','outro','receita',640,{description:'Caixa do ano passado'});
for(let m=1;m<=12;m++){const p=y+'-'+String(m).padStart(2,'0');nomes.forEach((n,i)=>{if(m<12?!(i>12&&m>9)&&!(i==7&&m<6):i<9)add(p+'-'+String(2+(i*5+m)%12).padStart(2,'0'),'mensalidade','receita',80,{player_id:'p'+i,cycle_id:i%3?p:null,source:i%4==1?'pix_ia':'manual'})});add(p+'-10','quadra','despesa',1050,{description:'Aluguel da quadra'})}return L};
const T={players:nomes.map((n,i)=>({id:'p'+i,club_id:C,auth_user_id:i?(i===1?U2:null):U,is_admin:!i,updated_at:now(),data:{id:'p'+i,name:n,phone:'1199999000'+i,plays_football:true,in_carne_group:true,position:'meia',mens_ok:i<11,is_admin:!i,role:i?'player':'admin',active:true,birthDate:'1990-01-01'}})),
clubs:[{id:C,name:'Pelada Teste',invite_code:'TESTE',plan:'pro'}],presence:[],ratings:[],finance_public:[],
finance_entries:mk(),
game_state:[{key:C,data:{game_key:'g1',id:'g1',game_date:ym+'-30',game_time:'20:30',max_players:18,open:true},updated_at:now()}],
app_meta:[{key:C,updated_at:now(),data:{games:[{id:'g1',game_key:'g1',game_date:ym+'-30',game_time:'20:30',max_players:18,open:true}],active_game_id:'g1',settings:{mens_amount:80,mens_expire_date:ym+'-10',mens_last_reset_month:ym,mens_beneficiary:'Ana'}}}]};
T.players_visiveis=T.players;
const ses={access_token:'x',refresh_token:'y',expires_at:4e9,expires_in:1e6,user:{id:U}};
http.createServer(async(q,r)=>{const u=new URL(q.url,'http://localhost:8011');let b='';for await(const c of q)b+=c;
const J=(o,s=200)=>{r.writeHead(s,{'content-type':'application/json','cache-control':'no-store'});r.end(JSON.stringify(o))};
if(u.pathname==='/__in'){ses.user.id=u.searchParams.get('como')==='jogador'?U2:U;r.writeHead(200,{'content-type':'text/html'});return r.end(`<script>localStorage.setItem('harmonia_auth_session',${JSON.stringify(JSON.stringify(ses))});location='/'</script>`)}
if(u.pathname==='/env.js'){r.writeHead(200,{'content-type':'text/javascript','cache-control':'no-store'});return r.end(`{const D=Date,d=${DESVIO};window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+d)}static now(){return D.now()+d}}};window.HARMONIA_SUPABASE={enabled:true,url:'http://localhost:8011',anonKey:'k',stateTable:'app_state',stateKey:'default',environment:'dev-supabase',votingEnabled:false,passkeyEnabled:false}`)}
if(u.pathname==='/auth/v1/user')return J(ses.user);if(u.pathname.startsWith('/auth'))return J(ses);
if(u.pathname==='/rest/v1/rpc/caixa_do_clube'){const {p_mes}=JSON.parse(b);const L=T.finance_entries;return J({saldo:L.reduce((n,x)=>n+(x.kind==='receita'?1:-1)*x.amount,0),total:L.length,lancamentos:L.filter(x=>x.date.startsWith(p_mes)).sort((x,y)=>y.date.localeCompare(x.date))})}
const m=u.pathname.match(/^\/rest\/v1\/(\w+)/);
if(m){const t=T[m[1]]||(T[m[1]]=[]);const f=[...u.searchParams].filter(([k,v])=>/^(eq|gte)\./.test(v)&&!k.includes('>'));
const ok=x=>f.every(([k,v])=>v.startsWith('gte.')||String(x[k])===v.slice(3));let rows=t.filter(ok);
if(q.method!=='GET')console.log(q.method,u.pathname+u.search.slice(0,120),m[1]==='finance_entries'?b:'');
if(q.method==='POST'){const L=[].concat(JSON.parse(b));const pk=['app_meta','game_state'].includes(m[1])?'key':m[1]==='finance_public'?'club_id':'id';rows=L.map(x=>{const e=x[pk]&&t.find(y=>y[pk]===x[pk]);if(e)return Object.assign(e,x);const n={id:randomUUID(),created_at:now(),...x};t.push(n);return n});return J(rows,201)}
if(q.method==='PATCH'){rows.forEach(x=>Object.assign(x,JSON.parse(b)));return J(rows)}
if(q.method==='DELETE'){rows.forEach(x=>t.splice(t.indexOf(x),1));return J(rows)}
const off=+(u.searchParams.get('offset')||0);return J(rows.slice(off).map(x=>({...x,pending:x.data?.pending,deleted:x.data?.deleted})))}
if(u.pathname.startsWith('/functions'))return J({ok:true});
const p=path.join(ROOT,u.pathname==='/'?'index.html':path.normalize(u.pathname));if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);return r.end()}
r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/json'}[path.extname(p)]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(p).pipe(r)}).listen(8011,'127.0.0.1',()=>console.log('ok'));
