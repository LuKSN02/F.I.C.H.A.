'use strict';
/* Imagens grandes (mapas, tokens, camada de pintura) ficam no IndexedDB; o estado guarda só o id. */
const Assets={
  db:null,mem:new Map(),imgs:new Map(),espera:new Map(),texs:new Map(),pronto:null,
  init(){
    this.pronto=new Promise(res=>{try{const r=indexedDB.open('ordem_vtt_assets',1);r.onupgradeneeded=()=>r.result.createObjectStore('a');r.onsuccess=()=>{this.db=r.result;res()};r.onerror=()=>res()}catch(e){res()}});
  },
  put(blob,semRede){const id=uid('a');this.guardar(id,blob);if(!semRede)this.subir(id,blob);return id},
  guardar(id,blob){this.mem.set(id,blob);this.pronto.then(()=>{try{this.db?.transaction('a','readwrite').objectStore('a').put(blob,id)}catch(e){}})},
  /* envia para a campanha: jogadores precisam das mesmas imagens */
  subir(id,blob){
    if(blob.size>4.5e6){toast('Imagem muito grande para compartilhar ('+(blob.size/1e6).toFixed(1)+' MB). Reduza o arquivo.');return}
    const fr=new FileReader();fr.onload=()=>Net.set(Net.v('assets/'+id),{d:fr.result,t:blob.type||'image/png'});fr.readAsDataURL(blob);
  },
  falhou:new Map(),
  apagar(id){if(!id)return;if(Net.mestre)Net.remove(Net.v('assets/'+id));this.mem.delete(id);this.imgs.delete(id);this.pronto.then(()=>{try{this.db?.transaction('a','readwrite').objectStore('a').delete(id)}catch(e){}})},
  blob(id){
    if(this.mem.has(id))return Promise.resolve(this.mem.get(id));
    return this.pronto.then(()=>new Promise(res=>{try{const r=this.db.transaction('a').objectStore('a').get(id);r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}}))
      .then(b=>{if(b)return b;
        if(this.falhou.get(id)>Date.now()-6000)return null;this.falhou.set(id,Date.now());
        return Net.get(Net.v('assets/'+id)).then(a=>a&&a.d?fetch(a.d).then(r=>r.blob()).then(bl=>{this.guardar(id,bl);return bl}):null).catch(()=>null)});
  },
  /* traz a foto da ficha (URL ou data URL do site) para o armazenamento de imagens */
  async deUrl(url){
    try{const bl=await fetch(url).then(r=>r.blob());const c=await new Promise((ok,er)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=er;i.src=URL.createObjectURL(bl)});
      const k=Math.min(1,512/Math.max(c.naturalWidth,c.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.round(c.naturalWidth*k);cv.height=Math.round(c.naturalHeight*k);cv.getContext('2d').drawImage(c,0,0,cv.width,cv.height);
      const out=await new Promise(r=>cv.toBlob(r,'image/webp',.9));return this.put(out)}catch(e){return null}
  },
  /* devolve a imagem pronta ou null; quando carregar, chama cb */
  pegar(id,cb){
    if(!id)return null;const e=this.imgs.get(id);if(e&&e.img)return e.img;
    if(cb)(this.espera.get(id)||this.espera.set(id,[]).get(id)).push(cb);
    if(!e){this.imgs.set(id,{img:null});
      this.blob(id).then(b=>{if(!b){this.imgs.delete(id);return}const im=new Image();im.onload=()=>{this.imgs.set(id,{img:im});(this.espera.get(id)||[]).forEach(f=>f(im));this.espera.delete(id);Bus.emit('asset',id)};im.src=URL.createObjectURL(b)})}
    return null;
  },
  textura(id,cb){
    if(this.texs.has(id))return this.texs.get(id);const im=this.pegar(id,cb);if(!im)return null;
    const t=new THREE.Texture(im);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;t.needsUpdate=true;this.texs.set(id,t);return t;
  },
  /* lê um arquivo de imagem, reduz se passar de max px e guarda; preserva transparência (PNG) */
  async arquivo(file,max=2048){
    const url=URL.createObjectURL(file);
    const im=await new Promise((ok,err)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>err(new Error('imagem inválida'));i.src=url});
    const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.max(1,Math.round(im.naturalWidth*k)),h=Math.max(1,Math.round(im.naturalHeight*k));
    let blob=file;
    const jpg=max>=1024&&file.size>1.2e6;if(k<1||jpg||!/png|webp|jpeg/.test(file.type)){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');if(jpg){g.fillStyle='#000';g.fillRect(0,0,w,h)}g.drawImage(im,0,0,w,h);blob=await new Promise(r=>c.toBlob(r,jpg?'image/jpeg':'image/png',.86))}
    URL.revokeObjectURL(url);
    const id=this.put(blob);this.imgs.set(id,{img:im.complete?im:null});
    return{id,w,h,nome:file.name.replace(/\.[^.]+$/,'')};
  },
  /* guarda um canvas (camada de pintura) trocando o asset antigo */
  async canvas(c,antigo){const blob=await new Promise(r=>c.toBlob(r,'image/png'));if(antigo)this.apagar(antigo);const id=this.put(blob);this.imgs.delete(id);return id}
};
Assets.init();
