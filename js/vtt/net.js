'use strict';
/* ============================================================
   Net: camada de rede da Mesa Virtual.
   - modo "fb": Firebase do próprio site (Auth + Firestore + Realtime Database).
   - modo "demo": árvore local (localStorage + BroadcastChannel), igual ao RTDB, para testar sem login.
   A API é a mesma nos dois: on / set / update / push / remove / get / agentes.
   Caminhos "vtt/<campanha>/..." guardam a mesa; "agentes/..." e "fichas/..." são os dados reais das fichas.
   ============================================================ */
const FB_CONFIG={
  apiKey:"AIzaSyBziPlsUPMpNleC0vezR1UfNXqbjiC9Rws",authDomain:"ficha-op-c9df8.firebaseapp.com",
  databaseURL:"https://ficha-op-c9df8-default-rtdb.firebaseio.com",projectId:"ficha-op-c9df8",
  storageBucket:"ficha-op-c9df8.firebasestorage.app",messagingSenderId:"5463680704",appId:"1:5463680704:web:3d6296c296699f4d41af25"
};
const FBV='10.12.0',FBU=`https://www.gstatic.com/firebasejs/${FBV}/`;

/* árvore em memória com a mesma semântica do RTDB (null apaga, caminhos com "/" em update) */
class Arvore{
  constructor(){this.d={};this.ls=new Map();this.n=0}
  _partes(p){return String(p).split('/').filter(Boolean)}
  get(p){let o=this.d;for(const k of this._partes(p)){if(o==null||typeof o!=='object')return null;o=o[k]}return o===undefined?null:o}
  _set(p,v){
    const ks=this._partes(p);if(!ks.length){this.d=v&&typeof v==='object'?v:{};return}
    const pilha=[this.d];let o=this.d;
    for(let i=0;i<ks.length-1;i++){
      if(o[ks[i]]==null||typeof o[ks[i]]!=='object'){if(v==null)return;o[ks[i]]={}}
      o=o[ks[i]];pilha.push(o);
    }
    const k=ks[ks.length-1];if(v==null)delete o[k];else o[k]=v;
    for(let i=ks.length-1;i>0;i--){if(Object.keys(pilha[i]).length===0)delete pilha[i-1][ks[i-1]];else break}
  }
  _pai(ks){let o=this.d;for(const k of ks){if(o==null)return null;o=o[k]}return o}
  aplicar(op){
    if(op.tipo==='set')this._set(op.p,op.v);
    else if(op.tipo==='update'){for(const[k,v]of Object.entries(op.v))this._set(op.p+'/'+k,v)}
    this.avisar(op.p,op.tipo==='update'?Object.keys(op.v).map(k=>op.p+'/'+k):[op.p]);
  }
  on(p,cb){const id=++this.n;this.ls.set(id,{p:this._partes(p).join('/'),cb});setTimeout(()=>cb(clone(this.get(p))),0);return()=>this.ls.delete(id)}
  avisar(base,caminhos){
    const ps=caminhos.map(c=>this._partes(c).join('/'));
    for(const l of [...this.ls.values()]){
      if(ps.some(c=>c===l.p||c.startsWith(l.p+'/')||l.p.startsWith(c+'/')||l.p===''))setTimeout(()=>l.cb(clone(this.get(l.p))),0);
    }
  }
}
const clone=v=>v==null?null:JSON.parse(JSON.stringify(v));

