'use strict';
/* Efeitos: chuva de código, interferência ligada à Sanidade/Medo, sons de terminal. */
const FX={
  intensidade:0,spikeAte:0,ultimoSpike:0,medoAte:0,ctx:null,c:null,ruido:null,
  init(){
    this.c=$('#fxc');this.ctx=this.c.getContext('2d');
    const n=document.createElement('canvas');n.width=n.height=128;const x=n.getContext('2d'),im=x.createImageData(128,128);
    for(let i=0;i<im.data.length;i+=4){const v=Math.random()*255;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}
    x.putImageData(im,0,0);this.ruido=n;
    this.chuva();
  },
  chuva(){
    const c=$('#chuva'),x=c.getContext('2d');let cols=[],w,h;
    const fit=()=>{w=c.width=innerWidth/2|0;h=c.height=innerHeight/2|0;cols=Array.from({length:Math.ceil(w/10)},()=>Math.random()*h)};fit();addEventListener('resize',fit);
    const chars='01ABCDEF<>/\\#$%ΔΩ';
    setInterval(()=>{if(document.hidden||UI.reduzir)return;
      x.fillStyle='rgba(0,0,0,.12)';x.fillRect(0,0,w,h);x.fillStyle='#3FA9FF';x.font='10px monospace';
      cols.forEach((y,i)=>{x.fillText(chars[Math.random()*chars.length|0],i*10,y);cols[i]=y>h&&Math.random()>.97?0:y+10})},1000/15);
  },
  alvo(){
    // intensidade base: Sanidade do grupo, medo do Mestre, cena de medo temporizada
    let min=1;for(const f of S.fichas){const m=derivados(f).sanMax;min=Math.min(min,f.san/m)}
    let base=min<.25?.65:min<.5?.22:0;
    base=Math.max(base,S.cena.ambiente.medo||0);
    if(Date.now()<(S.cena.ambiente.medoAte||0))base=Math.max(base,.9);
    return UI.reduzir?0:(UI.qualidade==='baixo'?0:base);
  },
  frame(t,src){
    const alvo=this.alvo();this.intensidade=lerp(this.intensidade,alvo,.08);
    const I=this.intensidade,c=this.c,x=this.ctx;
    const W=c.clientWidth/2|0,H=c.clientHeight/2|0;if(c.width!==W||c.height!==H){c.width=W;c.height=H}
    x.clearRect(0,0,W,H);
    const stage=$('#stage');
    if(I<.02){stage.style.transform='';return}
    const agora=performance.now();
    // picos aleatórios, no máximo 3 por segundo
    if(I>.2&&agora>this.spikeAte&&agora-this.ultimoSpike>340&&Math.random()<I*.06){this.spikeAte=agora+60+Math.random()*120;this.ultimoSpike=agora}
    const spike=agora<this.spikeAte;
    // estática
    x.globalAlpha=I*(spike?.4:.18);x.globalCompositeOperation='screen';
    const ox=Math.random()*128|0,oy=Math.random()*128|0;
    x.save();x.translate(-ox,-oy);x.fillStyle=x.createPattern(this.ruido,'repeat');x.fillRect(0,0,W+128,H+128);x.restore();
    x.globalCompositeOperation='source-over';x.globalAlpha=1;
    // linhas horizontais
    for(let i=0;i<4*I;i++){x.fillStyle=`rgba(255,255,255,${.05+Math.random()*.12*I})`;x.fillRect(0,Math.random()*H|0,W,1+Math.random()*2|0)}
    if(spike&&src){ // deslocamento RGB por faixas
      for(let k=0;k<3;k++){const y=Math.random()*H|0,h=6+Math.random()*30|0,dx=(Math.random()-.5)*40*I|0;
        try{const k=src.height/H;x.drawImage(src,0,y*k,src.width,h*k,dx,y,W,h)}catch(e){}
        x.globalCompositeOperation='source-atop';x.fillStyle=k%2?'rgba(255,0,60,.28)':'rgba(0,220,255,.25)';x.fillRect(0,y,W,h);x.globalCompositeOperation='source-over'}
      stage.style.transform=`translate(${(Math.random()-.5)*6*I}px,${(Math.random()-.5)*2*I}px)`;
    }else stage.style.transform='';
    // vinheta vermelha
    const g=x.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,H*.9);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(120,0,10,${.35*I})`);x.fillStyle=g;x.fillRect(0,0,W,H);
  },
  /* sons curtos (desativáveis) */
  ac:null,
  bip(f=880,d=.04,v=.04){
    if(!UI.som)return;try{this.ac??=new(window.AudioContext||window.webkitAudioContext)();const o=this.ac.createOscillator(),g=this.ac.createGain();o.type='square';o.frequency.value=f;g.gain.value=v;o.connect(g).connect(this.ac.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,this.ac.currentTime+d);o.stop(this.ac.currentTime+d)}catch(e){}
  },
  carimbo(){this.bip(120,.12,.12);setTimeout(()=>this.bip(80,.2,.1),70)},
  cenaDeMedo(seg=8){S.cena.ambiente.medoAte=Date.now()+seg*1000;commit('cena');this.bip(60,.5,.1)}
};
