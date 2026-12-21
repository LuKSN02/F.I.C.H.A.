'use strict';
/* Casca do app: abas, janelas, HUD, ficha, painel do Mestre, registro. */
function janela(id,titulo,x,y,corpo,aberta=true){
  const j=el('div',{class:'jan'+(aberta?'':' fechada'),id});j.style.left=x+'px';if(y<0){j.style.bottom=(-y)+'px'}else j.style.top=y+'px';
  const h=el('header',{},el('span',{},titulo),el('button',{title:'Recolher ou abrir',onclick:()=>j.classList.toggle('fechada')},'–'));
  j.append(h,el('div',{class:'corpo'},corpo));document.body.append(j);
  let a=null;h.addEventListener('pointerdown',e=>{if(e.target.tagName==='BUTTON')return;a={dx:e.clientX-j.offsetLeft,dy:e.clientY-j.offsetTop};j.style.top=j.offsetTop+'px';j.style.bottom='auto';h.setPointerCapture(e.pointerId)});
  h.addEventListener('pointermove',e=>{if(a){j.style.left=clamp(e.clientX-a.dx,0,innerWidth-80)+'px';j.style.top=clamp(e.clientY-a.dy,44,innerHeight-30)+'px'}});
  h.addEventListener('pointerup',()=>a=null);return j;
}
const ICONES={"mesa": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z\"/><path d=\"M9 4v13.5M15 6.5V20\"/></svg>", "mural": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><rect x=\"3\" y=\"4\" width=\"8\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"9\" width=\"7\" height=\"9\" rx=\"1\"/><path d=\"M7 11l5 6.5 3-4.5\"/><circle cx=\"7\" cy=\"11\" r=\"1.2\" fill=\"currentColor\"/><circle cx=\"15\" cy=\"13\" r=\"1.2\" fill=\"currentColor\"/></svg>", "ficha": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><rect x=\"3.5\" y=\"4\" width=\"17\" height=\"16\" rx=\"2\"/><circle cx=\"9\" cy=\"10\" r=\"2.2\"/><path d=\"M5.8 16.5c.6-1.8 1.9-2.6 3.2-2.6s2.6.8 3.2 2.6M14.5 9h4M14.5 12.5h4M14.5 16h2.5\"/></svg>", "handouts": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M6 3.5h8l4 4V20.5H6z\"/><path d=\"M14 3.5v4h4M9 12h6M9 15h6M9 18h3.5\"/></svg>"};
const TEMAS=[['medo','Medo','#3a7bd5'],['sangue','Sangue','#c1121f'],['morte','Morte','#8a8f98'],['conhecimento','Conhecimento','#c9a227'],['energia','Energia','#9d4edd'],['dossie-investigacao','Dossiê','#b08d57']];
const Ini={
  entrada(o){return{id:uid('i'),nome:o.nome,valor:o.valor??0,tokenId:o.tokenId||null,fichaId:o.fichaId||null,tipo:o.tipo||'npc'}},
  ordenar(){const t=S.ini.lista[S.ini.turno]?.id;S.ini.lista.sort((a,b)=>b.valor-a.valor);if(t){const i=S.ini.lista.findIndex(e=>e.id===t);if(i>=0)S.ini.turno=i}},
  adicionar(o){const L=S.ini.lista;const ex=L.find(e=>(o.fichaId&&e.fichaId===o.fichaId)||(o.tokenId&&e.tokenId===o.tokenId));if(ex)ex.valor=o.valor;else L.push(this.entrada(o));this.ordenar();commit('ini')},
  rolarFicha(id){
    const f=Fichas.pegar(id);if(!f)return;const tk=FichaUI.tokenDaFicha(id);
    const ev=Fichas.rolarPericia(id,'Iniciativa',{rotulo:'Iniciativa'});if(!ev)return;
    this.adicionar({nome:f.nome,valor:ev.total,fichaId:id,tokenId:tk?.id,tipo:'jogador'});
  },
  rolarNpcs(){
    const C=S.cena;let n=0;
    for(const tk of C.tokens){if(tk.tipo==='jogador'||S.ini.lista.some(e=>e.tokenId===tk.id))continue;
      const r=1+Math.floor(secureRandom()*20);this.adicionar({nome:tk.nome,valor:r,tokenId:tk.id,tipo:tk.tipo});n++}
    toast(n?`${n} NPC(s) na iniciativa.`:'Todos os NPCs já estão na lista.');
  },
  iniciar(){if(!S.ini.lista.length){toast('Adicione combatentes primeiro.');return}S.ini.ativa=true;S.ini.turno=0;S.ini.rodada=1;commit('ini');this.avisar()},
  proximo(){const I=S.ini;if(!I.lista.length)return;I.turno++;if(I.turno>=I.lista.length){I.turno=0;I.rodada++}commit('ini');this.avisar()},
  avisar(){const e=S.ini.lista[S.ini.turno];if(e){Sync.evento({tipo:'turno',txt:`Rodada ${S.ini.rodada}: turno de ${e.nome}`})}},
  encerrar(){S.ini={lista:S.ini.lista,turno:0,rodada:1,ativa:false};commit('ini')},
  limpar(){S.ini={lista:[],turno:0,rodada:1,ativa:false};commit('ini')},
  remover(id){const I=S.ini,i=I.lista.findIndex(e=>e.id===id);if(i<0)return;I.lista.splice(i,1);if(I.turno>i||I.turno>=I.lista.length)I.turno=Math.max(0,I.turno-1);commit('ini')}
};

