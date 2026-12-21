'use strict';
/* Luz, visibilidade lógica e memória do cenário. Geometria no plano XY (2D) = XZ (3D), em metros. */
const PRESETS={
  mao:{nome:'Lanterna de mão',tipo:'spot',angle:.28,penumbra:.35,intensity:90,distance:22,decay:2,cor:0xfff2d0,consumo:1},
  tatica:{nome:'Lanterna tática',tipo:'spot',angle:.65,penumbra:.5,intensity:140,distance:14,decay:2,cor:0xfff2d0,consumo:2.2},
  lampiao:{nome:'Lampião',tipo:'point',intensity:30,distance:7,decay:2,cor:0xffb060,consumo:.8},
  vela:{nome:'Vela',tipo:'point',intensity:8,distance:4,decay:2,cor:0xff9a40,consumo:.3}
};
/* visão mínima do agente no escuro: sem isso, com a lanterna apagada ou sem bateria o jogador via a mesa toda preta */
const PRESENCA={nome:'Visão no escuro',tipo:'point',intensity:9,distance:3.2,decay:2,cor:0xcfd8ff,consumo:0};
const Luz={
  mem:new Uint8Array(72*48),memCols:72,memRows:48,cel:.5,cenaId:null,memCanvas:document.createElement('canvas'),memMudou:true,
  _segs:null,_segsKey:'',
  fontes:[],
  segs(){
    const c=S.cena;const k=c.portas.map(p=>p.aberta?0:1).join('')+c.paredes.length;
    if(this._segs&&k===this._segsKey)return this._segs;
    const s=c.paredes.slice();
    c.portas.forEach(p=>{if(!p.aberta)s.push([p.x1,p.y1,p.x2,p.y2])});
    c.props.filter(p=>p.occl).forEach(p=>{const x=p.x-p.w/2,y=p.y-p.h/2,X=p.x+p.w/2,Y=p.y+p.h/2;s.push([x,y,X,y],[X,y,X,Y],[X,Y,x,Y],[x,Y,x,y])});
    this._segsKey=k;return this._segs=s;
  },
  invalidar(){this._segs=null},
  raySeg(ox,oy,dx,dy,s){
    const sx=s[2]-s[0],sy=s[3]-s[1],den=dx*sy-dy*sx;if(Math.abs(den)<1e-9)return Infinity;
    const t=((s[0]-ox)*sy-(s[1]-oy)*sx)/den,u=((s[0]-ox)*dy-(s[1]-oy)*dx)/den;
    return(t>=0&&u>=0&&u<=1)?t:Infinity;
  },
  bloqueado(ax,ay,bx,by,segs){
    const dx=bx-ax,dy=by-ay;
    for(const s of segs){const t=this.raySeg(ax,ay,dx,dy,s);if(t>0.001&&t<.985)return true}
    return false;
  },
  visPoly(ox,oy,R,segs){
    const all=segs.concat([[ox-R,oy-R,ox+R,oy-R],[ox+R,oy-R,ox+R,oy+R],[ox+R,oy+R,ox-R,oy+R],[ox-R,oy+R,ox-R,oy-R]]);
    const angs=[];
    for(const s of all){for(let i=0;i<4;i+=2){const a=Math.atan2(s[i+1]-oy,s[i]-ox);angs.push(a-1e-4,a,a+1e-4)}}
    angs.sort((a,b)=>a-b);const pts=[];
    for(const a of angs){const dx=Math.cos(a),dy=Math.sin(a);let best=Infinity;
      for(const s of all){const t=this.raySeg(ox,oy,dx,dy,s);if(t<best)best=t}
      if(best<Infinity)pts.push([ox+dx*best,oy+dy*best])}
    return pts;
  },
  /* ruído 1D barato por soma de senoides */
  n1:(t,s)=>.5+.25*Math.sin(t*7.1+s)+.15*Math.sin(t*13.7+s*2.3)+.10*Math.sin(t*29.3+s*.7),
  smooth:(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},
  flicker(tk,t){
    tk._seed??=Math.random()*1000;
    const bat=tk.bateria??1,perigo=S.cena.ambiente.perigo||0;
    const f=1+(this.n1(t,tk._seed)-.5)*.08;
    const fraca=this.smooth(0,.35,.35-bat);
    const queda=fraca*(.4+.6*this.n1(t*3,tk._seed+9));
    const lim=.93-.35*Math.max(perigo,fraca);
    const pisca=this.n1(t*9,tk._seed+31)>lim?.05:1;
    return clamp(f*(1-queda)*pisca,0,1.3);
  },
  /* recalcula lista de fontes ativas */
  atualizar(t,dt){
    const lista=[];
    for(const tk of S.cena.tokens){
      if(!tk.luz||!tk.ligada)continue;const p=PRESETS[tk.luz];if(!p)continue;
      if(tk.tipo==='jogador'&&dt){tk.bateria=Math.max(0,(tk.bateria??1)-p.consumo*dt/6000)} // 1%/min base
      if((tk.bateria??1)<=0)continue;
      const cone=p.tipo==='spot';
      lista.push({tk,p,ox:tk.x,oy:tk.y,dir:rad(tk.rot),half:cone?p.angle:Math.PI,cone,range:p.distance,f:this.flicker(tk,t),cor:p.cor,pen:p.penumbra??0});
    }
    for(const tk of S.cena.tokens){
      if(tk.tipo!=='jogador'||lista.some(f=>f.tk===tk))continue;
      lista.push({tk,p:PRESENCA,ox:tk.x,oy:tk.y,dir:rad(tk.rot||0),half:Math.PI,cone:false,range:PRESENCA.distance,f:1,cor:PRESENCA.cor,pen:0,amb:true});
    }
    this.fontes=lista;
  },
  noFeixe(px,py,f,segs){
    const dx=px-f.ox,dy=py-f.oy,d=Math.hypot(dx,dy);if(d>f.range)return false;
    if(f.cone&&Math.abs(wrapAng(Math.atan2(dy,dx)-f.dir))>f.half)return false;
    return !this.bloqueado(f.ox,f.oy,px,py,segs);
  },
  /* 3 amostras por token como no escopo: centro e dois lados no plano */
  iluminado(tk){
    const segs=this.segs();const o=.28;
    const pts=[[tk.x,tk.y],[tk.x+o,tk.y],[tk.x-o,tk.y],[tk.x,tk.y+o],[tk.x,tk.y-o]];
    for(const f of this.fontes){if(f.tk===tk)continue;if(pts.some(p=>this.noFeixe(p[0],p[1],f,segs)))return true}
    return false;
  },
  /* memória: células exploradas */
  atualizarMemoria(){
    const segs=this.segs();let mud=false;const C=this.cel,cols=this.memCols,rows=this.memRows;
    for(const f of this.fontes){
      if(f.tk.tipo!=='jogador')continue;
      const x0=Math.max(0,Math.floor((f.ox-f.range)/C)),x1=Math.min(cols-1,Math.ceil((f.ox+f.range)/C));
      const y0=Math.max(0,Math.floor((f.oy-f.range)/C)),y1=Math.min(rows-1,Math.ceil((f.oy+f.range)/C));
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const k=j*cols+i;if(this.mem[k])continue;
        if(this.noFeixe((i+.5)*C,(j+.5)*C,f,segs)){this.mem[k]=1;mud=true}}
    }
    // paredes tocadas pelo feixe também contam: células vizinhas a parede com vizinho explorado
    if(mud){this.memMudou=true;this.paraCanvas();this.salvarMemoria()}
    return mud;
  },
  paraCanvas(){
    const c=this.memCanvas;if(c.width!==this.memCols){c.width=this.memCols;c.height=this.memRows}
    const x=c.getContext('2d'),im=x.createImageData(this.memCols,this.memRows);
    for(let k=0;k<this.mem.length;k++){const v=this.mem[k]?255:0;im.data[k*4]=im.data[k*4+1]=im.data[k*4+2]=255;im.data[k*4+3]=v}
    x.putImageData(im,0,0);
  },
  _tSalva:0,
  salvarMemoria(){clearTimeout(this._tSalva);this._tSalva=setTimeout(()=>{ // RLE em base64 simples
    let out='',v=this.mem[0],n=0;for(const b of this.mem){if(b===v&&n<250)n++;else{out+=String.fromCharCode(v?n+0:n)+String.fromCharCode(v);v=b;n=1}}out+=String.fromCharCode(n)+String.fromCharCode(v);
    S.cena.memoria=btoa(out);commit('mem')},1500)},
  /* dimensiona a grade de memória para a cena ativa (células de 0,5 m) */
  ajustar(){
    const C=S.cena;this.cenaId=C.id;this.memCols=Math.max(1,Math.ceil(C.largura/this.cel));this.memRows=Math.max(1,Math.ceil(C.altura/this.cel));
    this.mem=new Uint8Array(this.memCols*this.memRows);this.memCanvas.width=this.memCols;this.memCanvas.height=this.memRows;this.invalidar();
  },
  carregarMemoria(){
    if(this.cenaId!==S.cena.id||this.mem.length!==Math.ceil(S.cena.largura/this.cel)*Math.ceil(S.cena.altura/this.cel))this.ajustar();
    this.mem.fill(0);
    try{const s=atob(S.cena.memoria||'');let k=0;for(let i=0;i<s.length;i+=2){const n=s.charCodeAt(i),v=s.charCodeAt(i+1);for(let j=0;j<n&&k<this.mem.length;j++)this.mem[k++]=v}}catch(e){}
    this.paraCanvas();this.memMudou=true;
  },
  resetar(){this.mem.fill(0);this.paraCanvas();this.memMudou=true;this.salvarMemoria()},
  revelarTudo(){this.mem.fill(1);this.paraCanvas();this.memMudou=true;this.salvarMemoria()},
  apagarArea(x,y,r){const C=this.cel;for(let j=0;j<this.memRows;j++)for(let i=0;i<this.memCols;i++){if(Math.hypot((i+.5)*C-x,(j+.5)*C-y)<=r)this.mem[j*this.memCols+i]=0}this.paraCanvas();this.memMudou=true;this.salvarMemoria()},
  /* raio de colisão: bem menor que o token, senão ninguém passa por um vão de porta (1,5 m) sem acertar o centro */
  rTk(tk){return clamp(raioTk(tk)*.4,.2,.34)},
  /* período do dia da cena: dia = tudo visível, tarde = visível e mais escuro, noite = só a luz dos tokens */
  PERIODOS:{dia:1,tarde:.62,noite:0},
  periodo(){const p=S.cena?.ambiente?.periodo;return p in this.PERIODOS?p:'tarde'},
  claridade(){return this.PERIODOS[this.periodo()]},
  /* colisão simples: círculo contra segmentos */
  colide(x,y,r=.32){
    for(const s of this.segs()){
      const sx=s[2]-s[0],sy=s[3]-s[1],l2=sx*sx+sy*sy;let t=l2?((x-s[0])*sx+(y-s[1])*sy)/l2:0;t=clamp(t,0,1);
      if(Math.hypot(x-(s[0]+sx*t),y-(s[1]+sy*t))<r)return true;
    }
    return x<r||y<r||x>S.cena.largura-r||y>S.cena.altura-r;
  },
  /* leva o token até (nx,ny) em passos curtos, deslizando nas paredes: nada atravessa mesmo com arrasto rápido */
  deslizar(tk,nx,ny){
    const r=this.rTk(tk),dx=nx-tk.x,dy=ny-tk.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.12));
    for(let i=0;i<n;i++){const sx=dx/n,sy=dy/n;
      if(!this.colide(tk.x+sx,tk.y,r))tk.x+=sx;
      if(!this.colide(tk.x,tk.y+sy,r))tk.y+=sy}
  },
  mover(tk,dx,dy){
    const r=this.rTk(tk);
    if(!this.colide(tk.x+dx,tk.y,r))tk.x+=dx;
    if(!this.colide(tk.x,tk.y+dy,r))tk.y+=dy;
  }
};
