'use strict';
/* ============================================================
   Sync: espelha o estado da mesa (S) na Realtime Database.
   vtt/<campanha>/meta | cenas/<id> | tokens/<cena>/<id> | mural | handouts | ini | log | pings | presence | memoria/<uid>/<cena>
   - O Mestre escreve cenas e tokens inteiros.
   - O jogador escreve só o que é dele: posição/luz/condições do próprio token, portas, mural, memória e eventos.
   ============================================================ */
const toArr=v=>v==null?[]:Array.isArray(v)?v:Object.values(v);
const Sync={
  aplicando:false,ligado:false,h:{cena:{},tok:{},tokCena:{},mural:'',hand:'',ini:''},recente:{},tokRemoto:null,primeiro:true,_t:0,_pend:new Set(),_vistos:new Set(),t0:Date.now(),online:{},
  marca(k){this.recente[k]=Date.now()},
  eco(k,ms=900){return Date.now()-(this.recente[k]||0)<ms},

  async iniciar(){
    const v=p=>Net.v(p);
    let resolver;const pronto=new Promise(r=>resolver=r);
    const limite=setTimeout(()=>resolver(),5000);
    let meta0=true;
    Net.on(v('meta'),m=>{
      if(meta0){meta0=false;clearTimeout(limite);
        if(m==null&&Net.mestre){
          S=estadoInicial(Net.modo==='demo');this.gravarTudo();
          if(Net.modo==='demo')Net.get('demo/agentes').then(a=>{if(!a)Fichas.semearDemo()});
        }
        this.ligado=true;resolver();
      }
      if(m&&m.cenaId&&m.cenaId!==S.cenaId&&!(Net.mestre&&this.eco('meta'))){S.cenaId=m.cenaId;Bus.emit('change','remoto')}
    });
    Net.on(v('cenas'),o=>this.recvCenas(o));
    Net.on(v('tokens'),o=>{this.tokRemoto=o||{};this.aplicarTokens()});
    Net.on(v('mural'),o=>{if(this.eco('mural'))return;if(!o)return;this._aplicando(()=>{S.mural=o;S.mural.cards=toArr(o.cards);S.mural.fios=toArr(o.fios);S.mural.cards.forEach(c=>{if(c.hotspots)c.hotspots=toArr(c.hotspots)});this.h.mural=JSON.stringify(S.mural)});Bus.emit('change','remoto-mural')});
    Net.on(v('handouts'),o=>{if(this.eco('hand'))return;this._aplicando(()=>{S.handouts=toArr(o);this.h.hand=JSON.stringify(S.handouts)});Bus.emit('change','remoto-mural')});
    Net.on(v('ini'),o=>{if(this.eco('ini'))return;this._aplicando(()=>{const i=o||{};S.ini={lista:toArr(i.lista),turno:i.turno||0,rodada:i.rodada||1,ativa:!!i.ativa};this.h.ini=JSON.stringify(S.ini)});Bus.emit('ini')});
    Net.on(v('log'),o=>this.recvLog(o));
    Net.on(v('pings'),o=>this.recvPings(o));
    Net.on(v('presence'),o=>{this.online=o||{};Bus.emit('online')});
    Net.presenca({nome:Net.nome,mestre:Net.mestre});
    await pronto;
  },
  _aplicando(fn){const a=this.aplicando;this.aplicando=true;try{fn()}finally{this.aplicando=a}},

  /* ---------- receber ---------- */
  recvCenas(o){
    if(!o)return;
    const ids=Object.keys(o);if(!ids.length)return;
    this._aplicando(()=>{
      const antigas=S.cenas;const novas=[];
      for(const id of ids.sort((a,b)=>(o[a].ord||0)-(o[b].ord||0))){
        if(Net.mestre&&this.eco('c:'+id,1500)){const ex=antigas.find(c=>c.id===id);if(ex){novas.push(ex);continue}}
        const r={...o[id]};const ex=antigas.find(c=>c.id===id);
        r.paredes=toArr(r.paredes).map(toArr);r.portas=toArr(r.portas);r.props=toArr(r.props);
        if(ex){for(const k of Object.keys(ex))if(!(k in r)&&k!=='tokens'&&k!=='memoria')delete ex[k];Object.assign(ex,r);novas.push(ex)}
        else{r.tokens=[];r.memoria='';novas.push(r);this.carregarMem(r)}
        this.h.cena[id]=JSON.stringify(this.geom(novas[novas.length-1]));
      }
      S.cenas=novas;S=armar(S);
    });
    this.aplicarTokens();Bus.emit('change','remoto-cena');
  },
  aplicarTokens(){
    const R=this.tokRemoto;if(!R)return;
    this._aplicando(()=>{
      for(const c of S.cenas){
        const rem=R[c.id]||{};const ids=new Set(Object.keys(rem));
        c.tokens=c.tokens.filter(t=>{
          if(ids.has(t.id))return true;
          return this.eco('t:'+t.id,1500);   // acabou de ser criado aqui e ainda não chegou
        });
        for(const id of ids){
          const r=rem[id];if(!r)continue;r.cond=toArr(r.cond);
          let t=c.tokens.find(x=>x.id===id);
          if(!t){t={...r};c.tokens.push(t);this.h.tok[id]=JSON.stringify(t);continue}
          if(this.eco('t:'+id)||(typeof Mesa!=='undefined'&&Mesa.arrasto?.id===id))continue;
          for(const k of Object.keys(t))if(!(k in r)&&!['x','y','rot'].includes(k))delete t[k];
          Object.assign(t,r);this.h.tok[id]=JSON.stringify(t);
        }
      }
    });
    Bus.emit('change','remoto-tokens');
  },
  recvLog(o){
    const lista=Object.entries(o||{}).map(([k,e])=>({id:k,...e})).sort((a,b)=>b.t-a.t).slice(0,250);
    const novos=lista.filter(e=>!this._vistos.has(e.id));lista.forEach(e=>this._vistos.add(e.id));
    S.log=lista;
    if(!this.primeiro)novos.reverse().forEach(e=>Bus.emit('log-novo',e));
    this.primeiro=false;Bus.emit('log');
    if(Net.mestre&&Object.keys(o||{}).length>320){const velhos=Object.entries(o).sort((a,b)=>a[1].t-b[1].t).slice(0,70);const up={};velhos.forEach(([k])=>up[k]=null);Net.update(Net.v('log'),up)}
  },
  recvPings(o){
    for(const[k,p]of Object.entries(o||{})){if(this._vistos.has('p'+k))continue;this._vistos.add('p'+k);if(Date.now()-p.t<6000)Bus.emit('ping',p)}
  },

  /* ---------- enviar ---------- */
  enviar(tag){
    this._pend.add(tag);if(this._t)return;
    const so_mov=[...this._pend].every(t=>t==='mov');
    this._t=setTimeout(()=>{this._t=0;const ts=new Set(this._pend);this._pend.clear();this.flush(ts)},so_mov?70:140);
  },
  geom(c){const{tokens,memoria,...g}=c;return g},
  flush(ts){
    if(!this.ligado)return;
    const up={};
    const cenaTag=ts.has('cena')||ts.has('geral');
    if(Net.mestre){
      if(cenaTag){
        S.cenas.forEach((c,i)=>{const g={...this.geom(c),ord:i};const j=JSON.stringify(this.geom(c))+i;if(this.h.cena[c.id+'#']!==j){this.h.cena[c.id+'#']=j;this.h.cena[c.id]=JSON.stringify(this.geom(c));this.marca('c:'+c.id);up['cenas/'+c.id]=g}});
        for(const id of Object.keys(this.h.cena))if(!id.endsWith('#')&&!S.cenas.some(c=>c.id===id)){delete this.h.cena[id];delete this.h.cena[id+'#'];up['cenas/'+id]=null;up['tokens/'+id]=null}
        this.marca('meta');up['meta']={cenaId:S.cenaId,v:3,por:Net.uid};
      }
      if(cenaTag||ts.has('mov')){
        for(const c of S.cenas){
          for(const t of c.tokens){const j=JSON.stringify(t);if(this.h.tok[t.id]!==j){this.h.tok[t.id]=j;this.marca('t:'+t.id);up[`tokens/${c.id}/${t.id}`]=t}}
          for(const t of c.tokens)this.h.tokCena[t.id]=c.id;
        }
        for(const id of Object.keys(this.h.tokCena)){if(!S.cenas.some(c=>c.tokens.some(t=>t.id===id))){up[`tokens/${this.h.tokCena[id]}/${id}`]=null;delete this.h.tok[id];delete this.h.tokCena[id]}}
      }
    }else if(cenaTag||ts.has('mov')){
      for(const c of S.cenas)for(const t of c.tokens){
        if(!(typeof Mesa!=='undefined'&&Mesa.pode(t)))continue;
        const f={x:t.x,y:t.y,rot:t.rot||0,ligada:!!t.ligada,bateria:t.bateria??1,cond:t.cond||[]};const j=JSON.stringify(f);
        if(this.h.tok[t.id+'@p']!==j){this.h.tok[t.id+'@p']=j;this.marca('t:'+t.id);for(const[k,v]of Object.entries(f))up[`tokens/${c.id}/${t.id}/${k}`]=v}
      }
      for(const c of S.cenas)c.portas.forEach((p,i)=>{const k=`${c.id}:${i}`;const s=''+!!p.aberta+!!p.trancada;if(this.h.cena['p'+k]===undefined)this.h.cena['p'+k]=s;else if(this.h.cena['p'+k]!==s){this.h.cena['p'+k]=s;up[`cenas/${c.id}/portas/${i}/aberta`]=!!p.aberta;this.marca('c:'+c.id)}});
    }
    if(ts.has('mural')||ts.has('geral')){
      const m=JSON.stringify(S.mural);if(m!==this.h.mural){this.h.mural=m;this.marca('mural');up['mural']=S.mural}
      const hd=JSON.stringify(S.handouts);if(hd!==this.h.hand){this.h.hand=hd;this.marca('hand');up['handouts']=S.handouts.length?S.handouts:null}
    }
    if(ts.has('ini')){const i=JSON.stringify(S.ini);if(i!==this.h.ini){this.h.ini=i;this.marca('ini');up['ini']=S.ini}}
    if(Object.keys(up).length)Net.update(Net.v(''),up);
    if(ts.has('mem'))this.salvarMem();
  },
  gravarTudo(){
    this.h={cena:{},tok:{},tokCena:{},mural:'',hand:'',ini:''};
    S.cenas.forEach((c,i)=>{this.h.cena[c.id]=JSON.stringify(this.geom(c));this.h.cena[c.id+'#']=this.h.cena[c.id]+i});
    const up={meta:{cenaId:S.cenaId,v:3,por:Net.uid},mural:S.mural,ini:S.ini};this.marca('meta');
    S.cenas.forEach((c,i)=>{up['cenas/'+c.id]={...this.geom(c),ord:i};c.tokens.forEach(t=>{this.h.tok[t.id]=JSON.stringify(t);this.h.tokCena[t.id]=c.id;up[`tokens/${c.id}/${t.id}`]=t})});
    this.h.mural=JSON.stringify(S.mural);this.h.ini=JSON.stringify(S.ini);
    Net.update(Net.v(''),up);
  },
  /* ---------- memória de exploração (por jogador) ---------- */
  _chaveMem(c){return `vtt_mem_${Net.cid}_${Net.uid}_${c.id}`},
  carregarMem(c){
    if(Net.mestre)return;
    try{c.memoria=localStorage.getItem(this._chaveMem(c))||''}catch(e){}
    if(!c.memoria)Net.get(Net.v(`memoria/${Net.uid}/${c.id}`)).then(m=>{if(m&&!c.memoria){c.memoria=m;if(c.id===S.cenaId&&typeof Luz!=='undefined')Luz.ajustar?.()}}).catch(()=>{});
  },
  _tm:0,
  salvarMem(){
    if(Net.mestre)return;clearTimeout(this._tm);
    this._tm=setTimeout(()=>{const c=S.cena;if(!c?.memoria)return;try{localStorage.setItem(this._chaveMem(c),c.memoria)}catch(e){}Net.set(Net.v(`memoria/${Net.uid}/${c.id}`),c.memoria)},4000);
  },
  /* ---------- eventos e pings ---------- */
  evento(ev){const e={t:Date.now(),por:Net.nome,uid:Net.uid,...ev};Net.push(Net.v('log'),e);return e},
  ping(x,y,cor){
    const k=Net.push(Net.v('pings'),{x,y,cena:S.cenaId,por:Net.nome,cor:cor||'#ff4444',t:Date.now()});
    setTimeout(()=>Net.remove(Net.v('pings/'+k)),6000);
  }
};
