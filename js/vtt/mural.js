'use strict';
/* Mural de pistas: cards em HTML, fios em SVG (Bézier com gravidade), câmera única com transform. */
const COR_FIO={perigo:'#B3121B',temporal:'#3FA9FF',suspeita:'#F2C200',neutro:'#e8e8e8'};
const ESTADOS=['oculta','silhueta','revelada','privada'];
let _foto=null;
function fotoCorredor(){
  if(_foto)return _foto;const W=460,H=540,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#1b2022');g.addColorStop(1,'#0a0c0d');x.fillStyle=g;x.fillRect(0,0,W,H);
  const vx=W*.62,vy=H*.42;x.strokeStyle='#3c4649';x.lineWidth=2;
  for(let i=-6;i<=6;i++){x.beginPath();x.moveTo(vx,vy);x.lineTo(vx+i*120,H);x.stroke()}
  for(let i=0;i<6;i++){const y=vy+Math.pow(i/5,2)*(H-vy);x.beginPath();x.moveTo(0,y);x.lineTo(W,y);x.strokeStyle='#262e30';x.stroke()}
  x.fillStyle='#14191a';[[40,60,90,300],[360,70,70,260]].forEach(r=>x.fillRect(...r));
  x.fillStyle='#9fb0ad33';x.fillRect(vx-26,vy-40,52,80); // luz no fim do corredor
  x.fillStyle='#050606';x.beginPath();x.ellipse(vx,H*.46,26,60,0,0,7);x.fill();x.beginPath();x.arc(vx,H*.34,20,0,7);x.fill(); // silhueta
  x.fillStyle='#5a6b6e55';[[.3,.7],[.34,.76],[.28,.83]].forEach(([a,b])=>{x.beginPath();x.ellipse(a*W,b*H,10,5,.3,0,7);x.fill()});
  const im=x.getImageData(0,0,W,H);for(let i=0;i<im.data.length;i+=4){const n=(Math.random()-.5)*34;im.data[i]+=n;im.data[i+1]+=n;im.data[i+2]+=n}x.putImageData(im,0,0);
  const v=x.createRadialGradient(W/2,H/2,H*.2,W/2,H/2,H*.75);v.addColorStop(0,'#0000');v.addColorStop(1,'#000c');x.fillStyle=v;x.fillRect(0,0,W,H);
  return _foto=c.toDataURL('image/jpeg',.8);
}
const Mural={
  cam:{x:20,y:60,z:.9},root:null,mundo:null,svg:null,sel:new Set(),undo:[],redo:[],arr:null,carimbos:new Set(),audio:new Map(),menu:null,fioSel:null,foco:false,
  init(){
    this.root=$('#mural');this.mundo=$('#mundo');this.svg=$('#fios');this.menu=$('#menuFio');
    this.aplicarCam();this.montarBarra();
    const r=this.root;
    r.addEventListener('pointerdown',e=>this.down(e));addEventListener('pointermove',e=>this.move(e));addEventListener('pointerup',e=>this.up(e));
    r.addEventListener('wheel',e=>{e.preventDefault();const b=r.getBoundingClientRect(),cx=e.clientX-b.left,cy=e.clientY-b.top,cam=this.cam;
      const f=Math.exp(-e.deltaY*.0015),novo=clamp(cam.z*f,.2,3),k=novo/cam.z;cam.x=cx-(cx-cam.x)*k;cam.y=cy-(cy-cam.y)*k;cam.z=novo;this.aplicarCam()},{passive:false});
    r.addEventListener('dblclick',e=>{if(e.target!==r&&e.target!==this.mundo)return;const w=this.t2w(e.clientX,e.clientY);this.novoPostit(w.x-80,w.y-60)});
    r.addEventListener('dragover',e=>e.preventDefault());
    r.addEventListener('drop',e=>{e.preventDefault();const w=this.t2w(e.clientX,e.clientY);[...e.dataTransfer.files].forEach((f,i)=>this.arquivo(f,w.x+i*30,w.y+i*30))});
    addEventListener('paste',e=>{if(UI.view!=='mural'||/INPUT|TEXTAREA/.test(e.target.tagName)||e.target.isContentEditable)return;
      for(const it of e.clipboardData?.items||[])if(it.type.startsWith('image/')){const w=this.t2w(innerWidth/2,innerHeight/2);this.arquivo(it.getAsFile(),w.x,w.y)}});
    addEventListener('keydown',e=>{if(UI.view!=='mural'||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return;
      const k=e.key.toLowerCase();
      if(k==='delete'||k==='backspace'){this.apagarSel();e.preventDefault()}
      else if((e.ctrlKey||e.metaKey)&&k==='z'){this.desfazer(e.shiftKey);e.preventDefault()}
      else if((e.ctrlKey||e.metaKey)&&k==='y'){this.desfazer(true);e.preventDefault()}
      else if((e.ctrlKey||e.metaKey)&&k==='d'){this.duplicarSel();e.preventDefault()}});
    document.addEventListener('pointerdown',e=>{if(!this.menu.contains(e.target)&&!e.target.classList.contains('hit'))this.fecharMenu()});
    Bus.on('change',t=>{if(['mural','remoto','ficha'].includes(t)&&!this.arr)this.render()});
    this.render();
  },
  aplicarCam(){this.mundo.style.transform=`translate(${this.cam.x}px,${this.cam.y}px) scale(${this.cam.z})`;this.root.style.backgroundPosition=`${this.cam.x*.3}px ${this.cam.y*.3}px,0 0`},
  t2w(cx,cy){const b=this.root.getBoundingClientRect();return{x:(cx-b.left-this.cam.x)/this.cam.z,y:(cy-b.top-this.cam.y)/this.cam.z}},
  montarBarra(){
    const b=$('#mTools');
    const fi=(id,acc,fn)=>{const i=el('input',{type:'file',id,accept:acc,hidden:true,multiple:true});i.addEventListener('change',()=>{const w=this.t2w(innerWidth/2,innerHeight/2);[...i.files].forEach((f,k)=>this.arquivo(f,w.x-100+k*30,w.y-100+k*30));i.value=''});return i};
    b.append(
      el('button',{class:'btn',onclick:()=>{const w=this.t2w(innerWidth/2,innerHeight/2);this.novoPostit(w.x-80,w.y-60)}},'+ Post-it'),
      el('button',{class:'btn',onclick:()=>{const w=this.t2w(innerWidth/2,innerHeight/2);this.novaNota(w.x-100,w.y-70)}},'+ Nota'),
      el('button',{class:'btn',onclick:()=>$('#inFoto').click()},'+ Foto/Áudio'),fi('inFoto','image/*,audio/*'),
      el('button',{class:'btn',id:'btnInv',title:'Rola perícias ocultas para liberar pistas escondidas',onclick:()=>this.investigar()},'Investigar'),
      el('button',{class:'btn',id:'btnFoco',onclick:()=>{this.foco=!this.foco;$('#btnFoco').classList.toggle('on',this.foco);this.renderFoco()}},'Foco'),
      el('button',{class:'btn',onclick:()=>{this.cam={x:20,y:60,z:.9};this.aplicarCam()}},'Centralizar'),
      el('button',{class:'btn',onclick:()=>this.desfazer(false)},'Desfazer'),el('button',{class:'btn',onclick:()=>this.desfazer(true)},'Refazer')
    );
  },
  /* ===== visibilidade (filtro por papel; o servidor real nunca enviaria o conteúdo oculto) ===== */
  visao(c){
    if(verTudo())return c;
    if(c.estado==='oculta')return null;
    if(c.estado==='privada')return c.para===fichaAtiva().id?{...c,estado:'revelada'}:null;
    if(c.estado==='silhueta')return{id:c.id,tipo:c.tipo,x:c.x,y:c.y,w:c.w,h:c.h,rot:c.rot,estado:'silhueta'};
    return c;
  },
  cardsVis(){return S.mural.cards.map(c=>this.visao(c)).filter(Boolean)},
  fioVisivel(f,ids){
    if(verTudo())return true;
    const a=S.mural.cards.find(c=>c.id===f.origem),b=S.mural.cards.find(c=>c.id===f.destino);if(!a||!b)return false;
    const ok=c=>this.visao(c)?.estado==='revelada';
    return f.visivel||(ok(a)&&ok(b));
  },
  pode(c){return ehMestre()||c.criado_por===fichaAtiva().id},
  /* ===== renderização ===== */
  render(){
    if(!this.mundo)return;
    const cards=this.cardsVis();this.mundo.querySelectorAll('.card').forEach(n=>n.remove());
    for(const c of cards)this.mundo.append(this.criarCard(c));
    this.renderFios();this.renderFoco();
  },
  criarCard(c){
    const full=S.mural.cards.find(k=>k.id===c.id);
    const n=el('div',{class:`card ${c.tipo}${this.sel.has(c.id)?' sel':''}${c.estado==='oculta'?' apaga':''}`,'data-id':c.id});
    n.style.cssText=`left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;transform:rotate(${c.rot||0}deg);z-index:${c.z||1}`;
    n.append(el('div',{class:'pino','data-anc':'t'}));
    ['b','l','r'].forEach(a=>n.append(el('div',{class:'anc '+a,'data-anc':a})));
    if(ehMestre()&&UI.ver!=='jogador'){
      n.append(el('div',{class:'estado'},c.estado+(c.estado==='privada'?':'+(c.para||'?'):'')));
      n.append(el('div',{class:'barra'},el('button',{'data-a':'estado'},'estado'),el('button',{'data-a':'dup'},'dup'),el('button',{'data-a':'del'},'del')));
    }
    if(c.estado==='silhueta'){n.append(el('div',{class:'sil'},'█████ ███'));return n}
    if(c.tipo==='foto'){
      const im=el('div',{class:'im'});im.style.backgroundImage=`url("${c.img==='@corredor'?fotoCorredor():c.img}")`;
      for(const h of c.hotspots||[]){if(!h.revelado&&!(ehMestre()&&UI.ver!=='jogador'))continue;
        const s=el('div',{class:'hs'+(h.revelado?' rev':''),'data-h':h.id},el('span',{},(h.revelado?'':`[${h.requisito.pericia} DT ${h.requisito.dt}] `)+h.rotulo));
        s.style.cssText=`left:${h.cx*100}%;top:${h.cy*100}%;width:${h.r*200}%;aspect-ratio:1`;im.append(s)}
      n.append(im,el('div',{class:'leg'},c.titulo||''));
      if((c.hotspots||[]).some(h=>!h.revelado))n.append(el('button',{class:'acao','data-a':'exam'},'Examinar'));
    }else if(c.tipo==='postit'){
      n.style.background=c.cor||'#F2C200';const t=el('div',{contenteditable:this.pode(c)||(ehMestre()&&UI.ver!=='jogador')?'true':'false',spellcheck:'false'},c.texto||'');
      t.addEventListener('blur',()=>{if(full.texto!==t.textContent){this.snap();full.texto=t.textContent;commit('mural')}});t.addEventListener('pointerdown',e=>e.stopPropagation());n.append(t);
    }else if(c.tipo==='nota'){
      const t=el('div',{contenteditable:this.pode(c)||ehMestre()?'true':'false',spellcheck:'false'},c.texto||'');
      t.addEventListener('blur',()=>{if(full.texto!==t.textContent){this.snap();full.texto=t.textContent;commit('mural')}});t.addEventListener('pointerdown',e=>e.stopPropagation());
      n.append(el('div',{class:'au'},'Nota de '+(c.autor||'investigador')),t);
    }else if(c.tipo==='audio'){
      const cv=el('canvas',{width:240,height:60});const trs=(c.trechos||[]).filter(t=>t.dt<=(c.alcance||0));
      n.append(el('div',{},'▶ '+(c.titulo||'Áudio')),cv,el('div',{class:'tr'},trs.length?trs.map(t=>t.txt).join(' '):'[transcrição indisponível]'),
        el('button',{class:'acao','data-a':'play'},'Ouvir'),el('button',{class:'acao','data-a':'analisar',style:'left:64px'},'Analisar'));
      this.espectro(c.id,cv);
    }else if(c.tipo==='handout'){
      const h=S.handouts.find(k=>k.id===c.handout);if(h){const d=Handouts.doc(h,false);d.style.cssText='position:absolute;left:0;top:0;width:600px;transform-origin:0 0;transform:scale('+c.w/600+');pointer-events:none';n.append(d)}
      n.append(el('button',{class:'acao','data-a':'ler'},'Ler'));
    }
    if(this.carimbos.has(c.id)){this.carimbos.delete(c.id);const s=el('div',{class:'carimbo'},'REVELADO');n.append(s);setTimeout(()=>s.remove(),800)}
    return n;
  },
  /* ===== fios ===== */
  anc(c,a){return a==='b'?{x:c.x+c.w/2,y:c.y+c.h}:a==='l'?{x:c.x,y:c.y+c.h/2}:a==='r'?{x:c.x+c.w,y:c.y+c.h/2}:{x:c.x+c.w/2,y:c.y+1}},
  caminho(p0,p3,folga=.18){
    const dx=p3.x-p0.x,dy=p3.y-p0.y,dist=Math.hypot(dx,dy);let queda=Math.min(220,dist*folga+24);
    if(Math.abs(dx)<30)queda*=.4; // fio quase vertical: menos queda, evita "S"
    const p1={x:p0.x+dx*.25,y:p0.y+dy*.25+queda},p2={x:p0.x+dx*.75,y:p0.y+dy*.75+queda};
    return{d:`M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`,mid:{x:(p0.x+3*p1.x+3*p2.x+p3.x)/8,y:(p0.y+3*p1.y+3*p2.y+p3.y)/8}};
  },
  renderFios(){
    this.svg.innerHTML='';this.idx=new Map();
    const cs=new Map(S.mural.cards.map(c=>[c.id,c]));
    const NS='http://www.w3.org/2000/svg';const mk=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
    for(const f of S.mural.fios){
      const A=cs.get(f.origem),B=cs.get(f.destino);if(!A||!B||!this.fioVisivel(f))continue;
      const g=mk('g',{'data-f':f.id}),pa=this.anc(A,f.ao),pb=this.anc(B,f.ad),cm=this.caminho(pa,pb);
      const cor=f.cor||COR_FIO[f.tipo]||'#fff';
      const sh=mk('path',{class:'sh',d:cm.d}),la=mk('path',{class:'la',d:cm.d,stroke:cor,'stroke-width':f.esp||3.5}),fi=mk('path',{class:'fi',d:cm.d,stroke:'#fff'}),hit=mk('path',{class:'hit',d:cm.d});
      hit.addEventListener('click',e=>{e.stopPropagation();this.abrirMenu(f,e)});
      hit.addEventListener('pointerenter',()=>la.setAttribute('stroke-width',(f.esp||3.5)+2));hit.addEventListener('pointerleave',()=>la.setAttribute('stroke-width',f.esp||3.5));
      const p1=mk('circle',{class:'pn',r:5,fill:'#b8b8c0',stroke:'#222','stroke-width':1.5,cx:pa.x,cy:pa.y}),p2=mk('circle',{class:'pn',r:5,fill:'#b8b8c0',stroke:'#222','stroke-width':1.5,cx:pb.x,cy:pb.y});
      g.append(sh,la,fi,hit,p1,p2);
      let tx=null;if(f.rotulo){tx=mk('text',{x:cm.mid.x,y:cm.mid.y-6});tx.textContent=f.rotulo;g.append(tx)}
      this.svg.append(g);
      for(const id of[f.origem,f.destino]){if(!this.idx.has(id))this.idx.set(id,[]);this.idx.get(id).push({f,g,tx,p1,p2})}
    }
  },
  /* atualiza só os fios de um card durante o arrasto, direto no DOM */
  atualizarFiosDe(id){
    const cs=new Map(S.mural.cards.map(c=>[c.id,c]));
    for(const{f,g,tx,p1,p2}of this.idx.get(id)||[]){const A=cs.get(f.origem),B=cs.get(f.destino),pa=this.anc(A,f.ao),pb=this.anc(B,f.ad),cm=this.caminho(pa,pb);
      g.querySelectorAll('path').forEach(p=>p.setAttribute('d',cm.d));p1.setAttribute('cx',pa.x);p1.setAttribute('cy',pa.y);p2.setAttribute('cx',pb.x);p2.setAttribute('cy',pb.y);if(tx){tx.setAttribute('x',cm.mid.x);tx.setAttribute('y',cm.mid.y-6)}}
  },
  renderFoco(){
    const ids=new Set(this.sel);
    if(this.foco&&this.sel.size){S.mural.fios.forEach(f=>{if(this.sel.has(f.origem))ids.add(f.destino);if(this.sel.has(f.destino))ids.add(f.origem)})}
    this.mundo.classList.toggle('foco',this.foco&&this.sel.size>0);
    this.mundo.querySelectorAll('.card').forEach(n=>{n.classList.toggle('rel',ids.has(n.dataset.id));n.classList.toggle('sel',this.sel.has(n.dataset.id))});
  },
  /* ===== menu do fio ===== */
  abrirMenu(f,e){
    const m=this.menu;m.innerHTML='';const b=this.root.getBoundingClientRect();
    m.style.left=Math.min(e.clientX-b.left,b.width-200)+'px';m.style.top=Math.min(e.clientY-b.top,b.height-190)+'px';m.style.display='flex';
    const cores=el('div',{class:'cores'});
    for(const[t,c]of Object.entries(COR_FIO))cores.append(el('button',{title:t,style:`background:${c}`,onclick:()=>{this.snap();f.cor=c;f.tipo=t;commit('mural')}}));
    const rot=el('input',{type:'text',value:f.rotulo||'',placeholder:'rótulo do vínculo'});rot.addEventListener('change',()=>{this.snap();f.rotulo=rot.value;commit('mural')});
    const esp=el('select',{},...[2,3.5,5].map(v=>el('option',{value:v,selected:(f.esp||3.5)==v},'espessura '+v)));esp.addEventListener('change',()=>{this.snap();f.esp=+esp.value;commit('mural')});
    const pode=ehMestre()||f.criado_por===fichaAtiva().id;
    const vis=ehMestre()?el('label',{class:'linha'},el('input',{type:'checkbox',checked:!!f.visivel,onchange:ev=>{this.snap();f.visivel=ev.target.checked;commit('mural')}}),'visível mesmo oculto'):null;
    m.append(el('div',{class:'dim mono'},'FIO'),cores,rot,esp,vis,el('button',{class:'btn perigo',disabled:!pode,onclick:()=>{this.snap();S.mural.fios=S.mural.fios.filter(x=>x!==f);commit('mural');this.fecharMenu()}},'Excluir'));
  },
  fecharMenu(){this.menu.style.display='none'},
  /* ===== entrada ===== */
  down(e){
    if(e.target.closest('#mTools')||e.target.closest('#menuFio'))return;
    const card=e.target.closest('.card'),w=this.t2w(e.clientX,e.clientY);
    const btn=e.target.closest('button[data-a]');
    if(btn){e.stopPropagation();this.acaoCard(btn.dataset.a,card.dataset.id,e);return}
    if(e.target.closest('.hs')&&card){const c=S.mural.cards.find(k=>k.id===card.dataset.id),h=c.hotspots.find(k=>k.id===e.target.closest('.hs').dataset.h);
      if(ehMestre()){this.snap();h.revelado=!h.revelado;if(h.revelado)this.carimbos.add(c.id);commit('mural');return}}
    if(card&&e.target.closest('[data-anc]')){const c=S.mural.cards.find(k=>k.id===card.dataset.id);
      this.arr={tipo:'fio',de:c,a:e.target.closest('[data-anc]').dataset.anc};this.temp=document.createElementNS('http://www.w3.org/2000/svg','path');this.temp.setAttribute('stroke','#fff');this.temp.setAttribute('stroke-width','3');this.temp.setAttribute('fill','none');this.temp.setAttribute('stroke-dasharray','6 6');this.svg.append(this.temp);return}
    if(card){const id=card.dataset.id,c=S.mural.cards.find(k=>k.id===id);
      if(e.shiftKey){this.sel.has(id)?this.sel.delete(id):this.sel.add(id)}else if(!this.sel.has(id)){this.sel.clear();this.sel.add(id)}
      this.renderFoco();
      if(this.pode(c)||this.sel.size>1){this.snap();this.arr={tipo:'cards',x0:w.x,y0:w.y,orig:[...this.sel].map(i=>{const k=S.mural.cards.find(z=>z.id===i);return{k,x:k.x,y:k.y,n:this.mundo.querySelector(`[data-id="${i}"]`)}}).filter(o=>this.pode(o.k)),mov:false,click:card}}
      const top=Math.max(...S.mural.cards.map(k=>k.z||1))+1;c.z=top;card.style.zIndex=top;
      return}
    this.sel.clear();this.renderFoco();this.arr={tipo:'pan',sx:e.clientX,sy:e.clientY,cx:this.cam.x,cy:this.cam.y};this.root.classList.add('pan');
  },
  move(e){
    const a=this.arr;if(!a)return;const w=this.t2w(e.clientX,e.clientY);
    if(a.tipo==='pan'){this.cam.x=a.cx+(e.clientX-a.sx);this.cam.y=a.cy+(e.clientY-a.sy);this.aplicarCam()}
    else if(a.tipo==='cards'){a.mov=true;const dx=w.x-a.x0,dy=w.y-a.y0;for(const o of a.orig){o.k.x=o.x+dx;o.k.y=o.y+dy;o.n.style.left=o.k.x+'px';o.n.style.top=o.k.y+'px';this.atualizarFiosDe(o.k.id)}}
    else if(a.tipo==='fio'){const p=this.anc(a.de,a.a);this.temp.setAttribute('d',this.caminho(p,w).d)}
  },
  up(e){
    const a=this.arr;if(!a)return;this.arr=null;this.root.classList.remove('pan');
    if(a.tipo==='cards'){if(a.mov)commit('mural');else{const id=a.click.dataset.id,c=S.mural.cards.find(k=>k.id===id);this.undo.pop();
        if(c.tipo==='handout'&&e.target.closest('.card')===a.click&&!e.target.closest('[data-anc]'))Handouts.ler(S.handouts.find(h=>h.id===c.handout))}}
    else if(a.tipo==='fio'){this.temp.remove();const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('.card');
      if(t&&t.dataset.id!==a.de.id){const B=S.mural.cards.find(k=>k.id===t.dataset.id),pa=this.anc(a.de,a.a);
        if(!this.visao(B)){return}
        const melhor=['t','b','l','r'].map(k=>({k,d:Math.hypot(this.anc(B,k).x-pa.x,this.anc(B,k).y-pa.y)})).sort((x,y)=>x.d-y.d)[0].k;
        const dup=S.mural.fios.find(f=>(f.origem===a.de.id&&f.destino===B.id)||(f.origem===B.id&&f.destino===a.de.id));
        if(dup){toast('Esses dois já estão ligados.');return}
        this.snap();S.mural.fios.push({id:uid('f'),origem:a.de.id,ao:a.a,destino:B.id,ad:melhor,cor:COR_FIO.suspeita,tipo:'suspeita',rotulo:'',esp:3.5,criado_por:fichaAtiva().id});commit('mural');FX.bip(300,.05,.05)}}
  },
  /* ===== ações ===== */
  acaoCard(a,id,e){
    const c=S.mural.cards.find(k=>k.id===id);if(!c)return;
    if(a==='estado'){this.snap();const cur=c.estado==='privada'?3+S.fichas.findIndex(f=>f.id===c.para):ESTADOS.indexOf(c.estado);
      const seq=['oculta','silhueta','revelada',...S.fichas.map(f=>'privada:'+f.id)];const nx=seq[(cur+1)%seq.length];
      const antes=c.estado;if(nx.startsWith('privada')){c.estado='privada';c.para=nx.split(':')[1]}else{c.estado=nx;delete c.para}
      if(c.estado==='revelada'&&antes!=='revelada')this.revelou(c);commit('mural')}
    else if(a==='dup')this.duplicar(c);
    else if(a==='del'){if(this.pode(c)){this.snap();this.apagar([c.id])}}
    else if(a==='exam')this.examinar(c);
    else if(a==='ler')Handouts.ler(S.handouts.find(h=>h.id===c.handout));
    else if(a==='play')this.tocar(c);
    else if(a==='analisar')this.analisar(c);
  },
  revelou(c,quem){this.carimbos.add(c.id);FX.carimbo();logEv({tipo:'rev',txt:`Pista revelada: ${c.titulo||c.texto?.slice(0,30)||c.tipo}${quem?' (por '+quem+')':''}`})},
  /* rolagem de pista: dados ocultos aos jogadores, só o resultado importa */
  testar(pericia,rotulo){const f=fichaAtiva();return rolarPericia(f.id,pericia,{secreta:true,rotulo})},
  examinar(c){
    const pend=(c.hotspots||[]).filter(h=>!h.revelado);if(!pend.length)return;
    const porPer={};pend.forEach(h=>(porPer[h.requisito.pericia]??=[]).push(h));let achou=0;
    this.snap();
    for(const[per,hs]of Object.entries(porPer)){const r=this.testar(per,`Examinar "${c.titulo}" (${per})`);
      for(const h of hs)if(r.total>=h.requisito.dt){h.revelado=true;achou++;logEv({tipo:'rev',txt:`${fichaAtiva().nome} descobriu: ${h.rotulo}`})}}
    if(achou){FX.carimbo();this.carimbos.add(c.id)}toast(achou?`Você notou ${achou} detalhe(s) na foto.`:'Nada de especial. Por enquanto.');commit('mural');
  },
  investigar(){
    const ocultas=S.mural.cards.filter(c=>c.estado==='oculta'&&c.liberar_com);
    if(!ocultas.length){toast('Nada mais a encontrar por aqui.');return}
    const por={};ocultas.forEach(c=>(por[c.liberar_com.pericia]??=[]).push(c));let n=0;this.snap();
    for(const[per,cs]of Object.entries(por)){const r=this.testar(per,`Investigar a cena (${per})`);
      for(const c of cs)if(r.total>=c.liberar_com.dt){c.estado='revelada';n++;this.revelou(c,fichaAtiva().nome)}}
    toast(n?`Você encontrou ${n} pista(s) nova(s).`:'A busca não rendeu nada.');commit('mural');
  },
  analisar(c){const r=this.testar('Investigação',`Analisar áudio "${c.titulo}"`);this.snap();c.alcance=Math.max(c.alcance||0,r.total);commit('mural')},
  /* ===== criação / remoção ===== */
  snap(){this.undo.push(JSON.stringify(S.mural));if(this.undo.length>60)this.undo.shift();this.redo.length=0},
  desfazer(refazer){const de=refazer?this.redo:this.undo,para=refazer?this.undo:this.redo;if(!de.length)return;para.push(JSON.stringify(S.mural));S.mural=JSON.parse(de.pop());commit('mural')},
  novo(base){const top=Math.max(0,...S.mural.cards.map(k=>k.z||1))+1;const c={id:uid('c'),rot:+((Math.random()-.5)*6).toFixed(1),estado:ehMestre()?'revelada':'revelada',z:top,criado_por:fichaAtiva().id,criado_em:new Date().toISOString(),...base};this.snap();S.mural.cards.push(c);commit('mural');return c},
  novoPostit(x,y){const c=this.novo({tipo:'postit',x,y,w:160,h:140,texto:'',cor:['#F2C200','#ff9aa2','#9ad0ff','#b8f0a0'][Math.random()*4|0]});setTimeout(()=>this.mundo.querySelector(`[data-id="${c.id}"] [contenteditable]`)?.focus(),30)},
  novaNota(x,y){this.novo({tipo:'nota',x,y,w:210,h:150,texto:'Anotação…',autor:ehMestre()?'Mestre':fichaAtiva().nome})},
  arquivo(f,x,y){
    const rd=new FileReader();
    if(f.type.startsWith('image/')){rd.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,900/im.width),cv=document.createElement('canvas');cv.width=im.width*k;cv.height=im.height*k;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
      const w=220,h=Math.round(w*im.height/im.width)+40;this.novo({tipo:'foto',x,y,w,h,img:cv.toDataURL('image/jpeg',.82),titulo:f.name.replace(/\.[^.]+$/,''),hotspots:[]})};im.src=rd.result};rd.readAsDataURL(f)}
    else if(f.type.startsWith('audio/')){rd.onload=()=>this.novo({tipo:'audio',x,y,w:260,h:150,titulo:f.name,src:rd.result,trechos:[],alcance:0});rd.readAsDataURL(f)}
    else toast('Formato não suportado: use imagem ou áudio.');
  },
  duplicar(c){const n=JSON.parse(JSON.stringify(c));n.id=uid('c');n.x+=24;n.y+=24;this.snap();S.mural.cards.push(n);commit('mural')},
  duplicarSel(){[...this.sel].forEach(id=>{const c=S.mural.cards.find(k=>k.id===id);c&&this.pode(c)&&this.duplicar(c)})},
  apagarSel(){const ids=[...this.sel].filter(id=>this.pode(S.mural.cards.find(k=>k.id===id)||{}));if(ids.length){this.snap();this.apagar(ids)}},
  apagar(ids){S.mural.cards=S.mural.cards.filter(c=>!ids.includes(c.id));S.mural.fios=S.mural.fios.filter(f=>!ids.includes(f.origem)&&!ids.includes(f.destino));ids.forEach(i=>this.sel.delete(i));commit('mural')},
  enviarHandout(h){const w=this.t2w(innerWidth/2,innerHeight/2);const c=this.novo({tipo:'handout',x:w.x-120,y:w.y-130,w:240,h:260,handout:h.id,titulo:h.titulo});if(ehMestre())c.estado='revelada'},
  /* ===== áudio: arquivo do usuário ou gravação sintética, com espectrograma ===== */
  espectro(id,cv){
    const a=this.audio.get(id);const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,cv.width,cv.height);
    if(!a||!a.an)return;a.cv=cv;
  },
  tocar(c){
    FX.ac??=new(window.AudioContext||window.webkitAudioContext)();const ac=FX.ac;if(ac.state==='suspended')ac.resume();
    let a=this.audio.get(c.id);if(a?.tocando){a.parar();return}
    const an=ac.createAnalyser();an.fftSize=256;const out=ac.createGain();out.gain.value=.5;an.connect(out).connect(ac.destination);
    let parar;
    if(c.src){const el2=new Audio(c.src);const s=ac.createMediaElementSource(el2);const ws=ac.createWaveShaper();const k=new Float32Array(256);for(let i=0;i<256;i++){const v=i/128-1;k[i]=Math.tanh(v*(2+UI.qualidade.length*0))}ws.curve=k;s.connect(ws).connect(an);el2.play();parar=()=>el2.pause();el2.onended=()=>{a.tocando=false}}
    else{ // gravação sintética: voz abafada + estática + chiado
      const dur=6,sr=ac.sampleRate,buf=ac.createBuffer(1,sr*dur,sr),d=buf.getChannelData(0);let ph=0;
      for(let i=0;i<d.length;i++){const t=i/sr,f=110+30*Math.sin(t*3)+20*Math.sin(t*11);ph+=2*Math.PI*f/sr;const env=Math.max(0,Math.sin(t*5.2))**2*(.6+.4*Math.sin(t*1.3));
        d[i]=(Math.tanh(3*(Math.sin(ph)+.5*Math.sin(2*ph)+.3*Math.sin(3.7*ph)))*env*.5+(Math.random()-.5)*.25*(.4+.6*Math.random()>.9?1:.35))*.6}
      const src=ac.createBufferSource();src.buffer=buf;const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1400;bp.Q.value=.7;src.connect(bp).connect(an);src.start();parar=()=>src.stop();src.onended=()=>{a.tocando=false}}
    a={an,tocando:true,parar:()=>{parar();a.tocando=false},cv:null};this.audio.set(c.id,a);
    const col=document.createElement('canvas');
    const desenha=()=>{if(!a.tocando)return;const cv=this.mundo.querySelector(`[data-id="${c.id}"] canvas`);if(cv){const x=cv.getContext('2d');x.drawImage(cv,-2,0);
        const f=new Uint8Array(an.frequencyBinCount);an.getByteFrequencyData(f);for(let y=0;y<cv.height;y++){const v=f[Math.floor(y/cv.height*f.length*.7)]/255;x.fillStyle=`rgb(${v*140|0},${v*255|0},${v*200|0})`;x.fillRect(cv.width-2,cv.height-1-y,2,1)}}
      requestAnimationFrame(desenha)};desenha();
  }
};
