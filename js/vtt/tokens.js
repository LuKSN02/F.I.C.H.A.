'use strict';
/* Tokens: imagem própria, tamanho real, estilo e painel de edição. */
const TAMANHOS=[['Mínimo',.5],['Médio',1],['Grande',2],['Enorme',3],['Imenso',4],['Colossal',6]];
const Tokens={
  init(){
    this.j=janela('janToken','TOKEN',Math.max(8,innerWidth-680),120,el('div',{id:'pToken'}),false);this.j.style.display='none';this.j.style.width='290px';
    Bus.on('selecao',()=>this.painel(true));Bus.on('cenaTrocada',()=>this.painel(true));
    Bus.on('change',t=>{if(['cena','remoto','ficha'].includes(t))this.painel(false)});
    const st=$('#stage');
    st.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'});
    st.addEventListener('drop',e=>{e.preventDefault();this.soltar(e)});
  },
  alvo(){const t=UI.sel?tokenDe(UI.sel):Mesa.controlado();return t&&Mesa.pode(t)?t:null},
  /* cria token a partir de uma imagem */
  async novo(file,x,y,tipo='npc'){
    try{const a=await Assets.arquivo(file,768);const C=S.cena;
      const tk={id:uid('t'),nome:a.nome.slice(0,24)||'Token',tipo,x,y,rot:0,cor:tipo==='ameaca'?'#B3121B':'#C9A24A',visual:'standee',estilo:'livre',tam:1,img:a.id,luz:null,ligada:false};
      [tk.x,tk.y]=Mesa.snap(tk,x,y);C.tokens.push(tk);UI.sel=tk.id;commit('cena');Bus.emit('selecao');return tk;
    }catch(e){toast('Não consegui ler essa imagem.')}
  },
  async soltar(e){
    const arqs=[...e.dataTransfer.files].filter(f=>f.type.startsWith('image/'));if(!arqs.length){toast('Solte arquivos de imagem (PNG, JPG ou WebP).');return}
    const w=Mesa.mundoDe(e);if(!w)return;const C=S.cena;
    const sob=Mesa.pick(w.x,w.y);
    if(sob&&Mesa.pode(sob)){await this.definirImagem(sob,arqs[0]);return}
    if(!ehMestre()){toast('Só o Mestre cria tokens. Solte a imagem sobre o seu token.');return}
    for(let i=0;i<arqs.length;i++)await this.novo(arqs[i],w.x+i*C.grade,w.y);
  },
  async definirImagem(tk,file){
    try{const a=await Assets.arquivo(file,768);if(tk.img)Assets.apagar(tk.img);tk.img=a.id;if(tk.estilo==='livre'||tk.estilo==null)tk.estilo=tk.estilo||'circulo';commit('cena');}catch(e){toast('Não consegui ler essa imagem.')}
  },
  /* ----- painel ----- */
  painel(forcar){
    const p=$('#pToken');if(!p)return;const tk=this.alvo();
    if(!tk||!ehMestre()||Editor.ativo||UI.view!=='mesa'){this.j.style.display='none';return}
    this.j.style.display='';this.j.querySelector('header span').textContent='Token · '+tk.nome;
    const foco=p.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName);if(foco&&!forcar)return;
    p.innerHTML='';const m=ehMestre(),C=S.cena;
    const salvar=()=>commit('cena');
    const num=(v,min,max,step,fn,w=60)=>{const i=el('input',{type:'number',value:v,min,max,step,style:`width:${w}px`});i.onchange=()=>fn(+i.value);return i};
    const lista=m?el('select',{},...C.tokens.map(t=>el('option',{value:t.id,selected:t.id===tk.id},`${t.nome} (${t.tipo})`))):null;
    if(lista)lista.onchange=()=>{UI.sel=lista.value;Bus.emit('selecao');Mesa.centrar()};
    const nome=el('input',{type:'text',value:tk.nome,style:'flex:1',onchange:e=>{tk.nome=e.target.value||'Token';salvar()}});
    const tipo=m?el('select',{onchange:e=>{tk.tipo=e.target.value;salvar()}},...[['jogador','Jogador'],['npc','NPC'],['ameaca','Ameaça']].map(([k,r])=>el('option',{value:k,selected:tk.tipo===k},r))):null;
    const arq=el('input',{type:'file',accept:'image/*',hidden:true});arq.onchange=async()=>{if(arq.files[0])await this.definirImagem(tk,arq.files[0]);arq.value=''};
    const estilos=[['circulo','Círculo'],['hex','Hexágono'],['livre','Livre']];
    const dm=(tk.tam*C.grade);
    p.append(lista||'',el('div',{class:'linha'},nome,tipo||''),
      el('div',{class:'linha'},el('button',{class:'btn mini on',onclick:()=>arq.click()},tk.img?'Trocar imagem':'Escolher imagem'),tk.img?el('button',{class:'btn mini',onclick:()=>{Assets.apagar(tk.img);delete tk.img;salvar()}},'Remover'):'',arq),
      el('div',{class:'dim',style:'font-size:11px'},'Também dá para soltar uma imagem sobre o token no mapa.'),
      el('div',{class:'linha'},el('span',{class:'dim'},'Moldura'),el('div',{class:'seg'},...estilos.map(([k,r])=>el('button',{class:'btn mini'+(tk.estilo===k?' on':''),onclick:()=>{tk.estilo=k;salvar()}},r)))),
      el('div',{class:'linha'},el('label',{class:'linha dim'},el('input',{type:'checkbox',checked:!!tk.corpo||tk.estilo==='livre',disabled:tk.estilo==='livre',onchange:e=>{tk.corpo=e.target.checked;salvar()}}),'corpo inteiro no 3D'),
        tk.estilo==='livre'?el('label',{class:'linha dim'},el('input',{type:'checkbox',checked:!!tk.girar,onchange:e=>{tk.girar=e.target.checked;salvar()}}),'gira com o feixe'):''),
      el('h3',{},'Tamanho real'),
      el('div',{class:'linha'},...TAMANHOS.map(([r,v])=>el('button',{class:'btn mini'+(tk.tam===v?' on':''),title:`${v} casa(s)`,onclick:()=>{tk.tam=v;[tk.x,tk.y]=Mesa.snap(tk,tk.x,tk.y);salvar()}},r))),
      el('div',{class:'linha'},el('label',{class:'linha dim'},'casas',num(tk.tam,.25,12,.25,v=>{tk.tam=clamp(v||1,.25,12);salvar()})),el('span',{class:'mono'},`${dm.toFixed(1)} m de diâmetro · ${Math.max(1,Math.round(tk.tam))}×${Math.max(1,Math.round(tk.tam))}`)),
      el('div',{class:'linha'},el('label',{class:'linha dim'},'altura 3D (m)',num(tk.alt||'',.2,20,.1,v=>{if(v>0)tk.alt=v;else delete tk.alt;salvar()})),el('span',{class:'dim',style:'font-size:11px'},'vazio = automática')),
      el('div',{class:'dim',style:'font-size:11px'},'No mapa 2D, arraste a alça vermelha do token para redimensionar.'),
      el('h3',{},'Lanterna'),
      el('div',{class:'linha'},(()=>{const s=el('select',{},el('option',{value:''},'sem lanterna'),...Object.entries(PRESETS).map(([k,v])=>el('option',{value:k,selected:tk.luz===k},v.nome)));s.onchange=()=>{tk.luz=s.value||null;if(!tk.luz)tk.ligada=false;salvar()};return s})(),
        el('button',{class:'btn mini'+(tk.ligada&&tk.luz?' on':''),disabled:!tk.luz,onclick:()=>Mesa.alternarLuz(tk)},tk.ligada?'Desligar':'Ligar')),
      el('div',{class:'dim',style:'font-size:11px'},'Clique no token ou aperte L para ligar. Segure o botão direito para apontar o feixe.'),
      tk.luz?el('label',{class:'f'},'Bateria',el('input',{type:'range',min:0,max:1,step:.01,value:tk.bateria??1,onchange:e=>{tk.bateria=+e.target.value;salvar()}})):'',
      el('div',{class:'linha'},el('label',{class:'linha dim'},'cor',el('input',{type:'color',value:tk.cor||'#C9A24A',onchange:e=>{tk.cor=e.target.value;salvar()}})),el('label',{class:'linha dim'},'direção',num(Math.round(((tk.rot%360)+360)%360),0,359,5,v=>{tk.rot=v;salvar()},56))),
      m?el('div',{class:'linha'},el('button',{class:'btn mini',onclick:()=>{const n=JSON.parse(JSON.stringify(tk));n.id=uid('t');n.x+=C.grade;C.tokens.push(n);UI.sel=n.id;salvar();Bus.emit('selecao')}},'Duplicar'),
        el('button',{class:'btn mini perigo',onclick:e=>{if(e.target.dataset.s){C.tokens=C.tokens.filter(t=>t!==tk);if(tk.img)Assets.apagar(tk.img);UI.sel=null;salvar();Bus.emit('selecao')}else{e.target.dataset.s=1;e.target.textContent='Confirmar';setTimeout(()=>{e.target.dataset.s='';e.target.textContent='Excluir'},3000)}}},'Excluir')):'');
    const kids=[...p.childNodes];p.innerHTML='';let cur;const novo=n=>{cur=el('section',{class:'sec'},el('h4',{},n));p.append(cur)};novo('Aparência');
    for(const k of kids){if(k.tagName==='H3'){novo(k.textContent);continue}if(k.nodeType===1||k.textContent)cur.append(k)}
    for(const s of [...p.children])if(s.children.length<2)s.remove();
  },
  adicionar(){const i=el('input',{type:'file',accept:'image/*',multiple:true});i.onchange=async()=>{const c=Mesa.controlado();const C=S.cena;let cx=C.largura/2,cy=C.altura/2;
    if(Mesa.modoAtual==='2d'){cx=Mesa.cam.x+Mesa.w/Mesa.cam.z/2;cy=Mesa.cam.y+Mesa.h/Mesa.cam.z/2}else if(M3.ok){cx=M3.cam.tx;cy=M3.cam.tz}
    for(let k=0;k<i.files.length;k++)await this.novo(i.files[k],cx+k*C.grade,cy)};i.click()}
};
