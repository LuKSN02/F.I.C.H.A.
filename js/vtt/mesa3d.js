'use strict';
/* Mesa 3D (Three.js r128): escuridão, lanternas com sombra, memória cinza por shader, poeira nos feixes,
   portas que giram, standees com imagem em tamanho real. */
const M3={
  ok:false,r:null,scene:null,camera:null,grupo:null,luzes:new Map(),toks:new Map(),portas:[],cam:{tx:18,tz:12,dist:26,az:0,pitch:rad(58)},seguir:true,
  amb:null,memTex:null,U:null,raio:null,plano:null,dirty:true,poeira:null,tPoeira:0,hashLuz:'',chaoSig:'',chao:null,chaoTex:null,
  init(){
    if(this.r)return true;
    try{this.r=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'})}catch(e){this.r=null;return false}
    const r=this.r;r.physicallyCorrectLights=true;r.outputEncoding=THREE.sRGBEncoding;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
    r.setClearColor(0x000000);$('#c3dwrap').append(r.domElement);r.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%';
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x000000);
    this.camera=new THREE.PerspectiveCamera(45,1,.1,160);
    this.amb=new THREE.AmbientLight(0xffffff,.02);this.scene.add(this.amb);
    this.raio=new THREE.Raycaster();this.plano=new THREE.Plane(new THREE.Vector3(0,1,0),-1);
    this.U={uExp:{value:null},uOrigem:{value:new THREE.Vector2(0,0)},uTam:{value:new THREE.Vector2(1,1)},uMestre:{value:0}};
    const c=r.domElement;
    c.addEventListener('pointerdown',e=>this.down(e));addEventListener('pointermove',e=>this.move(e));
    c.addEventListener('wheel',e=>{e.preventDefault();if(e.shiftKey){this.cam.pitch=clamp(this.cam.pitch-e.deltaY*.002,rad(15),rad(85));return}this.cam.dist=clamp(this.cam.dist*Math.exp(e.deltaY*.0012),2,90)},{passive:false});
    c.addEventListener('contextmenu',e=>e.preventDefault());
    this.ok=true;this._sg=this.sigGeom();this.construir();this.aplicarQualidade();this.resize();return true;
  },
  ao3D(){
    const C=S.cena,tk=Mesa.controlado();
    this.seguir=!ehMestre()&&!!tk;
    if(tk){this.cam.tx=tk.x;this.cam.tz=tk.y}else{this.cam.tx=C.largura/2;this.cam.tz=C.altura/2;this.cam.dist=clamp(Math.max(C.largura,C.altura)*.85,14,70)}
    this.sujo();App.camBtn?.()},
  /* assinatura da geometria: se paredes, portas (posição) ou adereços mudaram, a malha 3D precisa ser refeita */
  sigGeom(){const C=S.cena;return JSON.stringify([C.id,C.paredes,C.portas.map(p=>[p.x1,p.y1,p.x2,p.y2]),C.props,C.paredes3d,C.largura,C.altura])},
  sujo(){this.dirty=true},
  reconstruir(){if(this.ok)this.construir()},
  patch(m){
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,this.U);
      sh.vertexShader='varying vec3 vMundo;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvMundo=(modelMatrix*vec4(transformed,1.0)).xyz;');
      sh.fragmentShader=`uniform sampler2D uExp;uniform vec2 uOrigem;uniform vec2 uTam;uniform float uMestre;varying vec3 vMundo;\n`+sh.fragmentShader.replace('#include <dithering_fragment>',
      `vec2 uvM=(vMundo.xz-uOrigem)/uTam;float memoria=texture2D(uExp,uvM).r;
       float lum=dot(diffuseColor.rgb,vec3(.33));
       vec3 cinza=vec3(.11)*memoria*(.45+lum*2.0);
       gl_FragColor.rgb=max(gl_FragColor.rgb,cinza);
       gl_FragColor.rgb+=diffuseColor.rgb*.5*uMestre;
       #include <dithering_fragment>`)};
    return m;
  },
  mat(cor,rug=.95){return this.patch(new THREE.MeshStandardMaterial({color:cor,roughness:rug,metalness:0}))},
  /* textura do chão: cor + imagem importada + camada de pintura + grade */
  sigChao(){const C=S.cena;return[C.id,C.cor,C.img,C.imgX,C.imgY,C.imgW,C.imgH,C.imgOp,C.largura,C.altura,C.grade,!!(C.img&&Assets.pegar(C.img)),C._pv||0].join('|')},
  atualizarChao(){
    const C=S.cena;this.chaoSig=this.sigChao();
    const ppm=Math.min(30,4096/Math.max(C.largura,C.altura));
    const cv=this.chaoCv=this.chaoCv||document.createElement('canvas');cv.width=Math.round(C.largura*ppm);cv.height=Math.round(C.altura*ppm);const x=cv.getContext('2d');
    x.fillStyle=C.cor||'#17171d';x.fillRect(0,0,cv.width,cv.height);
    const bg=C.img?Assets.pegar(C.img,()=>{this.dirty=true}):null;
    if(bg){x.globalAlpha=C.imgOp??1;x.drawImage(bg,(C.imgX||0)*ppm,(C.imgY||0)*ppm,(C.imgW||C.largura)*ppm,(C.imgH||C.altura)*ppm);x.globalAlpha=1}
    const pc=Editor.camadaPintura(C,false);if(pc)x.drawImage(pc,0,0,cv.width,cv.height);
    x.strokeStyle='rgba(255,255,255,.08)';x.lineWidth=1;for(let i=0;i<=C.largura+.001;i+=C.grade){x.beginPath();x.moveTo(i*ppm,0);x.lineTo(i*ppm,cv.height);x.stroke()}for(let j=0;j<=C.altura+.001;j+=C.grade){x.beginPath();x.moveTo(0,j*ppm);x.lineTo(cv.width,j*ppm);x.stroke()}
    if(!this.chaoTex){this.chaoTex=new THREE.CanvasTexture(cv);this.chaoTex.encoding=THREE.sRGBEncoding;this.chaoTex.anisotropy=4}
    this.chaoTex.image=cv;this.chaoTex.needsUpdate=true;
  },
  construir(){
    const C=S.cena;
    if(this.grupo){this.scene.remove(this.grupo);this.grupo.traverse(o=>{o.geometry?.dispose();if(o.material&&!o.material._compart){if(o.material.map&&o.material.map!==this.chaoTex&&!o.material.map._asset)o.material.map.dispose();o.material.dispose()}})}
    this.toks.clear();this.portas=[];
    const g=this.grupo=new THREE.Group();this.scene.add(g);
    // textura de memória com as dimensões da cena
    if(Luz.cenaId!==C.id)Luz.carregarMemoria();
    this.memTex=new THREE.DataTexture(Luz.mem,Luz.memCols,Luz.memRows,THREE.LuminanceFormat,THREE.UnsignedByteType);this.memTex.minFilter=this.memTex.magFilter=THREE.LinearFilter;this.memTex.needsUpdate=true;
    this.U.uExp.value=this.memTex;this.U.uTam.value.set(C.largura,C.altura);
    this.atualizarChao();
    const chao=new THREE.Mesh(new THREE.PlaneGeometry(C.largura,C.altura),this.patch(new THREE.MeshStandardMaterial({map:this.chaoTex,roughness:.85})));
    chao.material._compart=true;chao.rotation.x=-Math.PI/2;chao.position.set(C.largura/2,0,C.altura/2);chao.receiveShadow=true;g.add(chao);
    const teto=new THREE.Mesh(new THREE.PlaneGeometry(C.largura,C.altura),this.mat(0x0c0c10));teto.rotation.x=Math.PI/2;teto.position.set(C.largura/2,3,C.altura/2);g.add(teto);
    // paredes: caixas visíveis, ou invisíveis (só bloqueiam luz e projetam sombra, para mapas com arte)
    const oculta=C.paredes3d==='oculta';
    const mp=oculta?new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}):this.mat(0x4a4a55);mp._compart=true;
    for(const s of C.paredes){const dx=s[2]-s[0],dy=s[3]-s[1],L=Math.hypot(dx,dy);if(L<.01)continue;
      const m=new THREE.Mesh(new THREE.BoxGeometry(L+.2,3,.2),mp);m.position.set((s[0]+s[2])/2,1.5,(s[1]+s[3])/2);m.rotation.y=-Math.atan2(dy,dx);m.castShadow=true;m.receiveShadow=!oculta;g.add(m)}
    // portas: folha presa à dobradiça (x1,y1) que gira ao abrir
    for(const p of C.portas){
      const dx=p.x2-p.x1,dy=p.y2-p.y1,L=Math.hypot(dx,dy),th=Math.atan2(dy,dx);
      const piv=new THREE.Group();piv.position.set(p.x1,0,p.y1);
      const folha=new THREE.Mesh(new THREE.BoxGeometry(L,2.6,.12),this.mat(0x6a4a2a));folha.position.set(L/2,1.3,0);folha.castShadow=folha.receiveShadow=true;
      const puxador=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),new THREE.MeshStandardMaterial({color:0xd9b46a,metalness:.6,roughness:.4}));puxador.position.set(L-.2,1.05,.09);
      piv.add(folha,puxador);piv.rotation.y=p.aberta?-(th+Math.PI/2):-th;folha.userData.porta=p;
      g.add(piv);this.portas.push({p,piv,folha,th,ang:piv.rotation.y});
      const v=new THREE.Mesh(new THREE.BoxGeometry(L,.4,.2),mp);v.position.set((p.x1+p.x2)/2,2.8,(p.y1+p.y2)/2);v.rotation.y=-th;g.add(v);
    }
    for(const p of C.props){const m=new THREE.Mesh(new THREE.BoxGeometry(p.w,p.alt,p.h),this.mat(new THREE.Color(p.cor)));m.position.set(p.x,p.alt/2,p.y);m.castShadow=m.receiveShadow=true;g.add(m)}
    for(const tk of C.tokens)this.criarToken(tk);
    // poeira (só visível dentro dos feixes)
    const N=220,pos=new Float32Array(N*3),col=new Float32Array(N*3);
    for(let i=0;i<N;i++){pos[i*3]=Math.random()*C.largura;pos[i*3+1]=.2+Math.random()*2.3;pos[i*3+2]=Math.random()*C.altura}
    const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pos,3));pg.setAttribute('color',new THREE.BufferAttribute(col,3));
    this.poeira=new THREE.Points(pg,new THREE.PointsMaterial({size:.05,vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));g.add(this.poeira);
    this.luzes.forEach(l=>{this.scene.remove(l.luz);l.luz.target&&this.scene.remove(l.luz.target)});this.luzes.clear();
    this.dirty=true;
  },
  sigTk(tk){return[tk.img,tk.tam,tk.estilo,tk.visual,tk.nome,tk.cor,tk.corpo,tk.alt,tk.tipo,!!(tk.img&&Assets.pegar(tk.img))].join('|')},
  /* textura de retrato (círculo ou hexágono com moldura) para tokens sem corpo inteiro */
  texRetrato(tk,img){
    const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),R=120;
    const forma=()=>{x.beginPath();if(tk.estilo==='hex'){for(let i=0;i<6;i++){const a=Math.PI/6+i*Math.PI/3;i?x.lineTo(128+Math.cos(a)*R,128+Math.sin(a)*R):x.moveTo(128+Math.cos(a)*R,128+Math.sin(a)*R)}x.closePath()}else x.arc(128,128,R,0,7)};
    forma();x.fillStyle=tk.cor||'#333';x.fill();
    if(img){x.save();forma();x.clip();const ar=img.naturalWidth/img.naturalHeight;let w=2*R,h=2*R;if(ar>1)w*=ar;else h/=ar;x.drawImage(img,128-w/2,128-h/2,w,h);x.restore()}
    else{x.fillStyle='#000';x.font='700 120px Oswald,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText((tk.nome||'?')[0],128,136)}
    forma();x.lineWidth=10;x.strokeStyle=tk.estilo==='hex'?'#C9A24A':(tk.cor||'#fff');x.stroke();
    const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t;
  },
  criarToken(tk){
    const r=raioTk(tk),jog=tk.tipo==='jogador',gr=new THREE.Group(),cor=new THREE.Color(tk.cor||'#888');
    const img=tk.img?Assets.pegar(tk.img,()=>{this.dirty=true}):null;
    // base escura com anel colorido, como nas mesas de referência
    const base=new THREE.Mesh(new THREE.CylinderGeometry(r*.98,r,.07,32),new THREE.MeshStandardMaterial({color:0x0b0b0e,roughness:.8}));base.position.y=.035;
    const anel=new THREE.Mesh(new THREE.RingGeometry(r*.8,r*.93,40),new THREE.MeshBasicMaterial({color:tk.tipo==='ameaca'?0xB3121B:cor,side:THREE.DoubleSide}));anel.rotation.x=-Math.PI/2;anel.position.y=.075;
    gr.add(base,anel);
    const alt=tk.alt||1.7*Math.max(.55,tk.tam);let corpo,h=alt;
    const corpoInteiro=tk.estilo==='livre'||tk.corpo;
    if(tk.visual==='mini'&&!img){
      const m=new THREE.MeshStandardMaterial({color:cor,roughness:.9,emissive:jog?cor:0x000000,emissiveIntensity:jog?.12:0});
      corpo=new THREE.Group();const c=new THREE.Mesh(new THREE.CylinderGeometry(.11*alt/1.2,.17*alt/1.2,.6*alt,14),m);c.position.y=.1+.3*alt;const hd=new THREE.Mesh(new THREE.SphereGeometry(.13*alt/1.2,16,12),m);hd.position.y=.1+.68*alt;corpo.add(c,hd);
    }else{
      let tex,w;
      if(img&&corpoInteiro){tex=Assets.textura(tk.img);tex&&(tex._asset=true);w=h*img.naturalWidth/img.naturalHeight;h=alt}
      else if(img){tex=this.texRetrato(tk,img);w=h=Math.min(alt*.7,r*1.9);}
      else{ // figura gerada (sem imagem)
        const cv=document.createElement('canvas');cv.width=128;cv.height=256;const x=cv.getContext('2d');x.fillStyle=tk.cor||'#888';x.beginPath();x.ellipse(64,190,46,56,0,0,7);x.fill();x.beginPath();x.arc(64,86,42,0,7);x.fill();
        x.fillStyle='#000';x.font='700 70px Oswald,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText((tk.nome||'?')[0],64,92);tex=new THREE.CanvasTexture(cv);tex.encoding=THREE.sRGBEncoding;w=alt*.5}
      corpo=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex,transparent:true,alphaTest:.15,roughness:.9,side:THREE.DoubleSide,emissive:jog?0xffffff:0x000000,emissiveMap:jog?tex:null,emissiveIntensity:jog?.12:0}));
      corpo.position.y=.08+h/2;corpo.userData.billboard=true;
    }
    gr.add(corpo);
    // etiqueta de nome, pendurada logo abaixo da base
    const lc=document.createElement('canvas');lc.width=256;lc.height=56;const lx=lc.getContext('2d');lx.fillStyle='rgba(0,0,0,.72)';lx.beginPath();lx.roundRect?lx.roundRect(4,4,248,48,10):lx.rect(4,4,248,48);lx.fill();
    lx.fillStyle='#f2f2f2';lx.font='600 28px Oswald,sans-serif';lx.textAlign='center';lx.textBaseline='middle';lx.fillText(tk.nome||'',128,30,230);
    const lt=new THREE.CanvasTexture(lc);lt.encoding=THREE.sRGBEncoding;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:lt,depthTest:false,transparent:true}));sp.center.set(.5,1);sp.scale.set(Math.max(1.6,r*1.6),Math.max(1.6,r*1.6)*56/256,1);sp.position.set(0,.02,r*.2);sp.renderOrder=10;gr.add(sp);
    gr.position.set(tk.x,0,tk.y);this.grupo.add(gr);
    const o={gr,corpo,alpha:1,sig:this.sigTk(tk)};this.toks.set(tk.id,o);return o;
  },
  /* luzes por token */
  sincLuzes(){
    const fontes=Luz.fontes,ids=new Set(fontes.map(f=>f.tk.id)),porId=new Map(fontes.map(f=>[f.tk.id,f]));
    for(const[id,l]of this.luzes){if(!ids.has(id)||l.preset!==porId.get(id).p){this.scene.remove(l.luz);l.luz.target&&this.scene.remove(l.luz.target);l.luz.dispose?.();this.luzes.delete(id)}}
    const Q=this.Q();let sombras=0;
    const ordem=[...fontes].sort((a,b)=>(b.cone-a.cone));
    for(const f of ordem){
      let l=this.luzes.get(f.tk.id);
      const quer=!f.amb&&sombras<Q.sombras&&(f.cone||Q.pontoSombra);if(quer)sombras++;
      if(!l){const p=f.p;
        const luz=f.cone?new THREE.SpotLight(p.cor,p.intensity,p.distance,p.angle,p.penumbra,p.decay):new THREE.PointLight(p.cor,p.intensity,p.distance,p.decay);
        luz.shadow.bias=-.0005;luz.shadow.normalBias=.02;this.scene.add(luz);if(luz.target)this.scene.add(luz.target);
        l={luz,preset:f.p,sombra:null};this.luzes.set(f.tk.id,l)}
      if(l.sombra!==quer){l.luz.castShadow=quer;l.sombra=quer;l.luz.shadow.mapSize.set(f.cone?Q.mapa:Q.mapa/2,f.cone?Q.mapa:Q.mapa/2);if(l.luz.shadow.map){l.luz.shadow.map.dispose();l.luz.shadow.map=null}
        this.grupo.traverse(o=>{if(o.material&&o.material.needsUpdate!==undefined)o.material.needsUpdate=true});this.dirty=true}
      const P=f.p;l.luz.position.set(f.ox,1.4,f.oy);
      l.luz.intensity=P.intensity*f.f*this.K;
      if(f.cone){l.luz.target.position.set(f.ox+Math.cos(f.dir)*5,1.0,f.oy+Math.sin(f.dir)*5);l.luz.target.updateMatrixWorld()}
    }
  },
  K:.4,
  Q(){return({baixo:{sombras:2,mapa:256,pontoSombra:false,pr:1},medio:{sombras:3,mapa:512,pontoSombra:false,pr:1.25},alto:{sombras:5,mapa:1024,pontoSombra:true,pr:1.5}})[UI.qualidade]||{sombras:3,mapa:512,pontoSombra:false,pr:1.25}},
  aplicarQualidade(){if(!this.ok)return;const Q=this.Q();this.r.setPixelRatio(Math.min(devicePixelRatio||1,Q.pr)*Mesa.escala);this.luzes.forEach(l=>{l.sombra=null});this.r.setSize($('#stage').clientWidth,$('#stage').clientHeight,false);this.dirty=true;this.camera.aspect=Mesa.w/Mesa.h;this.camera.updateProjectionMatrix()},
  resize(){if(!this.ok)return;this.r.setPixelRatio(Math.min(devicePixelRatio||1,this.Q().pr)*Mesa.escala);this.r.setSize(Mesa.w,Mesa.h,false);this.camera.aspect=Mesa.w/Math.max(1,Mesa.h);this.camera.updateProjectionMatrix()},
  ponto(e,y=1){
    const r=this.r.domElement.getBoundingClientRect(),ndc=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);
    this.raio.setFromCamera(ndc,this.camera);this.plano.constant=-y;const p=new THREE.Vector3();
    return this.raio.ray.intersectPlane(this.plano,p)?p:null;
  },
  pickPorta(e){
    const r=this.r.domElement.getBoundingClientRect(),ndc=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);
    this.raio.setFromCamera(ndc,this.camera);const hit=this.raio.intersectObjects(this.portas.map(d=>d.folha),false)[0];
    return hit?hit.object.userData.porta:null;
  },
  down(e){
    FX.bip(1200,.02,.02);const r=this.r.domElement.getBoundingClientRect();
    const sx=e.clientX-r.left,sy=e.clientY-r.top;
    // botão do meio: arrastar a câmera; Shift + direito: girar em volta
    if(e.button===1||e.altKey||(e.button===2&&e.shiftKey)){Mesa.arrasto={tipo:'pan3',sx,sy,tx:this.cam.tx,tz:this.cam.tz,az:this.cam.az,orb:e.button===2};this.seguir=false;return}
    const p=this.ponto(e,0);if(!p)return;
    if(e.button===0&&!Mesa.pick(p.x,p.z)&&Mesa.ferramenta==='mover'){const dr=this.pickPorta(e);if(dr){Mesa.alternarPorta(dr,e.shiftKey);return}}
    Mesa.aoPressionar({button:e.button,shiftKey:e.shiftKey,altKey:false,code:''},sx,sy,p.x,p.z);
    if(Mesa.arrasto?.tipo==='pan'){Mesa.arrasto={tipo:'pan3',sx,sy,tx:this.cam.tx,tz:this.cam.tz,az:this.cam.az,orb:false};this.seguir=false}
  },
  move(e){
    if(Mesa.modoEf()!=='3d'||!this.ok)return;
    const r=this.r.domElement.getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top;
    const a=Mesa.arrasto;
    if(a?.tipo==='pan3'){
      if(a.orb){this.cam.az=a.az-(sx-a.sx)*.006}else{const k=this.cam.dist/700,c=Math.cos(this.cam.az),s=Math.sin(this.cam.az);const dx=-(sx-a.sx)*k,dz=-(sy-a.sy)*k*1.6;this.cam.tx=a.tx+dx*c+dz*s;this.cam.tz=a.tz-dx*s+dz*c}
      return}
    const p=this.ponto(e,a?.tipo==='token'?0:1);if(!p)return;
    Mesa.mouse.wx=p.x;Mesa.mouse.wy=p.z;Mesa.mouse.mov=performance.now();
    if(a)Mesa.aoMover(e,sx,sy,p.x,p.z);
    else if(Mesa.mouse.dentro!==false){const q=this.ponto(e,0);if(q){const t=Mesa.pick(q.x,q.z);this.r.domElement.style.cursor=(t||this.pickPorta(e))?'pointer':'default'}}
  },
  frame(t,dt){
    const C=S.cena,mestre=verTudo();
    const cl=Luz.claridade(),per=Luz.periodo();
    this.U.uMestre.value=Math.max(mestre?.25:0,cl*.5);
    this.amb.intensity=Math.max(mestre?.2:(C.ambiente.luz_ambiente??.02),per==='dia'?1.05:per==='tarde'?.55:0);
    this.amb.color.setHex(per==='tarde'?0xffd9b0:0xffffff);
    if(this.chaoSig!==this.sigChao())this.atualizarChao();
    if(this.memTex&&this.memTex.image.data!==Luz.mem){this.reconstruir()}
    const tk=Mesa.controlado();
    if(this.seguir&&!tk){this.seguir=false;App.camBtn?.();this.cam.tx=C.largura/2;this.cam.tz=C.altura/2}
    if(this.seguir&&tk){this.cam.tx=lerp(this.cam.tx,tk.x,1-Math.exp(-5*dt));this.cam.tz=lerp(this.cam.tz,tk.y,1-Math.exp(-5*dt))}
    const cp=Math.cos(this.cam.pitch),d=this.cam.dist;
    this.camera.position.set(this.cam.tx+Math.sin(this.cam.az)*d*cp,d*Math.sin(this.cam.pitch),this.cam.tz+Math.cos(this.cam.az)*d*cp);
    this.camera.lookAt(this.cam.tx,0,this.cam.tz);
    // portas giram até o ângulo alvo
    for(const d of this.portas){const alvo=d.p.aberta?-(d.th+Math.PI/2):-d.th;if(Math.abs(alvo-d.ang)>.003){d.ang=lerp(d.ang,alvo,1-Math.exp(-9*dt));d.piv.rotation.y=d.ang;this.dirty=true}}
    // tokens: recria o que mudou, remove o que saiu
    const ids=new Set(C.tokens.map(t=>t.id));
    for(const[id,o]of this.toks)if(!ids.has(id)){this.grupo.remove(o.gr);this.toks.delete(id)}
    for(const t2 of C.tokens){let o=this.toks.get(t2.id);
      if(o&&o.sig!==this.sigTk(t2)){this.grupo.remove(o.gr);this.toks.delete(t2.id);o=null}
      if(!o)o=this.criarToken(t2);
      o.gr.position.x=lerp(o.gr.position.x,t2.x,1-Math.exp(-18*dt));o.gr.position.z=lerp(o.gr.position.z,t2.y,1-Math.exp(-18*dt));
      if(o.corpo.userData.billboard)o.corpo.rotation.y=Math.atan2(this.camera.position.x-o.gr.position.x,this.camera.position.z-o.gr.position.z);
      const a=verTudo()||t2.tipo==='jogador'?1:Math.min(1,Mesa.vis.get(t2.id)||0);
      if(Math.abs(a-o.alpha)>.01){o.alpha=a;o.gr.visible=a>.02;o.gr.traverse(m=>{if(m.material){m.material.transparent=true;m.material.opacity=a}})}
    }
    this.sincLuzes();
    let h='';for(const f of Luz.fontes)h+=f.ox.toFixed(2)+f.oy.toFixed(2)+f.dir.toFixed(2);
    if(h!==this.hashLuz||this.dirty){this.hashLuz=h;this.r.shadowMap.needsUpdate=true;this.dirty=false}
    if(t-this.tPoeira>100){this.tPoeira=t;this.poeiraTick(t)}
    this.r.render(this.scene,this.camera);
  },
  poeiraTick(t){
    if(!this.poeira)return;const pos=this.poeira.geometry.attributes.position,col=this.poeira.geometry.attributes.color,segs=Luz.segs();
    const n=UI.qualidade==='baixo'?60:pos.count;
    for(let i=0;i<pos.count;i++){
      if(i>=n){col.setXYZ(i,0,0,0);continue}
      pos.setY(i,.2+((pos.getY(i)-.2+.0025)%2.3));pos.setX(i,pos.getX(i)+Math.sin(t/2000+i)*.004);
      let b=0;const px=pos.getX(i),pz=pos.getZ(i);
      for(const f of Luz.fontes){const dx=px-f.ox,dy=pz-f.oy;if(dx*dx+dy*dy>f.range*f.range)continue;if(f.cone&&Math.abs(wrapAng(Math.atan2(dy,dx)-f.dir))>f.half)continue;if(Luz.bloqueado(f.ox,f.oy,px,pz,segs))continue;b=Math.max(b,.55*f.f*(1-Math.hypot(dx,dy)/f.range))}
      col.setXYZ(i,b,b*.95,b*.85)}
    pos.needsUpdate=col.needsUpdate=true;
  }
};
