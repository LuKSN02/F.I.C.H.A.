'use strict';
/* ===== utilidades ===== */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const rad=d=>d*Math.PI/180, deg=r=>r*180/Math.PI;
const wrapAng=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const uid=p=>p+'_'+Math.random().toString(36).slice(2,8);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const secureRandom=()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]/4294967296};
function el(tag,attrs={},...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==='class')e.className=v;else if(k==='html')e.innerHTML=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v)}for(const c of kids.flat())if(c!=null)e.append(c.nodeType?c:document.createTextNode(c));return e}
const Bus={h:{},on(n,f){(this.h[n]??=[]).push(f)},emit(n,...a){(this.h[n]||[]).forEach(f=>f(...a))}};
function toast(msg,ms=2600){const t=el('div',{class:'toast'},msg);$('#toasts').append(t);setTimeout(()=>t.remove(),ms)}
function tsHora(t=Date.now()){return new Date(t).toLocaleTimeString('pt-BR',{hour12:false})}


/* ===== mapa de exemplo (um hospital abandonado; coordenadas em metros) ===== */
function mapaHospital(){
  const paredes=[],portas=[];const seg=(a,b,c,d)=>paredes.push([a,b,c,d]);
  seg(0,0,36,0);seg(36,0,36,24);seg(36,24,0,24);seg(0,24,0,0);
  const vaos=[[4,5.5],[12,13.5],[20,21.5],[28,29.5]];
  [10,14].forEach(y=>{let x=0;vaos.forEach(([a,b],i)=>{seg(x,y,a,y);portas.push({id:`d_${y}_${i}`,x1:a,y1:y,x2:b,y2:y,aberta:y===14||i===0});x=b});seg(x,y,36,y)});
  [9,18,27].forEach(x=>{seg(x,0,x,10);seg(x,14,x,24)});
  const props=[
    {id:'p1',x:13.5,y:12,w:1,h:1,alt:3,cor:'#3a3a42',occl:true,tipo:'coluna'},
    {id:'p2',x:22.5,y:12,w:1,h:1,alt:3,cor:'#3a3a42',occl:true,tipo:'coluna'},
    {id:'p3',x:31.5,y:12,w:1,h:1,alt:3,cor:'#3a3a42',occl:true,tipo:'coluna'},
    {id:'m1',x:2,y:2,w:1,h:2.2,alt:.6,cor:'#58585f',tipo:'maca'},{id:'m2',x:6.5,y:2,w:1,h:2.2,alt:.6,cor:'#58585f',tipo:'maca'},
    {id:'m3',x:11,y:7.5,w:3,h:.8,alt:.9,cor:'#4a3a2a',tipo:'balcão'},{id:'m4',x:21,y:2.5,w:1.2,h:2,alt:.7,cor:'#58585f',tipo:'maca'},
    {id:'m5',x:30,y:3,w:4,h:.7,alt:.9,cor:'#4a3a2a',tipo:'bancada'},{id:'m6',x:3,y:19,w:2.5,h:1,alt:.8,cor:'#4a3a2a',tipo:'mesa'},
    {id:'m7',x:12,y:20,w:1,h:2.2,alt:.6,cor:'#58585f',tipo:'maca'},{id:'m8',x:22,y:19,w:3,h:1,alt:.8,cor:'#4a3a2a',tipo:'mesa'},
    {id:'m9',x:32,y:19,w:2,h:2,alt:1.2,cor:'#3b4650',tipo:'arquivo'}
  ];
  return{paredes,portas,props};
}

