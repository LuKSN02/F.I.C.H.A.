'use strict';
/* Editor de mapas: cenas, importação de PNG, paredes, portas, objetos e camada de pintura. */
const PROPS_PRE={mesa:['Mesa','#4a3a2a',.8,false],caixa:['Caixa','#6b5230',1,false],coluna:['Coluna','#3a3a42',3,true],estante:['Estante','#3b4650',2,true],cama:['Cama','#58585f',.6,false],muro:['Muro baixo','#55555e',1.1,true]};
const Editor={
  ativo:false,ferr:'sel',snapOn:true,undo:[],redo:[],camadas:{},pontos:[],prev:null,hover:null,arr:null,modoAnterior:null,
  opt:{cor:'#1a1a22',tam:1.2,op:1,prop:'mesa',alt:.8,occl:false,apagar:false},
  init(){
    this.janela=janela('janEditor','EDITOR DE MAPA',Math.max(8,innerWidth-680),120,el('div',{id:'pEditor'}),true);this.janela.style.display='none';this.janela.style.width='320px';
    addEventListener('keydown',e=>{if(!this.ativo||UI.view!=='mesa'||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
      if(e.key==='Enter'||e.key==='Escape'){this.terminar();e.preventDefault()}
      else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){this.desfazer(e.shiftKey);e.preventDefault()}
      else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){this.desfazer(true);e.preventDefault()}});
    Bus.on('cenaTrocada',()=>this.painel());Bus.on('remoto',()=>{this.ativo&&this.painel()});
    Bus.on('papel',()=>{if(!ehMestre()&&this.ativo)this.alternar(false)});
  },
  alternar(on=!this.ativo){
    if(on&&!ehMestre()){toast('Só o Mestre edita mapas.');return}
    this.ativo=on;this.pontos=[];this.prev=null;this.arr=null;
    $('#btnEditor')?.classList.toggle('on',on);this.janela.style.display=on?'':'none';
    if(on){this.modoAnterior=UI.modoLocal;UI.modoLocal='2d';this.painel()}else{UI.modoLocal=this.modoAnterior;if(S.cena.modo==='3d'||UI.modoLocal==='3d'){M3.ok&&M3.reconstruir()}}
  },
  /* ----- camada de pintura (um canvas por cena, salvo como asset) ----- */
  ppm(C){return Math.min(40,4096/Math.max(C.largura,C.altura))},
  camadaPintura(C,criar){
    let c=this.camadas[C.id];
    if(!c&&!C.pintura&&!criar)return null;
    const W=Math.round(C.largura*this.ppm(C)),H=Math.round(C.altura*this.ppm(C));
    if(!c||c.width!==W||c.height!==H){const n=document.createElement('canvas');n.width=W;n.height=H;if(c)n.getContext('2d').drawImage(c,0,0);c=this.camadas[C.id]=n;
      if(C.pintura&&!n._carregada){n._carregada=true;const im=Assets.pegar(C.pintura,i=>{n.getContext('2d').drawImage(i,0,0,W,H);C._pv=(C._pv||0)+1});if(im){n.getContext('2d').drawImage(im,0,0,W,H)}}}
    return c;
  },
  salvarPintura(){
    clearTimeout(this._tp);this._tp=setTimeout(async()=>{const C=S.cena,c=this.camadas[C.id];if(!c)return;C.pintura=await Assets.canvas(c,C.pintura);C._pv=(C._pv||0)+1;commit('cena')},700);
  },
  /* ----- desfazer (geometria) ----- */
  snap(){const C=S.cena;this.undo.push(JSON.stringify({paredes:C.paredes,portas:C.portas,props:C.props}));if(this.undo.length>60)this.undo.shift();this.redo.length=0},
  desfazer(refazer){
    const de=refazer?this.redo:this.undo,para=refazer?this.undo:this.redo;if(!de.length)return;const C=S.cena;
    para.push(JSON.stringify({paredes:C.paredes,portas:C.portas,props:C.props}));Object.assign(C,JSON.parse(de.pop()));Luz.invalidar();commit('cena');
  },
  mudou(){Luz.invalidar();commit('cena')},
  /* ----- entrada ----- */
  pt(wx,wy,e){
    const C=S.cena;if(!this.snapOn||e?.shiftKey)return{x:wx,y:wy};
    let x=Math.round(wx*2)/2,y=Math.round(wy*2)/2,m=.4;
    for(const s of C.paredes){for(const[px,py]of[[s[0],s[1]],[s[2],s[3]]]){const d=Math.hypot(px-wx,py-wy);if(d<m){m=d;x=px;y=py}}}
    return{x:clamp(x,0,C.largura),y:clamp(y,0,C.altura)};
  },
  down(e,wx,wy){
    if(e.button===2){this.terminar();return true}
    if(e.button!==0||this.ferr==='sel')return false;
    const C=S.cena,p=this.pt(wx,wy,e);
    if(this.ferr==='parede'){
      if(this.pontos.length){const a=this.pontos[this.pontos.length-1];if(Math.hypot(p.x-a.x,p.y-a.y)<.1){this.terminar();return true}
        this.snap();C.paredes.push([a.x,a.y,p.x,p.y]);this.mudou()}
      this.pontos.push(p);return true}
    if(this.ferr==='porta'||this.ferr==='prop'){this.arr={tipo:this.ferr,a:p,b:p};return true}
    if(this.ferr==='borracha'){const alvo=this.achar(wx,wy);if(alvo){this.snap();this.remover(alvo);this.mudou()}return true}
    if(this.ferr==='pincel'){const c=this.camadaPintura(C,true),k=this.ppm(C),x=c.getContext('2d');this.arr={tipo:'pincel',l:{x:wx,y:wy}};this.traco(x,k,wx,wy,wx,wy);return true}
    if(this.ferr==='imagem'&&C.img){this.arr={tipo:'imagem',x0:wx,y0:wy,ix:C.imgX||0,iy:C.imgY||0};return true}
    return true;
  },
  move(e,wx,wy){
    const p=this.pt(wx,wy,e);this.prev=p;this.hover=this.ferr==='borracha'?this.achar(wx,wy):null;this.cursor={x:wx,y:wy};
    const a=this.arr;if(!a)return this.ferr!=='sel';
    if(a.tipo==='porta'||a.tipo==='prop')a.b=p;
    else if(a.tipo==='pincel'){const C=S.cena,k=this.ppm(C);this.traco(this.camadaPintura(C,true).getContext('2d'),k,a.l.x,a.l.y,wx,wy);a.l={x:wx,y:wy}}
    else if(a.tipo==='imagem'){const C=S.cena;C.imgX=a.ix+(wx-a.x0);C.imgY=a.iy+(wy-a.y0)}
    return true;
  },
  up(){
    const a=this.arr;if(!a)return false;this.arr=null;const C=S.cena;
    if(a.tipo==='porta'){const L=Math.hypot(a.b.x-a.a.x,a.b.y-a.a.y);if(L>=.6){this.snap();const p={id:uid('d'),x1:a.a.x,y1:a.a.y,x2:a.b.x,y2:a.b.y,aberta:false,trancada:false};this.cortarParedes(p);C.portas.push(p);this.mudou()}}
    else if(a.tipo==='prop'){const w=Math.abs(a.b.x-a.a.x),h=Math.abs(a.b.y-a.a.y);if(w>=.2&&h>=.2){this.snap();const P=PROPS_PRE[this.opt.prop];C.props.push({id:uid('p'),x:(a.a.x+a.b.x)/2,y:(a.a.y+a.b.y)/2,w,h,alt:+this.opt.alt,cor:this.opt.cor,occl:!!this.opt.occl,tipo:P?P[0]:'objeto'});this.mudou()}}
    else if(a.tipo==='pincel')this.salvarPintura();
    else if(a.tipo==='imagem')commit('cena');
    return true;
  },
  terminar(){this.pontos=[];this.prev=null},
  traco(x,k,x0,y0,x1,y1){
    x.save();x.lineCap=x.lineJoin='round';x.lineWidth=this.opt.tam*k;
    if(this.opt.apagar){x.globalCompositeOperation='destination-out';x.strokeStyle='#000'}else{x.strokeStyle=this.opt.cor;x.globalAlpha=this.opt.op}
    x.beginPath();x.moveTo(x0*k,y0*k);x.lineTo(x1*k+.01,y1*k);x.stroke();x.restore();
  },
  /* porta no meio de uma parede: remove o trecho da parede sob a porta para a luz passar quando abrir */
  cortarParedes(p){
    const C=S.cena,dx=p.x2-p.x1,dy=p.y2-p.y1,L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,novas=[];
    const dist=(x,y)=>Math.abs((x-p.x1)*uy-(y-p.y1)*ux),prj=(x,y)=>(x-p.x1)*ux+(y-p.y1)*uy;
    for(const s of C.paredes){
      if(dist(s[0],s[1])>.2||dist(s[2],s[3])>.2){novas.push(s);continue}
      let a=prj(s[0],s[1]),b=prj(s[2],s[3]),inv=false;if(a>b){[a,b]=[b,a];inv=true}
      if(b<=0||a>=L){novas.push(s);continue}
      const pt=t=>[p.x1+ux*t,p.y1+uy*t];
      if(a<-.01){const q=pt(a),r=pt(0);novas.push([q[0],q[1],r[0],r[1]])}
      if(b>L+.01){const q=pt(L),r=pt(b);novas.push([q[0],q[1],r[0],r[1]])}
    }
    C.paredes=novas;
  },
  achar(wx,wy){
    const C=S.cena;let m=.45,r=null;
    C.paredes.forEach((s,i)=>{const d=this.dseg(wx,wy,s);if(d<m){m=d;r={t:'parede',i}}});
    C.portas.forEach((p,i)=>{const d=this.dseg(wx,wy,[p.x1,p.y1,p.x2,p.y2]);if(d<m){m=d;r={t:'porta',i}}});
    C.props.forEach((p,i)=>{if(Math.abs(wx-p.x)<=p.w/2&&Math.abs(wy-p.y)<=p.h/2){m=0;r={t:'prop',i}}});
    return r;
  },
  dseg(x,y,s){const sx=s[2]-s[0],sy=s[3]-s[1],l2=sx*sx+sy*sy||1,t=clamp(((x-s[0])*sx+(y-s[1])*sy)/l2,0,1);return Math.hypot(x-(s[0]+sx*t),y-(s[1]+sy*t))},
  remover(a){const C=S.cena;({parede:C.paredes,porta:C.portas,prop:C.props})[a.t].splice(a.i,1)},
  /* ----- sobreposição no 2D ----- */
  desenhar(x,z){
    const C=S.cena;x.save();x.lineCap='round';
    // pontos das paredes
    x.fillStyle='rgba(120,200,255,.8)';for(const s of C.paredes){for(const[px,py]of[[s[0],s[1]],[s[2],s[3]]]){x.fillRect(px-3/z,py-3/z,6/z,6/z)}}
    if(this.hover){const h=this.hover;x.strokeStyle='#ff4d57';x.lineWidth=.2;x.beginPath();
      if(h.t==='prop'){const p=C.props[h.i];x.rect(p.x-p.w/2,p.y-p.h/2,p.w,p.h)}else{const s=h.t==='parede'?C.paredes[h.i]:(q=>[q.x1,q.y1,q.x2,q.y2])(C.portas[h.i]);x.moveTo(s[0],s[1]);x.lineTo(s[2],s[3])}x.stroke()}
    x.strokeStyle='#F2C200';x.lineWidth=.14;x.setLineDash([.3,.2]);
    if(this.ferr==='parede'&&this.pontos.length&&this.prev){const a=this.pontos[this.pontos.length-1];x.beginPath();x.moveTo(a.x,a.y);x.lineTo(this.prev.x,this.prev.y);x.stroke()}
    const a=this.arr;
    if(a?.tipo==='porta'){x.setLineDash([]);x.strokeStyle='#c78a3d';x.lineWidth=.3;x.beginPath();x.moveTo(a.a.x,a.a.y);x.lineTo(a.b.x,a.b.y);x.stroke()}
    if(a?.tipo==='prop'){x.strokeStyle=this.opt.cor;x.lineWidth=.1;x.strokeRect(Math.min(a.a.x,a.b.x),Math.min(a.a.y,a.b.y),Math.abs(a.b.x-a.a.x),Math.abs(a.b.y-a.a.y))}
    x.setLineDash([]);
    if(this.prev&&['parede','porta','prop'].includes(this.ferr)){x.fillStyle='#F2C200';x.beginPath();x.arc(this.prev.x,this.prev.y,5/z,0,7);x.fill()}
    if(this.ferr==='pincel'&&this.cursor){x.strokeStyle=this.opt.apagar?'#ff4d57':this.opt.cor;x.lineWidth=1.5/z;x.beginPath();x.arc(this.cursor.x,this.cursor.y,this.opt.tam/2,0,7);x.stroke()}
    x.restore();
  },
  /* ----- cenas ----- */
  trazerJogadores(){
    const C=S.cena;let n=0;
    for(const o of S.cenas){if(o===C)continue;for(const tk of [...o.tokens])if(tk.tipo==='jogador'){o.tokens.splice(o.tokens.indexOf(tk),1);tk.x=C.largura/2+(n%3-1)*C.grade;tk.y=C.altura/2+Math.floor(n/3)*C.grade;C.tokens.push(tk);n++}}
    toast(n?`${n} jogador(es) trazido(s).`:'Nenhum jogador em outras cenas.');commit('cena');
  },
  trocarCena(id){S.cenaId=id;this.undo.length=0;Mesa.aoMudarCena();commit('cena')},
  novaCenaVazia(nome,cols,lin){const c=novaCena(nome||'Nova cena',clamp(cols,4,80),clamp(lin,4,80));S.cenas.push(c);this.trocarCena(c.id);toast('Cena criada. Use as ferramentas para desenhar paredes e portas.')},
  async importarPNG(file,nova=true){
    try{
      toast('Importando imagem…',1500);const a=await Assets.arquivo(file,4096);
      const px=70,g=1.5;let C;
      if(nova){C=novaCena(a.nome,Math.ceil(a.w/px),Math.ceil(a.h/px));C.paredes3d='oculta';S.cenas.push(C)}else{C=S.cena;Assets.apagar(C.img)}
      C.img=a.id;C.imgNat=[a.w,a.h];C.pxCasa=px;C.imgX=0;C.imgY=0;C.imgW=a.w/px*g;C.imgH=a.h/px*g;C.imgOp=1;
      if(nova){C.largura=C.imgW;C.altura=C.imgH}
      if(nova)this.trocarCena(C.id);else{Luz.ajustar();Luz.carregarMemoria();M3.ok&&M3.reconstruir();commit('cena')}
      this.ferr='parede';this.painel();toast('Mapa importado. Ajuste "pixels por casa" e trace paredes e portas por cima.',4000);
    }catch(err){toast('Não consegui ler essa imagem.')}
  },
  ajustarImagem(px){
    const C=S.cena;if(!C.img||!C.imgNat)return;C.pxCasa=px;C.imgW=C.imgNat[0]/px*C.grade;C.imgH=C.imgNat[1]/px*C.grade;
    C.largura=C.imgW+(C.imgX||0);C.altura=C.imgH+(C.imgY||0);Mesa.aoMudarCena(true);commit('cena');
  },
  redimensionar(cols,lin){const C=S.cena;C.largura=clamp(cols,4,120)*C.grade;C.altura=clamp(lin,4,120)*C.grade;Mesa.aoMudarCena(true);commit('cena')},
  /* ----- painel ----- */
  painel(){
    const p=$('#pEditor');if(!p)return;const C=S.cena;p.innerHTML='';
    const B=(txt,fn,cls='')=>el('button',{class:'btn '+cls,onclick:fn},txt);
    const num=(v,min,max,fn,w=56)=>{const i=el('input',{type:'number',value:v,min,max,style:`width:${w}px`});i.onchange=()=>fn(+i.value);return i};
    // cenas
    const sel=el('select',{id:'selCena'},...S.cenas.map(c=>el('option',{value:c.id,selected:c.id===C.id},c.nome)));sel.onchange=()=>this.trocarCena(sel.value);
    const nome=el('input',{type:'text',value:C.nome,style:'flex:1',onchange:e=>{C.nome=e.target.value;commit('cena');this.painel()}});
    const cols=el('input',{type:'number',value:24,min:4,max:80,style:'width:50px'}),lin=el('input',{type:'number',value:16,min:4,max:80,style:'width:50px'});
    const arq=el('input',{type:'file',accept:'image/*',hidden:true,id:'inMapa'});arq.onchange=()=>{if(arq.files[0])this.importarPNG(arq.files[0],true);arq.value=''};
    const arq2=el('input',{type:'file',accept:'image/*',hidden:true,id:'inMapa2'});arq2.onchange=()=>{if(arq2.files[0])this.importarPNG(arq2.files[0],false);arq2.value=''};
    const apagarCena=el('button',{class:'btn mini perigo',disabled:S.cenas.length<2,onclick:e=>{if(e.target.dataset.s){const id=C.id;S.cenas=S.cenas.filter(c=>c.id!==id);S.cenaId=S.cenas[0].id;Mesa.aoMudarCena();commit('cena')}else{e.target.dataset.s=1;e.target.textContent='Confirmar';setTimeout(()=>{e.target.dataset.s='';e.target.textContent='Excluir cena'},3000)}}},'Excluir cena');
    const sec=(t,...c)=>p.append(el('section',{class:'sec'},el('h4',{},t),...c));
    const grade=(...b)=>el('div',{class:'grade2'},...b);
    const Bf=(txt,fn,cls='')=>el('button',{class:'btn '+cls,onclick:fn},txt);
    const tam=el('div',{class:'tamnova'},cols,el('span',{},'×'),lin,el('span',{class:'dim'},'casas'));
    apagarCena.className='btn perigo';
    sec('Cena',sel,nome,
      el('div',{class:'novacena'},Bf('Nova em branco',()=>this.novaCenaVazia('Nova cena',+cols.value,+lin.value)),tam),
      grade(Bf('Importar PNG',()=>arq.click(),'on'),Bf('Trocar imagem',()=>arq2.click()),Bf('Trazer jogadores',()=>this.trazerJogadores())),
      el('small',{class:'nota'},'Trazer jogadores move para esta cena os tokens de jogador que estão em outras.'),apagarCena,arq,arq2);
    // ferramentas
    const F=[['sel','Mover'],['parede','Parede'],['porta','Porta'],['prop','Objeto'],['pincel','Pincel'],['borracha','Apagar'],['imagem','Imagem']];
    const fer=el('div',{class:'ferr'},...F.map(([k,r])=>el('button',{class:'btn'+(this.ferr===k?' on':''),onclick:()=>{this.ferr=k;this.terminar();this.painel()}},r)));
    const dicas={sel:'Arraste tokens e clique em portas normalmente.',parede:'Clique para colocar pontos; Enter, Esc ou botão direito termina. Shift = sem encaixe.',porta:'Arraste ao longo de uma parede. O trecho da parede sob a porta é removido.',prop:'Arraste um retângulo. Objetos "bloqueiam luz" ficam como obstáculo.',pincel:'Pinte direto sobre o mapa (inclusive PNG importado).',borracha:'Clique numa parede, porta ou objeto para apagar.',imagem:'Arraste para mover a imagem do mapa.'};
    const opts=[];
    if(this.ferr==='prop'){
      const ps=el('select',{},...Object.entries(PROPS_PRE).map(([k,v])=>el('option',{value:k,selected:k===this.opt.prop},v[0])));ps.onchange=()=>{const v=PROPS_PRE[ps.value];this.opt.prop=ps.value;this.opt.cor=v[1];this.opt.alt=v[2];this.opt.occl=v[3];this.painel()};
      opts.push(el('div',{class:'linha'},ps,el('label',{class:'linha dim'},'cor',el('input',{type:'color',value:this.opt.cor,oninput:e=>this.opt.cor=e.target.value}))),
        el('div',{class:'linha'},el('label',{class:'linha dim'},'altura (m)',num(this.opt.alt,.1,4,v=>this.opt.alt=v)),el('label',{class:'linha dim'},el('input',{type:'checkbox',checked:this.opt.occl,onchange:e=>this.opt.occl=e.target.checked}),'bloqueia luz')));
    }
    if(this.ferr==='pincel'){
      opts.push(el('div',{class:'linha'},el('label',{class:'linha dim'},'cor',el('input',{type:'color',value:this.opt.cor,oninput:e=>this.opt.cor=e.target.value})),
        el('label',{class:'linha dim'},el('input',{type:'checkbox',checked:this.opt.apagar,onchange:e=>this.opt.apagar=e.target.checked}),'borracha de pintura')),
        el('label',{class:'f'},'Tamanho do pincel (m)',el('input',{type:'range',min:.1,max:6,step:.1,value:this.opt.tam,oninput:e=>this.opt.tam=+e.target.value})),
        el('label',{class:'f'},'Opacidade',el('input',{type:'range',min:.05,max:1,step:.05,value:this.opt.op,oninput:e=>this.opt.op=+e.target.value})),
        el('div',{class:'linha'},B('Limpar pintura',()=>{const c=this.camadaPintura(C,false);if(c){c.getContext('2d').clearRect(0,0,c.width,c.height);this.salvarPintura()}}),el('span',{class:'dim',style:'font-size:11px'},'Dica: pinte por cima para cobrir partes do PNG.')));
    }
    sec('Ferramenta',fer,el('small',{class:'nota'},dicas[this.ferr]),...opts);
    // mapa
    sec('Mapa',
      el('div',{class:'linha'},el('label',{class:'linha dim'},'largura',num(Math.round(C.largura/C.grade),4,120,v=>this.redimensionar(v,Math.round(C.altura/C.grade)))),el('label',{class:'linha dim'},'altura',num(Math.round(C.altura/C.grade),4,120,v=>this.redimensionar(Math.round(C.largura/C.grade),v))),el('span',{class:'dim'},'casas')),
      el('div',{class:'linha'},el('label',{class:'linha dim'},'casa (m)',num(C.grade,.5,5,v=>{const cols=C.largura/C.grade,l=C.altura/C.grade;C.grade=v||1.5;this.redimensionar(cols,l)})),el('label',{class:'linha dim'},'chão',el('input',{type:'color',value:C.cor||'#14141a',oninput:e=>{C.cor=e.target.value},onchange:()=>commit('cena')}))),
      el('div',{class:'linha'},el('span',{class:'dim'},'Paredes no 3D'),el('div',{class:'seg'},...[['caixa','Visíveis'],['oculta','Invisíveis']].map(([k,r])=>el('button',{class:'btn mini'+(C.paredes3d===k?' on':''),onclick:()=>{C.paredes3d=k;M3.ok&&M3.reconstruir();commit('cena');this.painel()}},r)))));
    if(C.img){
      sec('Imagem do mapa',
        el('div',{class:'linha'},el('label',{class:'linha dim'},'pixels por casa',num(C.pxCasa||70,10,400,v=>this.ajustarImagem(v||70),64)),B('Reposicionar',()=>{C.imgX=0;C.imgY=0;commit('cena')}),B('Remover',()=>{Assets.apagar(C.img);delete C.img;commit('cena');this.painel()},'perigo')),
        el('label',{class:'f'},'Opacidade da imagem',el('input',{type:'range',min:.1,max:1,step:.05,value:C.imgOp??1,oninput:e=>{C.imgOp=+e.target.value},onchange:()=>commit('cena')})));
    }
    p.append(el('div',{class:'rodape'},el('div',{class:'grade2'},B('Desfazer',()=>this.desfazer(false)),B('Refazer',()=>this.desfazer(true))),el('div',{class:'grade2'},B('Limpar paredes e portas',e=>{if(e.target.dataset.s){this.snap();C.paredes=[];C.portas=[];this.mudou()}else{e.target.dataset.s=1;e.target.textContent='Confirmar';setTimeout(()=>{e.target.dataset.s='';e.target.textContent='Limpar paredes e portas'},3000)}},'perigo')),B('Sair do editor',()=>this.alternar(false),'on')));
  }
};