const App={
  async boot(){
    const txt=$('#esperaTxt');
    try{
      await Net.iniciar();
      txt.textContent='Carregando fichas…';
      Fichas.iniciar();await Sync.iniciar();
      txt.textContent=Net.mestre?'Carregando a mesa…':'Aguardando o Mestre abrir a mesa…';
      await new Promise((r,rej)=>{const t0=Date.now();const t=setInterval(()=>{
        if(S.cena){clearInterval(t);r();return}
        if(Date.now()-t0>20000){clearInterval(t);rej(new Error('A mesa não carregou. Verifique as regras do Realtime Database para vtt/ e recarregue.'))}
        if(Net.mestre&&Net.modo==='demo'&&Date.now()-t0>4000){S=estadoInicial(Net.modo==='demo');Sync.gravarTudo();clearInterval(t);r()}},200)});
    }catch(e){console.error(e);{txt.textContent=e.message||'Não foi possível abrir a mesa.';$('#espera').classList.add('erro');
      if(!$('#esperaVoltar')){const a=el('a',{id:'esperaVoltar',class:'btn',href:'campanhas.html'},'Voltar às campanhas');$('#espera div').append(a)}return}}
    try{this.init()}catch(e){console.error(e);txt.textContent='Erro ao montar a mesa: '+e.message;$('#espera').classList.add('erro');return}
    $('#espera').classList.add('fim');setTimeout(()=>$('#espera').remove(),700);
  },
  init(){
    document.body.classList.toggle('demo',Net.modo==='demo');
    FX.init();this.header();this.nav();Handouts.init();Mesa.init();Mural.init();
    this.mesaUI();this.dock();Editor.init();Tokens.init();this.hud();this.ordem();this.camBtn();
    Bus.on('change',t=>{if(t==='mov'||t==='bat')return;this.hud();this.dockAtualizar(t);if(UI.view==='ficha'&&t!=='log')this.fichaView();if(t==='cena'||t==='remoto'||t==='remoto-cena')this.painelMestre();this.ordem()});
    Bus.on('fichas',()=>{this.hud();this.dockAtualizar('ficha');if(UI.view==='ficha')this.fichaView();this.header2()});
    Bus.on('selecao',()=>{this.hud();this.dockAtualizar('sel');if(Net.mestre)this.painelMestre()});
    Bus.on('log',()=>this.log());Bus.on('log-novo',ev=>{if(ev.tipo==='roll')this.pop(ev)});
    Bus.on('online',()=>this.header2());
    Bus.on('san',()=>FX.bip(90,.3,.08));
    this.ir(UI.view);this.aplicarPapel();this.log();this.header2();
    addEventListener('keydown',e=>{if(e.key==='Escape'){$('#modal').classList.remove('on');$('#fichaFrame').classList.remove('on')}});
    $('#modal').addEventListener('pointerdown',e=>{if(e.target.id==='modal')e.target.classList.remove('on')});
    $('#fichaFrameX').onclick=()=>{$('#fichaFrame').classList.remove('on');$('#fichaIf').src='about:blank'};
  },
  /* ===== barra superior (mesmo desenho da navbar do site) ===== */
  header(){
    const t=$('#top');
    const q=el('select',{id:'selQual'},...['baixo','medio','alto'].map(v=>el('option',{value:v,selected:UI.qualidade===v},v)));q.onchange=()=>{UI.qualidade=q.value;UI.qualManual=true;saveUI();M3.aplicarQualidade();Mesa.resize()};
    if(!['botao','mouse','token'].includes(UI.mira))UI.mira='botao';
    const mira=el('select',{id:'selMira'},...[['botao','Botão direito'],['mouse','Segue o mouse'],['token','Direção do token']].map(([v,r])=>el('option',{value:v,selected:UI.mira===v},r)));mira.onchange=()=>{UI.mira=mira.value;saveUI()};
    const aj=el('div',{class:'pop',id:'popAjustes'},el('h3',{},'Ajustes'),
      el('div',{class:'l'},el('span',{},'Qualidade gráfica'),q),el('div',{class:'l'},el('span',{},'Direção do feixe'),mira),
      el('div',{class:'l'},el('span',{},'Reduzir efeitos'),el('button',{class:'btn mini'+(UI.reduzir?' on':''),id:'btnRed',onclick:()=>{UI.reduzir=!UI.reduzir;saveUI();this.aplicarReduzir()}},'Reduzir')),
      el('div',{class:'l'},el('span',{},'Som'),el('button',{class:'btn mini'+(UI.som?' on':''),id:'btnSom',onclick:()=>{UI.som=!UI.som;saveUI();$('#btnSom').classList.toggle('on',UI.som);$('#btnSom').textContent=UI.som?'Ligado':'Desligado'}},UI.som?'Ligado':'Desligado')));
    const td=el('div',{class:'pop',id:'popTemas'},el('h3',{},'Tema'),...TEMAS.map(([k,r,c])=>el('button',{class:'td-item',onclick:()=>this.tema(k)},el('i',{style:`background:${c}`}),r)));
    document.body.append(aj,td);
    const abrir=(pop,btn)=>e=>{e.stopPropagation();const wasOn=pop.classList.contains('on');$$('.pop').forEach(p=>p.classList.remove('on'));if(wasOn)return;const r=btn.getBoundingClientRect();pop.style.top=(r.bottom+8)+'px';pop.style.right=Math.max(8,innerWidth-r.right)+'px';pop.classList.add('on')};
    const bAj=el('button',{class:'btn ico',id:'btnAj',title:'Ajustes'},'Ajustes');bAj.onclick=abrir(aj,bAj);
    const bTe=el('button',{class:'btn ico',id:'btnTema',title:'Tema do site'},'Tema');bTe.onclick=abrir(td,bTe);
    addEventListener('pointerdown',e=>{if(!e.target.closest('.pop')&&!e.target.closest('#btnAj,#btnTema'))$$('.pop').forEach(p=>p.classList.remove('on'))});
    const marca=el('a',{class:'marca',href:Net.modo==='demo'?'#':'campanhas.html',title:'Voltar às campanhas'});
    marca.innerHTML='<img src="assets/img/ui/ordem-paranormal-enigma-do-medo.gif" alt=""><span><b>F.I.C.H.A.</b><small>Mesa virtual</small></span>';
    const nav=el('nav',{id:'nav'});
    const quem=el('label',{class:'campo so-demo'},'Ver como',(()=>{const s=el('select',{id:'selDemo'},...[['demo-mestre','Mestre'],['demo-p1','Marina (jogadora)'],['demo-p2','Caio (jogador)'],['demo-p3','Helena (jogadora)']].map(([v,r])=>el('option',{value:v,selected:Net.uid===v},r)));s.onchange=()=>{Net.trocarDemo(s.value);UI.ativo=null;UI.ver='auto';saveUI();location.reload()};return s})());
    t.append(marca,nav,el('span',{class:'grow'}),el('span',{class:'camp',id:'campNome'}),quem,
      el('button',{class:'btn ico',id:'btn3d',onclick:()=>this.alternar3d()},'2D / 3D'),bTe,bAj,
      el('button',{class:'btn ico',id:'btnDock',title:'Mostrar ou esconder o painel',onclick:()=>{UI.dockOculto=!UI.dockOculto;saveUI();this.aplicarDock()}},'Painel'));
    if(Net.modo!=='demo')t.append(el('a',{class:'btn ico',href:'campanhas.html'},'Voltar'));
    this.aplicarReduzir();this.aplicarTemaBtn();
    if((matchMedia('(prefers-reduced-motion: reduce)').matches||window.FichaLeve?.ativo)&&!localStorage.getItem(KEYUI)){UI.reduzir=true;if(window.FichaLeve?.ativo){UI.qualidade='baixo'}saveUI();this.aplicarReduzir()}
  },
  header2(){
    const n=Object.keys(Sync.online||{}).length;
    $('#campNome').innerHTML=`<b>${esc(Net.camp?.nome||'Campanha')}</b><small><i></i>${n||1} online · ${Net.mestre?'Mestre':esc(Net.nome)}</small>`;
  },
  tema(k){document.documentElement.setAttribute('data-tema',k);try{localStorage.setItem('ficha_tema',k)}catch(e){}this.aplicarTemaBtn();$$('.pop').forEach(p=>p.classList.remove('on'));Mesa.pronto&&0;M3.ok&&M3.sujo?.()},
  aplicarTemaBtn(){const k=document.documentElement.getAttribute('data-tema');$$('.td-item').forEach((b,i)=>b.classList.toggle('ativo',TEMAS[i][0]===k))},
  aplicarReduzir(){document.body.classList.toggle('reduzir',UI.reduzir);$('#btnRed')?.classList.toggle('on',UI.reduzir)},
  alternar3d(){
    const novo=Mesa.modoEf()==='2d'?'3d':'2d';
    if(ehMestre()){S.cena.modo=novo;UI.modoLocal=null;commit('cena')}else{UI.modoLocal=novo;saveUI()}
  },
  aplicarDock(){document.body.classList.toggle('semdock',!!UI.dockOculto);$('#btnDock')?.classList.toggle('on',!UI.dockOculto);setTimeout(()=>Mesa.resize(),30)},
  aplicarPapel(){
    document.body.classList.toggle('jogador',!ehMestre()||UI.ver==='jogador');document.body.classList.toggle('mestre',ehMestre());
    if(!ehMestre())Mesa.setFerr('mover');
    ['btnToken','btnEditor'].forEach(i=>{const b=$('#'+i);b&&(b.hidden=!ehMestre())});
    this.painelMestre();Mural.render();this.hud();this.dockAtualizar('papel');
    const L=ehMestre()?[['Clique na porta','abre ou fecha'],['Shift + clique na porta','tranca'],['Clique no token','liga a lanterna'],['Botão direito','segure para apontar o feixe']]:[['Clique na porta','abre ou fecha'],['Clique no seu token','liga a lanterna'],['Botão direito','segure para apontar o feixe']];
    L.push(['<kbd>Alt</kbd> + clique','chama atenção (ping)'],['<kbd>WASD</kbd>','move o personagem'],['Roda','zoom'],['<kbd>F</kbd>','foca no token'],['Shift + roda','inclina a câmera 3D'],['<kbd>Q</kbd> <kbd>E</kbd>','gira a câmera 3D'],['Shift ao arrastar','inverte o encaixe na grade']);
    $('#dica').innerHTML='<h3>Atalhos</h3><dl>'+L.map(([k,d])=>`<dt>${k.includes('<')?k:'<b style="font-weight:600">'+k+'</b>'}</dt><dd>${d}</dd>`).join('')+'</dl>';
  },
  nav(){
    const n=$('#nav');[['mesa','Mesa'],['mural','Mural'],['ficha','Ficha'],['handouts','Handouts']].forEach(([k,r])=>{n.append(el('button',{'data-v':k,onclick:()=>this.ir(k)},r))});
  },
  ir(v){
    UI.view=v;saveUI();document.body.dataset.view=v;$$('.view').forEach(x=>x.classList.toggle('on',x.id==='v-'+v));$$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
    if(v==='mesa')setTimeout(()=>Mesa.resize(),0);if(v==='ficha')this.fichaView();
    if(v==='ficha'||v==='handouts')$$('.jan').forEach(j=>j.classList.add('fechada'));
    if(v==='mesa')$('#janEditor')?.classList.remove('fechada');
    this.aplicarDock();Bus.emit('selecao');
  },
  mesaUI(){
    const b=$('#mesaTools');
    const g=(cl,...c)=>el('div',{class:'grupo '+cl},...c);
    const ferr=g('so-mestre',...[['mover','Mover'],['regua','Régua'],['circulo','Círculo'],['cone','Cone'],['linha','Linha']].map(([k,r])=>el('button',{class:'btn'+(k==='mover'?' on':''),'data-f':k,onclick:()=>Mesa.setFerr(k)},r)));
    const vista=g('',el('button',{class:'btn',title:'Enquadrar o mapa (C)',onclick:()=>Mesa.centrar()},'Enquadrar'),
      el('button',{class:'btn',title:'Aproximar do token selecionado (F)',onclick:()=>Mesa.focar()},'Focar'),el('span',{class:'sep'}),
      el('button',{class:'btn',title:'Afastar (−)',onclick:()=>Mesa.zoomPor(1/1.35)},'−'),el('button',{class:'btn',title:'Aproximar (+)',onclick:()=>Mesa.zoomPor(1.35)},'+'));
    const grade=g('so-mestre',el('button',{class:'btn'+(UI.snap?' on':''),id:'btnSnap',title:'Encaixar tokens na grade (Shift inverte)',onclick:e=>{UI.snap=!UI.snap;saveUI();e.target.classList.toggle('on',UI.snap);e.target.textContent=UI.snap?'Grade: encaixa':'Grade: livre'}},UI.snap?'Grade: encaixa':'Grade: livre'));
    const mestre=g('so-mestre',el('button',{class:'btn pri',id:'btnToken',title:'Adicionar tokens a partir de imagens',onclick:()=>Tokens.adicionar()},'+ Token'),
      el('button',{class:'btn',id:'btnEditor',onclick:()=>Editor.alternar()},'Editor de mapa'));
    const cam3=g('so-3d',el('span',{class:'dim',style:'padding:0 6px;font:11px var(--f-mono)'},'CÂMERA'),
      el('button',{class:'btn',id:'btnSeg',title:'A câmera acompanha o token (T)',onclick:()=>{M3.seguir=!M3.seguir;this.camBtn()}},'Seguir token'),
      el('button',{class:'btn',title:'Girar para a esquerda (Q)',onclick:()=>{M3.cam.az-=rad(20)}},'⟲'),el('button',{class:'btn',title:'Girar para a direita (E)',onclick:()=>{M3.cam.az+=rad(20)}},'⟳'),
      el('button',{class:'btn',title:'Mais de cima',onclick:()=>{M3.cam.pitch=clamp(M3.cam.pitch+rad(8),rad(15),rad(88))}},'▲'),el('button',{class:'btn',title:'Mais inclinada',onclick:()=>{M3.cam.pitch=clamp(M3.cam.pitch-rad(8),rad(15),rad(88))}},'▼'),
      el('button',{class:'btn',title:'Voltar ao padrão',onclick:()=>{M3.cam.az=0;M3.cam.pitch=rad(58);M3.cam.dist=26;M3.seguir=!ehMestre();this.camBtn();Mesa.centrar()}},'Resetar'));
    cam3.title='Câmera 3D: arraste o chão vazio para mover, Alt+arrasto ou botão do meio também move, Shift+botão direito gira. Roda dá zoom.';
    const ajuda=g('',el('button',{class:'btn',id:'btnAjuda',title:'Atalhos',onclick:()=>{$('#dica').classList.toggle('on');$('#btnAjuda').classList.toggle('on')}},'Atalhos'));
    ajuda.classList.add('fim');
    b.append(ferr,vista,cam3,grade,mestre,ajuda);
  },
  camBtn(){$('#btnSeg')?.classList.toggle('on',!!M3.seguir)},
  hud(){
    const h=$('#hud');if(!h)return;
    const tk=ehMestre()&&UI.sel?tokenDe(UI.sel):null;
    const f=(tk?.jogador&&fichaDe(tk.jogador))||(!ehMestre()?fichaAtiva():null);
    if(!f||!f.id){h.innerHTML='';return}
    const pode=FichaUI.podeEditar(f.id);
    const med=(k,rot,v,max)=>el('div',{class:'med '+k},
      el('div',{class:'rot'},el('span',{},rot),el('span',{},`${v}/${max}`)),
      el('div',{class:'bar'},el('b',{style:`width:${max?clamp(v/max*100,0,100):0}%`}),el('i',{style:`width:${max?clamp(v/max*100,0,100):0}%`})),
      pode?el('div',{class:'ac'},...[[-5,'-5'],[-1,'-1'],[1,'+1'],[5,'+5']].map(([n,l])=>el('button',{class:'btn mini',onclick:()=>Fichas.ajustar(f.id,k,n,ehMestre()?'Mestre':'jogador')},l))):'');
    const estado=f.pv<=0?'Morrendo':f.pv<=f.pvMax/2?'Machucado':'';
    const q=el('div',{class:'quem'},f.foto?el('img',{class:'avatar',src:f.foto,alt:''}):el('div',{class:'avatar'},(f.nome||'?')[0]),el('div',{},el('b',{},f.nome),el('small',{},`${f.classe} · NEX ${f.nex}`,estado?el('em',{},' · '+estado):'')));
    h.innerHTML='';h.append(q,med('pv','PV',f.pv,f.pvMax),med('pe','PE',f.pe,f.peMax),med('san','SAN',f.san,f.sanMax));
  },
  /* ===== painel lateral ===== */
  dock(){
    const d=$('#dock');const abas=[['pers','Personagem'],['ini','Iniciativa'],['chat','Chat'],['mestre','Mestre']];
    if(!Net.mestre)UI.dock='pers';else if(!abas.some(a=>a[0]===UI.dock))UI.dock='chat';
    d.append(el('div',{class:'dtabs',hidden:!Net.mestre},...abas.map(([k,r])=>el('button',{'data-d':k,class:k==='mestre'?'so-mestre':'',onclick:()=>{UI.dock=k;saveUI();this.dockAtualizar('aba')}},r))),
      el('div',{class:'dbody',id:'dk-pers'}),el('div',{class:'dbody',id:'dk-ini'}),
      el('div',{class:'dbody',id:'dk-chat'},el('div',{class:'linha',id:'rolador'},el('input',{type:'text',id:'expr',value:'1d20',placeholder:'2d6+3'}),el('button',{class:'btn on',onclick:()=>this.rolarLivre()},'Rolar'),el('label',{class:'linha dim so-mestre'},el('input',{type:'checkbox',id:'secr'}),'oculta')),
        el('div',{class:'linha rapidos'},...['1d20','1d12','1d10','1d8','1d6','1d4'].map(x=>el('button',{class:'btn mini',onclick:()=>{$('#expr').value=x;this.rolarLivre()}},x))),el('div',{id:'logLista'})),
      el('div',{class:'dbody',id:'dk-mestre'},el('div',{id:'pMestre'})));
    d.querySelector('#expr').addEventListener('keydown',e=>{if(e.key==='Enter')this.rolarLivre()});
  },
  dockAtualizar(t){
    const d=$('#dock');if(!d)return;
    if(!Net.mestre&&UI.dock!=='pers')UI.dock='pers';
    $$('.dtabs button',d).forEach(b=>b.classList.toggle('on',b.dataset.d===UI.dock));
    $$('.dbody',d).forEach(b=>b.classList.toggle('on',b.id==='dk-'+UI.dock));
    if(UI.dock==='pers')this.dockPers();
    if(UI.dock==='ini')this.dockIni();
  },
  idPers(){if(!ehMestre())return Fichas.ativoId()||Fichas.minhas()[0]?.id||'';const tk=UI.sel?tokenDe(UI.sel):null;return(tk?.jogador&&String(tk.jogador))||UI.verFicha||Fichas.ativoId()||Fichas.lista()[0]?.id||''},
  dockPers(){
    const b=$('#dk-pers');if(b.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))return;
    b.innerHTML='';const lista=ehMestre()?Fichas.lista():Fichas.minhas();const id=this.idPers();
    if(lista.length>1){const s=el('select',{class:'selp'},...lista.map(f=>el('option',{value:f.id,selected:f.id===id},f.nome)));s.onchange=()=>{UI.verFicha=s.value;if(!ehMestre())UI.ativo=s.value;saveUI();this.dockAtualizar('p')};b.append(s)}
    const c=el('div',{class:'ficha'});b.append(c);FichaUI.montar(c,id,{compacta:true});
  },
  dockIni(){
    const b=$('#dk-ini');b.innerHTML='';const I=S.ini,m=ehMestre();
    const minha=Fichas.minhas()[0];
    const topo=el('div',{class:'linha'},el('b',{class:'rod'},I.ativa?`Rodada ${I.rodada}`:'Fora de combate'),el('span',{class:'grow'}));
    if(m){topo.append(...(I.ativa?[el('button',{class:'btn on',onclick:()=>Ini.proximo()},'Próximo turno'),el('button',{class:'btn',onclick:()=>Ini.encerrar()},'Encerrar')]:[el('button',{class:'btn on',onclick:()=>Ini.iniciar()},'Iniciar combate')]))}
    b.append(topo);
    const acoes=el('div',{class:'linha'});
    if(minha||m){for(const f of(m?[]:Fichas.minhas()))acoes.append(el('button',{class:'btn mini',onclick:()=>Ini.rolarFicha(f.id)},`Rolar iniciativa: ${f.nome.split(' ')[0]}`))}
    if(m)acoes.append(el('button',{class:'btn mini',onclick:()=>{Fichas.lista().forEach(f=>Ini.rolarFicha(f.id))}},'Rolar agentes'),el('button',{class:'btn mini',onclick:()=>Ini.rolarNpcs()},'Rolar NPCs'),el('button',{class:'btn mini perigo',onclick:()=>Ini.limpar()},'Limpar'));
    b.append(acoes);
    if(!I.lista.length)b.append(el('div',{class:'vazio'},el('b',{},'Ninguém na ordem'),el('small',{},m?'Role a iniciativa dos agentes e dos NPCs para começar.':'Role sua iniciativa para entrar na ordem.')));
    I.lista.forEach((e,i)=>{
      const f=e.fichaId&&Fichas.pegar(e.fichaId);
      b.append(el('div',{class:'ini'+(I.ativa&&i===I.turno?' vez':'')+(e.tipo==='ameaca'?' ameaca':'')},
        el('span',{class:'v'},m?el('input',{type:'number',value:e.valor,onchange:ev=>{e.valor=+ev.target.value||0;Ini.ordenar();commit('ini')}}):String(e.valor)),
        el('span',{class:'n'},e.nome,f?el('small',{},` PV ${f.pv}/${f.pvMax}`):''),
        e.tokenId?el('button',{class:'btn mini',title:'Selecionar no mapa',onclick:()=>{UI.sel=e.tokenId;Bus.emit('selecao');App.ir('mesa');Mesa.focar()}},'Ver'):'',
        m?el('button',{class:'btn mini perigo',onclick:()=>Ini.remover(e.id)},'×'):''));
    });
  },
  ordem(){
    const o=$('#ordemIni');if(!o)return;const I=S.ini;
    if(!I.ativa||!I.lista.length){o.innerHTML='';o.classList.remove('on');return}
    o.classList.add('on');o.innerHTML=`<b>R${I.rodada}</b>`+I.lista.map((e,i)=>`<span class="${i===I.turno?'vez':''}">${esc(e.nome.split(' ')[0])}<small>${e.valor}</small></span>`).join('');
  },
  painelMestre(){
    const p=$('#pMestre');if(!p)return;p.innerHTML='';const C=S.cena,A=C.ambiente;
    const tk=UI.sel?tokenDe(UI.sel):null;
    const sec=(t,...c)=>el('section',{class:'sec'},el('h4',{},t),...c);
    const cheio=(opts,atual,fn)=>el('div',{class:'seg cheio'},...opts.map(([k,r])=>el('button',{class:'btn'+(atual===k?' on':''),onclick:()=>fn(k)},r)));
    const sl=(rot,dica,v,fn)=>{const out=el('output',{},Math.round(v*100)+'%');const i=el('input',{type:'range',min:0,max:1,step:.01,value:v});i.oninput=()=>{out.textContent=Math.round(+i.value*100)+'%';fn(+i.value)};return el('label',{class:'sl'},el('span',{class:'t'},el('b',{},rot),out),i,el('small',{},dica))};
    const grade=(...b)=>el('div',{class:'grade2'},...b);
    const B=(r,fn,c='')=>el('button',{class:'btn '+c,onclick:fn},r);
    p.append(
      sec('Visão da mesa',cheio([['auto','Visão do Mestre'],['jogador','Como jogador']],UI.ver,k=>{UI.ver=k;saveUI();this.painelMestre();Mural.render();Bus.emit('change','cena')})),
      sec('Período do dia',cheio([['dia','Dia'],['tarde','Tarde'],['noite','Noite']],Luz.periodo(),k=>{C.ambiente.periodo=k;commit('cena');this.painelMestre()}),el('small',{class:'dim'},'Dia e tarde: os jogadores veem o mapa todo. Noite: só o que as lanternas iluminam.')),
      sec('Modo da cena',cheio([['2d','2D'],['3d','3D']],C.modo,m=>{C.modo=m;UI.modoLocal=null;commit('cena')})),
      sec('Atmosfera',
        sl('Medo','Distorce a imagem e escurece a mesa',A.medo||0,v=>{A.medo=v;commit('cena',{local:false})}),
        sl('Perigo','Faz as lanternas piscarem',A.perigo||0,v=>{A.perigo=v;commit('cena')}),
        el('button',{class:'btn medo',onclick:()=>FX.cenaDeMedo(8)},el('b',{},'Disparar cena de medo'),el('small',{},'8 segundos de interferência'))),
      sec('Token selecionado',tk?el('div',{class:'tkcard'},
        el('div',{class:'tkcab'},el('div',{class:'avatar',style:`background:${tk.cor||'#ECE8E1'}`},(tk.nome||'?')[0]),el('div',{},el('b',{},tk.nome),el('small',{},tk.luz?(PRESETS[tk.luz]?.nome||'Lanterna')+(tk.ligada?' · ligada':' · apagada'):'sem lanterna'))),
        el('label',{class:'f'},'Tipo de luz',(()=>{const s=el('select',{},el('option',{value:'off',selected:!tk.luz},'Sem luz'),...Object.entries(PRESETS).map(([k,v])=>el('option',{value:k,selected:tk.luz===k},v.nome)));s.onchange=()=>{tk.luz=s.value==='off'?null:s.value;if(tk.luz&&tk.ligada===undefined)tk.ligada=true;commit('cena')};return s})()),
        sl('Bateria','Acaba com o uso da lanterna',tk.bateria??1,v=>{tk.bateria=v;commit('cena')}),
        grade(B(tk.ligada?'Desligar luz':'Ligar luz',()=>Mesa.alternarLuz(tk),tk.ligada?'on':''),B('Vento: apagar',()=>{tk.ligada=false;toast('Vento apagou a luz.');commit('cena')}))
      ):el('div',{class:'vazio'},el('b',{},'Nenhum token selecionado'),el('small',{},'Clique num token no mapa para ajustar luz e bateria.'))),
      sec('Agentes da campanha',grade(B('Trazer agentes para a cena',()=>this.trazerAgentes(),'on'),B('Sincronizar tudo',()=>{Sync.gravarTudo();toast('Mesa reenviada a todos.')}))),
      tk?sec('Status do token',...(tk.jogador?[el('small',{class:'dim'},'PV, SAN e PE deste agente vêm da ficha do site.')]:[el('div',{class:'linha'},el('label',{class:'linha dim'},'PV',el('input',{type:'number',value:tk.pv??'',style:'width:60px',onchange:e=>{tk.pv=+e.target.value;commit('cena')}})),el('label',{class:'linha dim'},'máx',el('input',{type:'number',value:tk.pvMax??'',style:'width:60px',onchange:e=>{tk.pvMax=+e.target.value;if(tk.pv==null)tk.pv=tk.pvMax;commit('cena')}})))]),
        el('div',{class:'cond'},...CONDICOES.map(([n,cor,,desc])=>el('button',{class:'cchip'+((tk.cond||[]).includes(n)?' on':''),style:`--c:${cor}`,title:desc,onclick:()=>{tk.cond=tk.cond||[];const i=tk.cond.indexOf(n);i>=0?tk.cond.splice(i,1):tk.cond.push(n);commit('cena');this.painelMestre()}},n)))):'',
      sec('Memória do mapa',grade(B('Resetar',()=>Luz.resetar()),B('Revelar tudo',()=>Luz.revelarTudo()),B('Apagar área',()=>{const t=Mesa.controlado();t&&Luz.apagarArea(t.x,t.y,5)}))),
      sec('Portas',grade(B('Abrir todas',()=>{C.portas.forEach(p=>p.aberta=true);Luz.invalidar();commit('cena')}),B('Fechar todas',()=>{C.portas.forEach(p=>p.aberta=false);Luz.invalidar();commit('cena')}))),
      el('span')
    );
  },
  /* ===== resultado de rolagem ===== */
  pop(ev){
    if(ev.secreta&&!ehMestre()){toast((ev.quem||'Alguém')+': testando…',1400);return}
    const t=el('div',{class:'toast rolagemPop'});$('#toasts').append(t);
    t.innerHTML=`<div class="mono dim">${esc(ev.quem||'')} · ${esc(ev.rotulo)}</div><div>${(ev.dados||[]).map(d=>`<span class="dado ${d===ev.usado?'usado':''}">${d}</span>`).join('')}</div><span class="tot">${ev.total}</span>${ev.crit==='critico'?' <b class="aviso">CRÍTICO</b>':ev.crit==='falha'?' <b class="aviso">FALHA</b>':''}`;
    FX.bip(ev.crit==='critico'?1400:700,.1,.06);setTimeout(()=>t.remove(),4200);
  },
  rolarLivre(){
    const txt=$('#expr').value;const secreta=!!$('#secr')?.checked&&ehMestre();
    const f=ehMestre()?null:fichaAtiva();
    Fichas.rolarLivre(f?.nome||'Mestre',txt,secreta);
  },
  log(){
    const l=$('#logLista');if(!l)return;l.innerHTML='';
    for(const e of S.log.slice(0,80)){
      if(e.tipo==='roll')l.insertAdjacentHTML('beforeend',renderRolagemHTML(e,ehMestre()));
      else l.insertAdjacentHTML('beforeend',`<div class="ev ${e.tipo==='dano'?'dano':e.tipo==='rev'?'rev':''}"><div class="h">${tsHora(e.t)}</div>${esc(e.txt||'')}</div>`);
    }
  },
  fichaView(){
    const v=$('#v-ficha');if(!v)return;const foco=v.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName);if(foco)return;
    v.innerHTML='';const lista=ehMestre()?Fichas.lista():Fichas.minhas();const id=this.idPers();
    const topo=el('div',{class:'linha ftopo'},el('h2',{},'Ficha do agente'));
    if(lista.length>1){const s=el('select',{},...lista.map(f=>el('option',{value:f.id,selected:f.id===id},f.nome)));s.onchange=()=>{UI.verFicha=s.value;if(!ehMestre())UI.ativo=s.value;saveUI();this.fichaView()};topo.append(s)}
    const c=el('div',{class:'ficha full'});v.append(topo,c);FichaUI.montar(c,id,{compacta:false});
  },
  /* ===== trazer agentes da campanha para a cena ===== */
  async trazerAgentes(){
    const C=S.cena;let n=0;const cx=C.largura/2,cy=C.altura/2;
    for(const f of Fichas.lista()){
      if(C.tokens.some(t=>t.jogador&&String(t.jogador)===f.id))continue;
      const tk={id:uid('t'),nome:f.nome.split(' ')[0],tipo:'jogador',jogador:f.id,x:cx+n*C.grade*1.5,y:cy,rot:0,cor:'#c9a24a',visual:'mini',estilo:'circulo',tam:1,luz:'mao',ligada:false,bateria:1};
      if(f.foto){try{const a=await Assets.deUrl(f.foto);if(a)tk.img=a.id}catch(e){}}
      C.tokens.push(tk);n++;
    }
    commit('cena');toast(n?`${n} agente(s) colocados na mesa.`:'Todos os agentes já estão nesta cena.');
  }
};
function validarFicha(){return[]}
let _ini=false;const _go=()=>{if(_ini)return;_ini=true;App.boot()};
if(document.readyState==='loading')addEventListener('DOMContentLoaded',_go);else _go();