function estadoInicial(demo){
  const mp=demo?mapaHospital():{paredes:[[0,0,30,0],[30,0,30,20],[30,20,0,20],[0,20,0,0]],portas:[],props:[]};
  const tokens=demo?[
    {id:'t_f_marina',nome:'Marina',tipo:'jogador',jogador:'f_marina',x:3,y:11.4,rot:0,cor:'#3FA9FF',visual:'standee',estilo:'circulo',tam:1,luz:'mao',ligada:true,bateria:1},
    {id:'t_f_caio',nome:'Caio',tipo:'jogador',jogador:'f_caio',x:3,y:12.6,rot:0,cor:'#C9A24A',visual:'standee',estilo:'circulo',tam:1,luz:'tatica',ligada:true,bateria:1},
    {id:'t_f_helena',nome:'Helena',tipo:'jogador',jogador:'f_helena',x:1.8,y:12,rot:0,cor:'#7bd88f',visual:'mini',estilo:'circulo',tam:1,luz:'lampiao',ligada:true,bateria:1},
    {id:'t_m1',nome:'Presença',tipo:'ameaca',x:14.5,y:4,rot:90,cor:'#B3121B',visual:'standee',estilo:'circulo',tam:1.5,luz:null,paranormal:true,pv:40,pvMax:40},
    {id:'t_m2',nome:'Sombra Alta',tipo:'ameaca',x:33,y:12,rot:180,cor:'#B3121B',visual:'mini',estilo:'circulo',tam:2,luz:null,paranormal:true,pv:60,pvMax:60},
    {id:'t_n1',nome:'Sobrevivente',tipo:'npc',x:4.7,y:18.5,rot:0,cor:'#d8d8dc',visual:'standee',estilo:'circulo',tam:1,luz:null,pv:8,pvMax:8}
  ]:[];
  const c=demo?{id:'cena_0042',nome:'Hospital Santa Clara (abandonado)',modo:'2d',grade:1.5,largura:36,altura:24,...mp,tokens,paredes3d:'caixa',memoria:'',ambiente:{luz_ambiente:.02,medo:0,medoAte:0}}
    :{...novaCena('Cena 1',20,14,1.5),id:'cena_0001',...mp,largura:30,altura:21};
  return armar({v:3,cenaId:c.id,cenas:[c],mural:demo?exemploMural():{schema_version:1,cards:[],fios:[]},handouts:[],log:[],ini:{lista:[],turno:0,rodada:1,ativa:false}});
}

/* ===== preferências locais (não vão para a rede) ===== */
const KEYUI='fichavtt_ui_v2';
const UI={ativo:null,view:'mesa',mira:'botao',qualidade:'medio',qualManual:false,reduzir:false,som:true,modoLocal:null,ver:'auto',snap:false,tema:null,dock:'chat'};
try{const u=JSON.parse(localStorage.getItem(KEYUI)||'null');if(u)Object.assign(UI,u)}catch(e){}
function saveUI(){try{localStorage.setItem(KEYUI,JSON.stringify(UI))}catch(e){}}
let S=armar({cenas:[],cenaId:null});
function commit(tag='geral'){
  if(!Sync.aplicando)Sync.enviar(tag);
  Bus.emit('change',tag);
}
function logEv(ev){Sync.evento(ev)}
const tokenDe=id=>S.cena?.tokens.find(t=>t.id===id);
const fichaDe=id=>Fichas.pegar(id);
const ehMestre=()=>!!Net.mestre;
const verTudo=()=>Net.mestre&&UI.ver!=='jogador';
const fichaAtiva=()=>fichaDe(UI.ativo)||Fichas.minhas()[0]||Fichas.lista()[0]||{id:'',nome:Net.nome,attr:{},pericias:[]};
/* compatibilidade com módulos do mural/handouts/fx */
const derivados=f=>({pvMax:f.pvMax,peMax:f.peMax,sanMax:f.sanMax,sobre:false});
const aplicarDelta=(id,t,v,o)=>Fichas.ajustar(id,t,v,o);
const rolarPericia=(id,p,o)=>Fichas.rolarPericia(id,p,o);
function renderRolagemHTML(ev,mestre){
  const quem=esc(ev.quem||ev.por||'');
  if(ev.secreta&&!mestre)return`<div class="ev roll"><div class="h">${tsHora(ev.t)} · ${quem}</div>${esc(ev.rotulo)} <span class="dim">(rolagem oculta)</span></div>`;
  const dados=(ev.dados||[]).map(d=>`<span class="dado ${d===ev.usado?'usado':''} ${ev.crit==='critico'&&d===20?'crit':''}">${d}</span>`).join('');
  return`<div class="ev roll ${ev.crit||''}"><div class="h">${tsHora(ev.t)} · ${quem}${ev.secreta?' · secreta':''}</div><div class="rot">${esc(ev.rotulo)}</div><div class="dd">${dados}</div>
  <div class="res"><span class="tot">${ev.total}</span>${ev.crit==='critico'?' <b class="crit-t">CRÍTICO</b>':ev.crit==='falha'?' <b class="falha-t">FALHA</b>':''}</div><div class="h">${esc(ev.detalhe||'')}</div></div>`;
}