const Net={
  modo:'demo',uid:'demo-mestre',nome:'Mestre',cid:'demo',mestre:true,camp:{nome:'Campanha de demonstração'},_t:null,_rtdb:null,_F:null,_D:null,
  v(p){return `vtt/${this.cid}/${p}`},
  /* ---------- início ---------- */
  async iniciar(){
    const q=new URLSearchParams(location.search);this.cid=q.get('campanha')||'demo';
    const forcarDemo=q.get('demo')==='1'||!q.get('campanha');
    if(!forcarDemo){try{await this._iniciarFB();return}catch(e){console.error('[VTT] Firebase indisponível',e);if(this.erroFatal)throw e}}
    this._iniciarDemo();
  },
  async _iniciarFB(){
    const [A,F,D,Au]=await Promise.all([import(FBU+'firebase-app.js'),import(FBU+'firebase-firestore.js'),import(FBU+'firebase-database.js'),import(FBU+'firebase-auth.js')]);
    const app=A.getApps().length?A.getApps()[0]:A.initializeApp(FB_CONFIG);
    this._F=F;this._D=D;this._fs=F.getFirestore(app);this._rtdb=D.getDatabase(app);this._auth=Au.getAuth(app);this.modo='fb';
    const user=await new Promise(res=>{const un=Au.onAuthStateChanged(this._auth,u=>{un();res(u)})});
    if(!user){location.href='index.html';throw new Error('sem login')}
    this.uid=user.uid;this.nome=sessionStorage.getItem('ficha_user')||localStorage.getItem('ficha_user_ativo')||localStorage.getItem('ficha_user')||user.displayName||(user.email||'').split('@')[0]||'Agente';
    const snap=await F.getDoc(F.doc(this._fs,'campanhas',this.cid));
    if(!snap.exists()){this.erroFatal=true;throw new Error('Campanha não encontrada')}
    this.camp=snap.data();this.mestre=this.camp.mestreUid===user.uid;
    const membro=this.mestre||(this.camp.jogadoresUids||[]).includes(user.uid);
    if(!membro){this.erroFatal=true;throw new Error('Você não faz parte desta campanha')}
  },
  _iniciarDemo(){
    this.modo='demo';this.arv=new Arvore();
    try{const s=localStorage.getItem('vtt_demo_arvore');if(s)this.arv.d=JSON.parse(s)||{}}catch(e){}
    let tSalvar=0;const salvar=()=>{clearTimeout(tSalvar);tSalvar=setTimeout(()=>{try{localStorage.setItem('vtt_demo_arvore',JSON.stringify(this.arv.d))}catch(e){}},400)};
    this._salvar=salvar;
    try{this.bc=new BroadcastChannel('vtt-demo');this.bc.onmessage=e=>{this.arv.aplicar(e.data)}}catch(e){}
    this.camp={nome:'Hospital Santa Clara · demonstração',mestreUid:'demo-mestre'};
    this.uid=sessionStorage.getItem('vtt_demo_uid')||'demo-mestre';this.mestre=this.uid==='demo-mestre';
    this.nome=this.mestre?'Mestre':(DEMO_QUEM[this.uid]||'Agente');
    this.cid='demo';
  },
  trocarDemo(uid){sessionStorage.setItem('vtt_demo_uid',uid);this.uid=uid;this.mestre=uid==='demo-mestre';this.nome=this.mestre?'Mestre':(DEMO_QUEM[uid]||'Agente')},
  /* ---------- operações ---------- */
  on(p,cb){
    if(this.modo==='fb'){const D=this._D;return D.onValue(D.ref(this._rtdb,p),s=>cb(s.val()),e=>console.warn('[VTT] leitura negada em',p,e.code||e))}
    return this.arv.on(p,cb);
  },
  async get(p){
    if(this.modo==='fb'){const D=this._D;const s=await D.get(D.ref(this._rtdb,p));return s.val()}
    return clone(this.arv.get(p));
  },
  _op(op){this.arv.aplicar(op);this._salvar();try{this.bc?.postMessage(op)}catch(e){}},
  set(p,v){
    if(this.modo==='fb'){const D=this._D;return D.set(D.ref(this._rtdb,p),limpar(v)).catch(e=>this._erro(p,e))}
    this._op({tipo:'set',p,v:clone(v)});return Promise.resolve();
  },
  update(p,obj){
    if(this.modo==='fb'){const D=this._D;return D.update(D.ref(this._rtdb,p),limpar(obj)).catch(e=>this._erro(p,e))}
    this._op({tipo:'update',p,v:clone(obj)});return Promise.resolve();
  },
  remove(p){return this.set(p,null)},
  push(p,v){
    if(this.modo==='fb'){const D=this._D;const r=D.push(D.ref(this._rtdb,p));D.set(r,limpar(v)).catch(e=>this._erro(p,e));return r.key}
    const k='k'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);this._op({tipo:'set',p:p+'/'+k,v:clone(v)});return k;
  },
  _erro(p,e){console.warn('[VTT] gravação negada',p,e?.code||e);if(!this._avisou){this._avisou=true;Bus?.emit('erro-rede',p,e)}},
  presenca(info){
    const p=this.v('presence/'+this.uid);
    if(this.modo==='fb'){const D=this._D;const r=D.ref(this._rtdb,p);D.set(r,{...info,ts:Date.now()});D.onDisconnect(r).remove();setInterval(()=>D.set(r,{...info,ts:Date.now()}),45000)}
    else{this.set(p,{...info,ts:Date.now()});addEventListener('beforeunload',()=>this._op({tipo:'set',p,v:null}));setInterval(()=>this.set(p,{...info,ts:Date.now()}),20000)}
  },
  /* lista de agentes vinculados à campanha (Firestore) ou exemplos (demo) */
  agentes(cb){
    if(this.modo==='fb'){const F=this._F;return F.onSnapshot(F.collection(this._fs,'campanhas',this.cid,'agentes'),s=>{const l=[];s.forEach(d=>l.push({docId:d.id,...d.data()}));cb(l)},e=>{console.warn(e);cb([])})}
    return this.on('demo/agentes',v=>cb(Object.values(v||{})));
  },
  /* rolagem visível no Escudo do Mestre do site */
  publicarEscudo(autor,tipo,expr,total){
    const hora=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
    this.push(`campanhas_rolagens/${this.cid}`,{autor,tipo,dados:`[${expr}]`,total,hora,ts:Date.now()});
  }
};
/* RTDB não aceita undefined; remove */
function limpar(v){return v===undefined?null:JSON.parse(JSON.stringify(v,(k,x)=>x===undefined?null:x))}
const DEMO_QUEM={'demo-p1':'Marina','demo-p2':'Caio','demo-p3':'Helena'};
