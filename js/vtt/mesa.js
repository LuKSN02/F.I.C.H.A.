'use strict';
/* Mesa: controlador comum (entrada, movimento, tick de visibilidade) + renderizador 2D. */
const Mesa={
  cam:{x:-1.5,y:-1,z:22},c:null,ctx:null,fog:null,fctx:null,w:0,h:0,dpr:1,escala:1,
  modoAtual:'2d',trocando:false,keys:new Set(),mouse:{sx:0,sy:0,wx:0,wy:0,dentro:false,mov:0},
  ferramenta:'mover',medida:null,arrasto:null,vis:new Map(),tTick:0,tMov:0,movido:false,tBat:0,fpsAmostra:[],tFps:0,
  mira2:false,hover:{},
  init(){
    this.c=$('#c2d');this.ctx=this.c.getContext('2d');this.fog=document.createElement('canvas');this.fctx=this.fog.getContext('2d');
    addEventListener('resize',()=>this.resize());new ResizeObserver(()=>this.resize()).observe($('#stage'));
    const c=this.c;
    c.addEventListener('pointerdown',e=>this.down(e));addEventListener('pointermove',e=>this.move(e));addEventListener('pointerup',e=>this.up(e));
    c.addEventListener('wheel',e=>{e.preventDefault();this.zoom2d(e)},{passive:false});
    c.addEventListener('contextmenu',e=>e.preventDefault());
    addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return;
      if(UI.view!=='mesa')return;const k=e.key.toLowerCase();this.keys.add(k);
      if(k==='c'&&!e.ctrlKey)this.centrar();if(k==='f')this.focar();if(k==='t'&&M3.ok){M3.seguir=!M3.seguir;App.camBtn()}if(k==='+'||k==='=')this.zoomPor(1.25);if(k==='-')this.zoomPor(.8);if(k==='escape'){this.medida=null;this.setFerr('mover')}
      if(k==='l'){const t=this.controlado();t&&this.alternarLuz(t)}
      if(k==='q'&&M3.ok)M3.cam.az-=rad(15);if(k==='e'&&M3.ok)M3.cam.az+=rad(15);
      if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)&&e.target===document.body)e.preventDefault()});
    addEventListener('keyup',e=>this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur',()=>this.keys.clear());
    this.resize();this.centrar(true);
    Luz.carregarMemoria();
    Bus.on('remoto',()=>{Luz.invalidar();this.checarCena()});
    Bus.on('change',t=>{if(t==='cena'||t==='remoto'||t==='remoto-cena'){Luz.invalidar();if(M3.ok){M3.sujo();const g=M3.sigGeom();if(M3._sg!==undefined&&g!==M3._sg)M3.reconstruir();M3._sg=g}}});
    Bus.on('asset',()=>{M3.ok&&M3.sujo()});
    Bus.on('ping',p=>{this.pings.push({...p,t0:performance.now()});FX.bip(880,.08,.05)});
    requestAnimationFrame(t=>this.loop(t));
  },
  modoEf(){return UI.modoLocal||S.cena.modo},
  resize(){
    const s=$('#stage');if(!s)return;this.w=s.clientWidth;this.h=s.clientHeight;
    this.dpr=Math.min(devicePixelRatio||1,1.5)*this.escala;
    this.c.width=this.w*this.dpr|0;this.c.height=this.h*this.dpr|0;this.fog.width=this.c.width;this.fog.height=this.c.height;
    if(M3.ok)M3.resize();
    if(!this.fitted&&this.w>200&&this.h>200){this.fitted=true;this.centrar(true)}
  },
  centrar(inicial){
    const C=S.cena,tk=this.controlado()||C.tokens[0];
    if(inicial){const m=1.5;this.cam.z=Math.min(this.w/(C.largura+m*2),this.h/(C.altura+m*2))||20;
      this.cam.x=-(this.w/this.cam.z-C.largura)/2;this.cam.y=-(this.h/this.cam.z-C.altura)/2;return}
    if(tk){this.cam.x=tk.x-this.w/this.cam.z/2;this.cam.y=tk.y-this.h/this.cam.z/2}
    if(M3.ok){M3.seguir=!ehMestre();if(!tk){M3.cam.tx=C.largura/2;M3.cam.tz=C.altura/2}}
  },
  /* trocou a cena ativa (local ou remota): recarrega memória, câmera e malhas */
  checarCena(){if(Luz.cenaId!==S.cena.id)this.aoMudarCena()},
  aoMudarCena(manterCamera){
    Luz.carregarMemoria();this.vis.clear();UI.sel=null;this.medida=null;
    if(!manterCamera){this.fitted=false;this.resize()}
    if(M3.ok){M3.cam.tx=S.cena.largura/2;M3.cam.tz=S.cena.altura/2;M3.reconstruir()}
    Bus.emit('cenaTrocada');
  },
  /* zoom por botão e aproximação no token */
  zoomPor(f){
    if(this.modoAtual==='3d'&&M3.ok){M3.cam.dist=clamp(M3.cam.dist/f,2,90);return}
    const cx=this.w/2,cy=this.h/2,w=this.s2w(cx,cy);this.cam.z=clamp(this.cam.z*f,4,260);this.cam.x=w.x-cx/this.cam.z;this.cam.y=w.y-cy/this.cam.z;
  },
  focar(){
    const tk=this.controlado()||(UI.sel&&tokenDe(UI.sel));if(!tk){toast('Selecione um token para aproximar.');return}
    if(this.modoAtual==='3d'&&M3.ok){M3.seguir=true;M3.cam.dist=Math.max(3,raioTk(tk)*4+3);M3.cam.pitch=rad(50);return}
    this.cam.z=clamp(Math.min(this.w,this.h)/(raioTk(tk)*7+4),4,260);this.cam.x=tk.x-this.w/this.cam.z/2;this.cam.y=tk.y-this.h/this.cam.z/2;
  },
  setFerr(f){this.ferramenta=f;$$('#mesaTools [data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===f))},
  controlado(){
    if(ehMestre())return UI.sel?tokenDe(UI.sel):null;
    const id=Fichas.ativoId();
    return S.cena.tokens.find(t=>t.jogador&&String(t.jogador)===id)||S.cena.tokens.find(t=>Fichas.ehMeu(t.jogador))||null;
  },
  pode(tk){return ehMestre()||Fichas.ehMeu(tk.jogador)},
  s2w(sx,sy){return{x:this.cam.x+sx/this.cam.z,y:this.cam.y+sy/this.cam.z}},
  mundoDe(e){ // ponto do mundo sob o mouse, em 2D ou 3D
    if(this.modoAtual==='3d'&&M3.ok){const p=M3.ponto(e,0);return p?{x:p.x,y:p.z}:null}
    const r=this.c.getBoundingClientRect();return this.s2w(e.clientX-r.left,e.clientY-r.top);
  },
  tokenVisivel(tk){if(verTudo())return true;if(tk.tipo==='jogador')return true;return(this.vis.get(tk.id)||0)>.02},
  pick(wx,wy){
    let m=null,rm=1e9;
    for(const tk of S.cena.tokens){if(!this.tokenVisivel(tk))continue;const r=Math.max(.4,raioTk(tk));if(Math.hypot(tk.x-wx,tk.y-wy)<=r&&r<rm){rm=r;m=tk}}
    return m;
  },
  /* porta mais próxima do ponto (distância até o segmento) */
  portaEm(wx,wy,tol=.55){
    let melhor=null,dm=tol;
    for(const p of S.cena.portas){const sx=p.x2-p.x1,sy=p.y2-p.y1,l2=sx*sx+sy*sy||1;let t=clamp(((wx-p.x1)*sx+(wy-p.y1)*sy)/l2,0,1);
      let d=Math.hypot(wx-(p.x1+sx*t),wy-(p.y1+sy*t));
      if(p.aberta){ // folha aberta: segmento perpendicular a partir da dobradiça
        const L=Math.sqrt(l2),ex=p.x1-sy/L*L,ey=p.y1+sx/L*L;const ox=ex-p.x1,oy=ey-p.y1,o2=ox*ox+oy*oy||1;const u=clamp(((wx-p.x1)*ox+(wy-p.y1)*oy)/o2,0,1);
        d=Math.min(d,Math.hypot(wx-(p.x1+ox*u),wy-(p.y1+oy*u)))}
      if(d<dm){dm=d;melhor=p}}
    return melhor;
  },
  alternarPorta(p,trava){
    if(ehMestre()&&trava){p.trancada=!p.trancada;if(p.trancada)p.aberta=false;toast(p.trancada?'Porta trancada.':'Porta destrancada.');}
    else if(p.trancada&&!ehMestre()){toast('Está trancada.');FX.bip(180,.08,.06);return}
    else{p.aberta=!p.aberta;if(p.trancada&&p.aberta)p.trancada=false}
    Luz.invalidar();FX.bip(p.aberta?520:300,.07,.06);logEv({tipo:'sys',txt:`Porta ${p.trancada?'trancada':p.aberta?'aberta':'fechada'}.`});commit('cena');
  },
  alternarLuz(tk){
    if(!tk.luz){if(tk.tipo!=='jogador')return;tk.luz='mao'}
    tk.ligada=!tk.ligada;if(tk.ligada&&(tk.bateria??1)<=0)tk.bateria=.25;
    FX.bip(tk.ligada?980:520,.05,.05);commit('cena');
  },
  tocaLuz(tk){return tk.luz&&(this.pode(tk))},
  /* ----- entrada (2D usa coordenadas de tela; 3D chama com o ponto no chão) ----- */
  down(e){
    FX.bip(1200,.02,.02);
    const r=this.c.getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top,w=this.s2w(sx,sy);
    if(e.altKey&&e.button===0){Sync.ping(w.x,w.y,getComputedStyle(document.documentElement).getPropertyValue('--tema-primary-light').trim()||'#7ab3f5');return}
    this.aoPressionar(e,sx,sy,w.x,w.y);
  },
  alcaTam(tk){const r=raioTk(tk),k=Math.SQRT1_2;return{x:tk.x+r*k,y:tk.y+r*k}},
  aoPressionar(e,sx,sy,wx,wy){
    if(Editor.ativo&&Editor.down(e,wx,wy))return;
    if(e.button===1||e.altKey||e.code==='Space'){this.arrasto={tipo:'pan',sx,sy,cx:this.cam.x,cy:this.cam.y};return}
    if(e.button===2){ // botão direito: liga a lanterna e deixa o feixe seguir o mouse enquanto segurado
      let tk=this.controlado();const sob=this.pick(wx,wy);
      if(ehMestre()&&sob){UI.sel=sob.id;tk=sob;Bus.emit('selecao')}
      if(tk&&tk.luz&&this.pode(tk)){if(!tk.ligada){tk.ligada=true;FX.bip(980,.05,.05)}this.mira2=true;this.arrasto={tipo:'mira'};commit('cena')}
      else if(tk&&tk.tipo==='jogador'&&this.pode(tk)){this.alternarLuz(tk);this.mira2=true;this.arrasto={tipo:'mira'}}
      else if(!tk||!tk.luz)toast('Este token não tem lanterna.',1400);
      return}
    if(this.ferramenta!=='mover'){this.medida={a:{x:wx,y:wy},b:{x:wx,y:wy},tipo:this.ferramenta};this.arrasto={tipo:'medir'};return}
    const sel=UI.sel&&tokenDe(UI.sel);
    if(sel&&ehMestre()&&this.modoAtual==='2d'){const h=this.alcaTam(sel);if(Math.hypot(h.x-wx,h.y-wy)<Math.max(.3,10/this.cam.z)){this.arrasto={tipo:'tam',id:sel.id};return}}
    const tk=this.pick(wx,wy);
    if(tk){UI.sel=tk.id;Bus.emit('selecao');if(this.pode(tk)){this.arrasto={tipo:'token',id:tk.id,ox:tk.x-wx,oy:tk.y-wy,x0:wx,y0:wy,moveu:false,t0:performance.now()}}return}
    const p=this.portaEm(wx,wy);
    if(p){this.alternarPorta(p,e.shiftKey);return}
    if(ehMestre()&&!e.shiftKey){UI.sel=null;Bus.emit('selecao')}
    this.arrasto={tipo:'pan',sx,sy,cx:this.cam.x,cy:this.cam.y};
  },
  move(e){
    const r=this.c.getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top;
    this.mouse.sx=sx;this.mouse.sy=sy;this.mouse.dentro=sx>=0&&sy>=0&&sx<=r.width&&sy<=r.height;
    if(this.modoEf()!=='2d')return;
    const w=this.s2w(sx,sy);this.aoMover(e,sx,sy,w.x,w.y);
    if(!this.arrasto&&this.mouse.dentro){ // cursor interativo
      const t=this.pick(w.x,w.y),p=t?null:this.portaEm(w.x,w.y);this.hover={tk:t,porta:p};
      this.c.style.cursor=Editor.ativo?'crosshair':(t||p)?'pointer':'default';
    }
  },
  aoMover(e,sx,sy,wx,wy){
    this.mouse.wx=wx;this.mouse.wy=wy;this.mouse.mov=performance.now();
    if(Editor.ativo&&Editor.move(e,wx,wy,sx,sy))return;
    const a=this.arrasto;if(!a)return;
    if(a.tipo==='pan'&&this.modoEf()==='2d'){this.cam.x=a.cx-(sx-a.sx)/this.cam.z;this.cam.y=a.cy-(sy-a.sy)/this.cam.z}
    else if(a.tipo==='token'){const tk=tokenDe(a.id);if(!tk)return;
      if(!a.moveu&&Math.hypot(wx-a.x0,wy-a.y0)<.25)return;a.moveu=true;
      let nx=wx+a.ox,ny=wy+a.oy;if(!!UI.snap!==!!e.shiftKey){[nx,ny]=this.snap(tk,nx,ny)}
      if(ehMestre()&&e.ctrlKey){tk.x=clamp(nx,.3,S.cena.largura-.3);tk.y=clamp(ny,.3,S.cena.altura-.3)}else Luz.deslizar(tk,nx,ny);this.movido=true}
    else if(a.tipo==='tam'){const tk=tokenDe(a.id);if(!tk)return;let t=2*Math.hypot(wx-tk.x,wy-tk.y)/S.cena.grade;t=e.shiftKey?t:Math.round(t*2)/2;tk.tam=clamp(t,.5,12);this.movido=true}
    else if(a.tipo==='medir'&&this.medida){this.medida.b={x:wx,y:wy}}
  },
  /* tamanho par encaixa nos cantos da grade; ímpar no centro das casas; menor que 1 em meia casa */
  snap(tk,x,y){const g=S.cena.grade;
    if(tk.tam<1){const h=g/2;return[Math.round(x/h)*h,Math.round(y/h)*h]}
    if(Math.round(tk.tam)%2===0)return[Math.round(x/g)*g,Math.round(y/g)*g];
    return[(Math.floor(x/g)+.5)*g,(Math.floor(y/g)+.5)*g];
  },
  up(){
    const a=this.arrasto;
    if(Editor.ativo&&Editor.up()){this.arrasto=null;return}
    if(a?.tipo==='token'){if(a.moveu)commit('mov');else{const tk=tokenDe(a.id);if(tk&&tk.luz&&this.pode(tk))this.alternarLuz(tk)}}
    if(a?.tipo==='tam')commit('cena');
    if(a?.tipo==='mira'){this.mira2=false;commit('mov')}
    this.arrasto=null;
  },
  zoom2d(e){
    const r=this.c.getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top,w=this.s2w(sx,sy);
    this.cam.z=clamp(this.cam.z*Math.exp(-e.deltaY*.0015),4,260);this.cam.x=w.x-sx/this.cam.z;this.cam.y=w.y-sy/this.cam.z;
  },
  /* ----- laço principal ----- */
  loop(t){
    requestAnimationFrame(t=>this.loop(t));
    if(!this.dt0)this.dt0=t;const dt=Math.min(.1,(t-this.dt0)/1000);this.dt0=t;
    if(UI.view!=='mesa'){FX.frame(t,null);return}
    this.checarCena();
    Luz.atualizar(t/1000,dt);
    this.entradaMovimento(dt);
    if(t-this.tTick>100){this.tTick=t;this.tick(t)}
    if(this.movido&&t-this.tMov>70){this.tMov=t;this.movido=false;commit('mov')}
    const alvo=this.modoEf();document.body.classList.toggle('m3d',this.modoAtual==='3d');
    if(alvo!==this.modoAtual&&!this.trocando)this.trocar(alvo);
    let src=this.c;
    if(this.modoAtual==='2d')this.desenhar2D(t);
    else if(M3.ok){M3.frame(t,dt);src=M3.r.domElement}
    FX.frame(t,src);
    this.fps(t);
  },
  fps(t){
    this.fpsAmostra.push(t);while(this.fpsAmostra.length&&t-this.fpsAmostra[0]>2000)this.fpsAmostra.shift();
    if(t-this.tFps<2000||this.fpsAmostra.length<10)return;this.tFps=t;
    const fps=this.fpsAmostra.length/2;
    if(fps<40&&this.escala>.6){this.escala=Math.max(.6,this.escala-.1);this.resize();if(M3.ok)M3.aplicarQualidade()}
    else if(fps>57&&this.escala<1){this.escala=Math.min(1,this.escala+.1);this.resize()}
    if(this.modoAtual==='3d'&&fps<28&&UI.qualidade!=='baixo'&&!UI.qualManual){UI.qualidade='baixo';saveUI();M3.aplicarQualidade();toast('Desempenho baixo detectado: perfil Baixo ativado.')}
  },
  trocar(m){
    this.trocando=true;$('#fade').style.opacity=1;
    setTimeout(()=>{
      if(m==='3d'){if(!M3.init()){UI.modoLocal='2d';toast('WebGL indisponível: continuando em 2D.');m='2d'}else{M3.ao3D();}}
      this.modoAtual=m;$('#c2d').style.display=m==='2d'?'block':'none';$('#c3dwrap').style.display=m==='3d'?'block':'none';
      $$('#mesaTools [data-f]').forEach(b=>b.hidden=m==='3d'&&b.dataset.f!=='mover');
      this.resize();$('#btn3d').classList.toggle('on',m==='3d');$('#btn3d').textContent=m==='3d'?'3D ⇄ 2D':'2D ⇄ 3D';
      Bus.emit('modo',m);
      setTimeout(()=>{$('#fade').style.opacity=0;this.trocando=false},40);
    },UI.reduzir?0:230);
  },
  entradaMovimento(dt){
    const tk=this.controlado();if(!tk||!this.keys.size)return;
    const K=this.keys;let fx=0,fy=0;
    const up=K.has('w')||K.has('arrowup'),dn=K.has('s')||K.has('arrowdown'),lf=K.has('a')||K.has('arrowleft'),rt=K.has('d')||K.has('arrowright');
    const v=(K.has('shift')?1.5:4)*dt;
    if(UI.mira==='token'){
      if(lf)tk.rot-=150*dt;if(rt)tk.rot+=150*dt;
      const f=(up?1:0)-(dn?1:0);if(f){Luz.mover(tk,Math.cos(rad(tk.rot))*v*f,Math.sin(rad(tk.rot))*v*f);this.movido=true}
      if(lf||rt)this.movido=true;return;
    }
    fx=(rt?1:0)-(lf?1:0);fy=(dn?1:0)-(up?1:0);if(!fx&&!fy)return;
    const az=this.modoAtual==='3d'&&M3.ok?M3.cam.az:0;
    const cx=Math.cos(az),sx=Math.sin(az);
    const dx=fx*cx+fy*sx,dy=-fx*sx+fy*cx,l=Math.hypot(dx,dy)||1;
    Luz.mover(tk,dx/l*v,dy/l*v);this.movido=true;if(this.modoAtual==='3d')M3.seguir=true;
  },
  /* mira: com o botão direito segurado (padrão), sempre com o mouse, ou girando o token */
  mirar(dt){
    const tk=this.controlado();if(!tk||!tk.luz||!tk.ligada)return;
    const segue=UI.mira==='mouse'||(UI.mira!=='token'&&this.mira2);if(!segue)return;
    if(!this.mira2&&performance.now()-this.mouse.mov>4000)return;
    if(Math.hypot(this.mouse.wx-tk.x,this.mouse.wy-tk.y)<.2)return;
    const alvo=Math.atan2(this.mouse.wy-tk.y,this.mouse.wx-tk.x),atual=rad(tk.rot),d=wrapAng(alvo-atual);
    if(Math.abs(d)>.002){tk.rot=deg(atual+d*(1-Math.exp(-12*dt)));this.movido=true}
  },
  tick(t){
    this.mirar(.1);
    const mud=Luz.atualizarMemoria();
    const agora=performance.now();
    for(const tk of S.cena.tokens){if(tk.tipo==='jogador')continue;
      const lit=Luz.claridade()>=.5||Luz.iluminado(tk);if(lit)this.vis.set(tk.id+'_ate',agora+300);
      const alvo=agora<(this.vis.get(tk.id+'_ate')||0)?1:0;
      const a=this.vis.get(tk.id)||0;this.vis.set(tk.id,a+(alvo-a)*.45);
      tk._lit=lit}
    if(mud&&M3.ok)M3.memTex.needsUpdate=true;
    this.tBat=(this.tBat||0)+1;if(this.tBat%50===0)commit('bat',{local:true});
    this.hudTick?.();
  },
  /* ----- renderização 2D ----- */
  desenhar2D(t){
    if(this.c.width<2||this.c.height<2){this.resize();return}
    const x=this.ctx,z=this.cam.z,d=this.dpr,C=S.cena,mestre=verTudo(),edit=Editor.ativo;
    x.setTransform(1,0,0,1,0,0);x.fillStyle='#050507';x.fillRect(0,0,this.c.width,this.c.height);
    const M=()=>x.setTransform(z*d,0,0,z*d,-this.cam.x*z*d,-this.cam.y*z*d);M();
    x.fillStyle=C.cor||'#14141a';x.fillRect(0,0,C.largura,C.altura);
    // mapa importado + camada de pintura
    const bg=C.img?Assets.pegar(C.img):null;
    if(bg){x.globalAlpha=C.imgOp??1;x.drawImage(bg,C.imgX||0,C.imgY||0,C.imgW||C.largura,C.imgH||C.altura);x.globalAlpha=1}
    const pc=Editor.camadaPintura(C,false);if(pc)x.drawImage(pc,0,0,C.largura,C.altura);
    // grade
    x.strokeStyle=bg?'rgba(255,255,255,.10)':'rgba(255,255,255,.05)';x.lineWidth=1/z;x.beginPath();
    for(let g=0;g<=C.largura+.001;g+=C.grade){x.moveTo(g,0);x.lineTo(g,C.altura)}for(let g=0;g<=C.altura+.001;g+=C.grade){x.moveTo(0,g);x.lineTo(C.largura,g)}x.stroke();
    x.strokeStyle='rgba(255,255,255,.18)';x.strokeRect(0,0,C.largura,C.altura);
    for(const p of C.props){x.fillStyle=p.cor;x.globalAlpha=p.occl?1:.85;x.fillRect(p.x-p.w/2,p.y-p.h/2,p.w,p.h);x.globalAlpha=1;x.strokeStyle='rgba(0,0,0,.6)';x.lineWidth=.05;x.strokeRect(p.x-p.w/2,p.y-p.h/2,p.w,p.h)}
    // paredes: mapas com arte só mostram o traçado ao Mestre (ou no editor)
    if(!bg||(mestre||edit)){x.lineCap='round';x.strokeStyle=bg?'rgba(120,160,255,.55)':'#4d4d5a';x.lineWidth=bg?.1:.24;x.beginPath();for(const s of C.paredes){x.moveTo(s[0],s[1]);x.lineTo(s[2],s[3])}x.stroke()}
    this.desenharPortas(x,C,t);
    const cl=Luz.claridade();
    if(!edit&&cl<1)this.desenharNevoa((mestre?.5:1)*(1-cl));
    if(!edit&&cl>0){x.save();x.globalCompositeOperation='multiply';x.fillStyle=cl>=1?'rgb(255,252,244)':'rgb(255,214,168)';x.globalAlpha=cl>=1?.0:.55;x.fillRect(0,0,C.largura,C.altura);x.restore()}
    M();
    // tokens: maiores primeiro, para os pequenos ficarem por cima
    const lista=[...C.tokens].sort((a,b)=>b.tam-a.tam);
    for(const tk of lista){
      const a=mestre?1:(tk.tipo==='jogador'?1:Math.min(1,this.vis.get(tk.id)||0));if(a<.02)continue;
      this.desenharToken(x,tk,a*(mestre&&tk.tipo!=='jogador'&&!tk._lit&&!edit?.55:1),t,z);
    }
    if(this.medida)this.desenharMedida();
    if(!edit)this.brilho();
    M();
    this.desenharContornosMestre();
    this.desenharPings(x,t);
    if(edit)Editor.desenhar(x,z);
  },
  desenharPortas(x,C,t){
    for(const p of C.portas){
      const dx=p.x2-p.x1,dy=p.y2-p.y1,L=Math.hypot(dx,dy)||1,hov=this.hover.porta===p&&!Editor.ativo;
      x.lineCap='round';
      if(p.aberta){ // folha aberta 90° a partir da dobradiça + arco do giro
        const nx=-dy,ny=dx;
        if(verTudo()){x.beginPath();x.moveTo(p.x1,p.y1);x.lineTo(p.x2,p.y2);x.strokeStyle='rgba(162,105,43,.35)';x.lineWidth=.07;x.setLineDash([.12,.16]);x.stroke();x.setLineDash([])}
        if(verTudo()){x.beginPath();x.arc(p.x1,p.y1,L,Math.atan2(dy,dx),Math.atan2(ny,nx),false);x.strokeStyle='rgba(162,105,43,.25)';x.lineWidth=.04;x.stroke()}
        x.beginPath();x.moveTo(p.x1,p.y1);x.lineTo(p.x1+nx,p.y1+ny);x.strokeStyle=hov?'#ECE8E1':'#9a6c35';x.lineWidth=.16;x.stroke();
      }else{
        x.beginPath();x.moveTo(p.x1,p.y1);x.lineTo(p.x2,p.y2);x.strokeStyle=hov?'#ECE8E1':'#8a5a22';x.lineWidth=.3;x.stroke();
        x.beginPath();x.moveTo(p.x1,p.y1);x.lineTo(p.x2,p.y2);x.strokeStyle='#c78a3d';x.lineWidth=.12;x.stroke();
        x.beginPath();x.arc(p.x2-dx/L*.3,p.y2-dy/L*.3,.07,0,7);x.fillStyle='#f0d9a8';x.fill();
      }
      if(p.trancada){const mx=(p.x1+p.x2)/2,my=(p.y1+p.y2)/2;x.fillStyle='#B3121B';x.fillRect(mx-.16,my-.12,.32,.24);x.strokeStyle='#000';x.lineWidth=.03;x.strokeRect(mx-.16,my-.12,.32,.24)}
    }
  },
  caminhoToken(x,tk,r){
    if(tk.estilo==='hex'){x.beginPath();for(let i=0;i<6;i++){const a=Math.PI/6+i*Math.PI/3;i?x.lineTo(tk.x+Math.cos(a)*r,tk.y+Math.sin(a)*r):x.moveTo(tk.x+Math.cos(a)*r,tk.y+Math.sin(a)*r)}x.closePath()}
    else{x.beginPath();x.arc(tk.x,tk.y,r,0,7)}
  },
  desenharToken(x,tk,a,t,z){
    const r=raioTk(tk),sel=UI.sel===tk.id,img=tk.img?Assets.pegar(tk.img):null,mestre=verTudo();
    x.save();x.globalAlpha=a;
    if(tk.estilo==='livre'&&img){
      const s=r*2,ar=img.naturalWidth/img.naturalHeight,w=ar>=1?s:s*ar,h=ar>=1?s/ar:s;
      x.save();x.translate(tk.x,tk.y);if(tk.girar)x.rotate(rad(tk.rot)+Math.PI/2);
      x.shadowColor='rgba(0,0,0,.7)';x.shadowBlur=.25*z;x.drawImage(img,-w/2,-h/2,w,h);x.restore();
      if(sel){x.beginPath();x.arc(tk.x,tk.y,r,0,7);x.strokeStyle='#ECE8E1';x.lineWidth=.06;x.setLineDash([.2,.15]);x.stroke();x.setLineDash([])}
    }else{
      this.caminhoToken(x,tk,r);x.fillStyle='#0b0b0e';x.fill();
      if(img){x.save();this.caminhoToken(x,tk,r);x.clip();const ar=img.naturalWidth/img.naturalHeight,s=r*2;let w=s,h=s;if(ar>1)w=s*ar;else h=s/ar;x.drawImage(img,tk.x-w/2,tk.y-h/2,w,h);x.restore()}
      else{this.caminhoToken(x,tk,r*.92);x.fillStyle=tk.cor;x.fill();x.fillStyle='#000';x.font=`bold ${r*1.1}px Big Shoulders Display,Oswald,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(tk.nome[0]||'?',tk.x,tk.y+r*.06)}
      const pulso=tk.paranormal&&mestre?.6+.4*Math.sin(t/300):1;
      this.caminhoToken(x,tk,r);x.lineWidth=Math.max(.06,r*.09);
      x.strokeStyle=sel?'#ECE8E1':(tk.tipo==='ameaca'?`rgba(255,70,85,${pulso})`:(img?(tk.estilo==='hex'?'#C9A24A':tk.cor):'#000'));x.stroke();
    }
    // lanterna: brilho ao redor quando ligada, ícone quando desligada
    if(tk.luz){const on=tk.ligada&&(tk.bateria??1)>0;
      if(on){this.caminhoToken(x,tk,r*1.12);x.strokeStyle='rgba(255,226,150,.65)';x.lineWidth=.07;x.stroke();
        if(PRESETS[tk.luz]?.tipo==='spot'){const L=r+.35;x.beginPath();x.moveTo(tk.x+Math.cos(rad(tk.rot))*r,tk.y+Math.sin(rad(tk.rot))*r);x.lineTo(tk.x+Math.cos(rad(tk.rot))*L,tk.y+Math.sin(rad(tk.rot))*L);x.strokeStyle='#ffe9a8';x.lineWidth=.12;x.stroke()}}
      else{x.beginPath();x.arc(tk.x+r*.8,tk.y-r*.8,.16,0,7);x.fillStyle='#222';x.fill();x.strokeStyle='#777';x.lineWidth=.03;x.stroke()}}
    this.desenharStatus(x,tk,r,mestre,t);
    // nome
    x.globalAlpha=a;x.font='600 .36px Barlow,sans-serif';x.textAlign='center';x.textBaseline='middle';
    const nome=tk.nome,wN=Math.min(r*2+1.4,x.measureText(nome).width+.5);x.fillStyle='rgba(10,16,23,.82)';x.beginPath();x.roundRect?x.roundRect(tk.x-wN/2,tk.y+r+.1,wN,.5,.12):x.rect(tk.x-wN/2,tk.y+r+.1,wN,.5);x.fill();x.fillStyle='#ECE8E1';x.fillText(nome,tk.x,tk.y+r+.36);
    // alça de tamanho (token selecionado)
    if(sel&&ehMestre()&&this.pode(tk)){const h=this.alcaTam(tk),s=Math.max(.2,9/z);x.fillStyle='#FF4655';x.fillRect(h.x-s/2,h.y-s/2,s,s);x.strokeStyle='#fff';x.lineWidth=1/z;x.strokeRect(h.x-s/2,h.y-s/2,s,s);
      x.fillStyle='#ECE8E1';x.font=`${12/z}px IBM Plex Mono,monospace`;x.textAlign='left';x.fillText(`${(tk.tam*S.cena.grade).toFixed(1)} m`,h.x+s,h.y+s*1.4)}
    x.restore();
  },
  desenharStatus(x,tk,r,mestre,t){
    const f=tk.jogador?Fichas.pegar(tk.jogador):null;
    let pv=null,max=null,san=null,smax=null;
    if(f){pv=f.pv;max=f.pvMax;san=f.san;smax=f.sanMax}else if(tk.pvMax&&mestre){pv=tk.pv??tk.pvMax;max=tk.pvMax}
    if(max>0){const w=Math.max(r*1.7,1),h=.13,bx=tk.x-w/2,by=tk.y-r-.28,k=clamp(pv/max,0,1);
      x.fillStyle='rgba(0,0,0,.75)';x.fillRect(bx-.03,by-.03,w+.06,h+.06);
      x.fillStyle=k>.5?'#39d353':k>.25?'#f5a623':'#e84040';x.fillRect(bx,by,w*k,h);
      if(smax>0){const k2=clamp(san/smax,0,1);x.fillStyle='rgba(0,0,0,.75)';x.fillRect(bx-.03,by+h+.03,w+.06,.09);x.fillStyle='#7ab3f5';x.fillRect(bx,by+h+.05,w*k2,.05)}}
    const cs=tk.cond||[];
    if(cs.length&&(mestre||tk.tipo==='jogador')){const d=.2,gap=.06,w=cs.length*(d+gap),y0=tk.y-r-(max>0?.62:.4);
      cs.slice(0,8).forEach((n,i)=>{const ci=condInfo(n);x.beginPath();x.arc(tk.x-w/2+i*(d+gap)+d/2,y0,d/2,0,7);x.fillStyle=ci?ci.cor:'#888';x.fill();x.strokeStyle='#000';x.lineWidth=.03;x.stroke()})}
    if(S.ini?.ativa){const e=S.ini.lista[S.ini.turno];if(e&&e.tokenId===tk.id){const p=.5+.5*Math.sin(t/260);x.beginPath();x.arc(tk.x,tk.y,r*1.22,0,7);x.strokeStyle=`rgba(245,200,66,${.55+.4*p})`;x.lineWidth=.09;x.stroke()}}
  },
  pings:[],
  desenharPings(x,t){
    const C=S.cena;this.pings=this.pings.filter(p=>t-p.t0<2600);
    for(const p of this.pings){if(p.cena&&p.cena!==C.id)continue;const k=(t-p.t0)/2600;
      for(let i=0;i<3;i++){const kk=(k*3-i*.5);if(kk<0||kk>1)continue;x.beginPath();x.arc(p.x,p.y,.3+kk*1.8,0,7);x.strokeStyle=p.cor;x.globalAlpha=1-kk;x.lineWidth=.09;x.stroke()}
      x.globalAlpha=1;x.beginPath();x.arc(p.x,p.y,.14,0,7);x.fillStyle=p.cor;x.fill();
      x.font='600 .34px sans-serif';x.textAlign='center';x.fillStyle='#fff';x.fillText(p.por||'',p.x,p.y-.5)}
  },
  desenharNevoa(forca){
    const f=this.fctx,z=this.cam.z,d=this.dpr;
    f.globalCompositeOperation='source-over';f.setTransform(1,0,0,1,0,0);f.clearRect(0,0,this.fog.width,this.fog.height);
    f.fillStyle='rgba(0,0,0,.985)';f.fillRect(0,0,this.fog.width,this.fog.height);
    f.setTransform(z*d,0,0,z*d,-this.cam.x*z*d,-this.cam.y*z*d);f.globalCompositeOperation='destination-out';
    f.imageSmoothingEnabled=true;f.globalAlpha=.62;f.drawImage(Luz.memCanvas,0,0,S.cena.largura,S.cena.altura);f.globalAlpha=1;
    const segs=Luz.segs();
    for(const L of Luz.fontes){
      f.save();
      const poly=Luz.visPoly(L.ox,L.oy,L.range,segs);
      f.beginPath();poly.forEach((p,i)=>i?f.lineTo(p[0],p[1]):f.moveTo(p[0],p[1]));f.closePath();f.clip();
      if(L.cone){f.beginPath();f.moveTo(L.ox,L.oy);f.arc(L.ox,L.oy,L.range*1.05,L.dir-L.half,L.dir+L.half);f.closePath();f.clip()}
      const g=f.createRadialGradient(L.ox,L.oy,.2,L.ox,L.oy,L.range);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.55,'rgba(0,0,0,.92)');g.addColorStop(1,'rgba(0,0,0,0)');
      f.globalAlpha=clamp(L.f,0,1);f.fillStyle=g;f.fillRect(L.ox-L.range,L.oy-L.range,L.range*2,L.range*2);
      f.restore();
    }
    f.globalCompositeOperation='source-over';f.globalAlpha=1;
    this.ctx.setTransform(1,0,0,1,0,0);this.ctx.globalAlpha=forca;this.ctx.drawImage(this.fog,0,0);this.ctx.globalAlpha=1;
  },
  brilho(){
    const x=this.ctx,z=this.cam.z,d=this.dpr,segs=Luz.segs();x.save();x.globalCompositeOperation='lighter';
    x.setTransform(z*d,0,0,z*d,-this.cam.x*z*d,-this.cam.y*z*d);
    for(const L of Luz.fontes){x.save();const poly=Luz.visPoly(L.ox,L.oy,L.range,segs);
      x.beginPath();poly.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.clip();
      if(L.cone){x.beginPath();x.moveTo(L.ox,L.oy);x.arc(L.ox,L.oy,L.range*1.05,L.dir-L.half,L.dir+L.half);x.closePath();x.clip()}
      const g=x.createRadialGradient(L.ox,L.oy,0,L.ox,L.oy,L.range);const w=L.p.tipo==='point'?'255,170,90':'255,238,200';
      g.addColorStop(0,`rgba(${w},${.16*L.f})`);g.addColorStop(1,`rgba(${w},0)`);x.fillStyle=g;x.fillRect(L.ox-L.range,L.oy-L.range,L.range*2,L.range*2);x.restore()}
    x.restore();
  },
  desenharContornosMestre(){
    if(!verTudo()||Editor.ativo)return;const x=this.ctx,z=this.cam.z,d=this.dpr;
    x.save();x.setTransform(z*d,0,0,z*d,-this.cam.x*z*d,-this.cam.y*z*d);x.strokeStyle='rgba(236,232,225,.35)';x.lineWidth=1/z;x.setLineDash([.3,.3]);
    for(const L of Luz.fontes){x.beginPath();if(L.cone){x.moveTo(L.ox,L.oy);x.arc(L.ox,L.oy,L.range,L.dir-L.half,L.dir+L.half);x.closePath()}else x.arc(L.ox,L.oy,L.range,0,7);x.stroke()}
    x.restore();
  },
  desenharMedida(){
    const x=this.ctx,m=this.medida,z=this.cam.z,d=this.dpr;
    x.save();x.setTransform(z*d,0,0,z*d,-this.cam.x*z*d,-this.cam.y*z*d);
    const dx=m.b.x-m.a.x,dy=m.b.y-m.a.y,L=Math.hypot(dx,dy),ang=Math.atan2(dy,dx),g=S.cena.grade;
    x.strokeStyle='#ECE8E1';x.fillStyle='rgba(236,232,225,.15)';x.lineWidth=2/z;
    if(m.tipo==='circulo'){x.beginPath();x.arc(m.a.x,m.a.y,L,0,7);x.fill();x.stroke()}
    else if(m.tipo==='cone'){x.beginPath();x.moveTo(m.a.x,m.a.y);x.arc(m.a.x,m.a.y,L,ang-.5,ang+.5);x.closePath();x.fill();x.stroke()}
    else if(m.tipo==='linha'){x.beginPath();x.moveTo(m.a.x,m.a.y);x.lineTo(m.a.x+Math.cos(ang)*L,m.a.y+Math.sin(ang)*L);x.lineWidth=g;x.strokeStyle='rgba(236,232,225,.25)';x.stroke();x.lineWidth=2/z;x.strokeStyle='#ECE8E1';x.stroke()}
    else{x.beginPath();x.moveTo(m.a.x,m.a.y);x.lineTo(m.b.x,m.b.y);x.stroke()}
    x.setLineDash([]);x.fillStyle='#000';x.fillRect(m.b.x+.3,m.b.y-.55,3.2,.6);x.fillStyle='#ECE8E1';x.font='.42px IBM Plex Mono,monospace';x.textAlign='left';
    x.fillText(`${(L/g).toFixed(1)} q · ${L.toFixed(1)} m`,m.b.x+.4,m.b.y-.1);x.restore();
  }
};