function novaCena(nome,colunas,linhas,grade=1.5){
  return{id:uid('cena'),nome,modo:'2d',grade,largura:colunas*grade,altura:linhas*grade,paredes:[],portas:[],props:[],tokens:[],paredes3d:'caixa',memoria:'',
    cor:'#14141a',ambiente:{luz_ambiente:.02,medo:0,medoAte:0}};
}
/* normaliza o estado: migra versões antigas e liga S.cena à cena ativa (propriedade não serializada) */
function armar(st){
  if(st.cena&&!st.cenas){st.cenas=[st.cena];st.cenaId=st.cena.id;if(st.memoria){st.cenas[0].memoria=st.memoria.dados||''}delete st.cena;delete st.memoria}
  st.v=3;st.cenas=st.cenas||[];st.mural=st.mural||{schema_version:1,cards:[],fios:[]};st.mural.cards=st.mural.cards||[];st.mural.fios=st.mural.fios||[];st.handouts=st.handouts||[];st.log=st.log||[];st.ini=st.ini||{lista:[],turno:0,rodada:1,ativa:false};st.ini.lista=st.ini.lista||[];
  for(const c of st.cenas){
    c.grade??=1.5;c.paredes3d??='caixa';c.memoria??='';c.cor??='#14141a';c.ambiente??={luz_ambiente:.02,medo:0,medoAte:0};
    c.tokens=c.tokens||[];c.paredes=c.paredes||[];c.portas=c.portas||[];c.props=c.props||[];c.tokens.forEach(t=>{t.tam??=.7;t.estilo??='circulo';t.ligada??=!!t.luz});c.portas.forEach(p=>p.trancada??=false);
  }
  Object.defineProperty(st,'fichas',{enumerable:false,configurable:true,get(){return Fichas.lista()}});
  let cache=null;
  Object.defineProperty(st,'cena',{enumerable:false,configurable:true,get(){if(!cache||cache.id!==st.cenaId||!st.cenas.includes(cache))cache=st.cenas.find(c=>c.id===st.cenaId)||st.cenas[0];return cache}});
  return st;
}
const raioTk=tk=>Math.max(.2,tk.tam*S.cena.grade/2);
function exemploMural(){
  return{schema_version:1,cards:[
    {id:'c_01',tipo:'foto',x:120,y:120,w:230,h:270,rot:-2.5,estado:'revelada',titulo:'Suspeito no corredor',img:'@corredor',hotspots:[{id:'h1',cx:.62,cy:.34,r:.1,requisito:{pericia:'Percepção',dt:20},rotulo:'Rosto sem sombra',revelado:false},{id:'h2',cx:.3,cy:.7,r:.09,requisito:{pericia:'Investigação',dt:15},rotulo:'Pegadas molhadas',revelado:false}]},
    {id:'c_02',tipo:'postit',x:520,y:150,w:170,h:140,rot:3,estado:'revelada',texto:'Assinatura igual à do relatório de 1998',cor:'#F2C200'},
    {id:'c_03',tipo:'audio',x:430,y:420,w:260,h:150,rot:-1,estado:'oculta',titulo:'Gravação 03:12',liberar_com:{pericia:'Investigação',dt:15},trechos:[{dt:5,txt:'…não abram a porta do subsolo…'},{dt:12,txt:'…ele conta os passos de quem desce…'},{dt:18,txt:'…o nome dela está na parede, escrito ao contrário.'}],alcance:0},
    {id:'c_04',tipo:'nota',x:850,y:170,w:210,h:150,rot:1.5,estado:'silhueta',autor:'Dra. Helena',texto:'Paciente do leito 14 nunca foi registrado. Prontuário preenchido à mão com tinta que não existe mais.'},
    {id:'c_05',tipo:'postit',x:880,y:420,w:160,h:130,rot:-3,estado:'revelada',texto:'Quem assinou o termo de transferência?',cor:'#ff9aa2'}
  ],fios:[
    {id:'f_01',origem:'c_01',ao:'t',destino:'c_02',ad:'t',cor:'#B3121B',tipo:'perigo',rotulo:'mesma pessoa?',esp:3.5},
    {id:'f_02',origem:'c_02',ao:'r',destino:'c_04',ad:'l',cor:'#F2C200',tipo:'suspeita',rotulo:'',esp:3.5},
    {id:'f_03',origem:'c_02',ao:'b',destino:'c_05',ad:'t',cor:'#3FA9FF',tipo:'temporal',rotulo:'1998',esp:3.5}
  ]};
}

