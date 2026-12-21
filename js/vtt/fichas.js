'use strict';
/* ============================================================
   Fichas: lê as fichas REAIS do site (agentes/{jogador}/{id} + fichas/{id}/estado),
   mantém tudo ao vivo e aplica as mesmas regras de rolagem da ficha.html.
   ============================================================ */
const PERICIAS=[
  {nome:'Acrobacia',atrib:'AGI'},{nome:'Adestramento',atrib:'PRE'},{nome:'Artes',atrib:'PRE'},{nome:'Atletismo',atrib:'FOR'},
  {nome:'Atualidades',atrib:'INT'},{nome:'Ciências',atrib:'INT'},{nome:'Crime',atrib:'AGI'},{nome:'Diplomacia',atrib:'PRE'},
  {nome:'Enganação',atrib:'PRE'},{nome:'Fortitude',atrib:'VIG'},{nome:'Furtividade',atrib:'AGI'},{nome:'Iniciativa',atrib:'AGI'},
  {nome:'Intimidação',atrib:'PRE'},{nome:'Intuição',atrib:'PRE'},{nome:'Investigação',atrib:'INT'},{nome:'Luta',atrib:'FOR'},
  {nome:'Medicina',atrib:'INT'},{nome:'Ocultismo',atrib:'INT'},{nome:'Percepção',atrib:'PRE'},{nome:'Pilotagem',atrib:'AGI'},
  {nome:'Pontaria',atrib:'AGI'},{nome:'Profissão',atrib:'INT'},{nome:'Reflexos',atrib:'AGI'},{nome:'Religião',atrib:'PRE'},
  {nome:'Sobrevivência',atrib:'INT'},{nome:'Tática',atrib:'INT'},{nome:'Tecnologia',atrib:'INT'},{nome:'Vontade',atrib:'PRE'}
];
const ATRIBS=['AGI','FOR','INT','PRE','VIG'];
const ATRIB_NOME={AGI:'Agilidade',FOR:'Força',INT:'Intelecto',PRE:'Presença',VIG:'Vigor'};
/* condições da ficha.html (nome, cor, grupo, descrição) */
const CONDICOES=[
  ['Sangrando','#e84040','fis','Perde 1d4 PV no início de cada turno. Cura: Medicina DT 15 ou +10 PV curados.'],
  ['Queimando','#ff8c1a','fis','Perde 1d6 de dano de Fogo no início de cada turno. Gastar ação padrão apagando ou ser banhado em água.'],
  ['Envenenado','#7ddc5a','fis','Perde 1d6 de dano no início de cada turno (tipo conforme veneno). Fortitude DT do veneno para remover.'],
  ['Cego','#8a8a8a','fis','Não enxerga. –5 em testes de perícia que dependam de visão. Ataques sofrem –5 e alvos têm +5 na Defesa.'],
  ['Surdo','#8a8a8a','fis','Não ouve. Falha automática em testes de Percepção auditiva. –5 em testes que dependam de ouvir.'],
  ['Imobilizado','#c9a24a','fis','Não pode se mover. –5 na Defesa. Ataques corpo a corpo têm +5 de bônus contra você.'],
  ['Agarrado','#c9a24a','fis','Não pode se mover ou fazer ações padrão. Pode gastar ação padrão para tentar se soltar.'],
  ['Caído','#c9a24a','fis','–5 em ataques corpo a corpo. Atacantes adjacentes têm +5 de bônus. Gastar ação de movimento para se levantar.'],
  ['Lento','#888','fis','Deslocamento reduzido à metade. Não pode usar reações.'],
  ['Paralisado','#c9a24a','fis','Não pode agir. –5 na Defesa. Ataques corpo a corpo contra você são críticos automáticos.'],
  ['Abalado','#d070ff','men','–2 em todos os testes e rolagens de dano enquanto durar.'],
  ['Apavorado','#d070ff','men','–5 em todos os testes e rolagens de dano. Deve fugir da fonte do medo se puder.'],
  ['Em Pânico','#d070ff','men','Fica com 0 PV e perde a consciência. Quando recuperar consciência, fica apavorado.'],
  ['Alucinando','#d070ff','men','O mestre descreve a realidade de forma distorcida. –2 em todos os testes de Percepção.'],
  ['Confuso','#d070ff','men','No início do turno, role 1d6: 1–2 age aleatoriamente, 3–4 fica pasmo, 5–6 age normalmente.'],
  ['Surpreso','#4fc3f7','est','Perde a ação de reação e fica desprevenido no primeiro turno de combate.'],
  ['Exausto','#4fc3f7','est','–2 em todos os testes, rolagens de dano e Defesa. Acumular 2 condições de exaustão deixa inconsciente.'],
  ['Fascinado','#4fc3f7','est','Fica parado, olhando para a fonte de fascinação. –5 em testes de Percepção contra outras ameaças.'],
  ['Maldito','#4fc3f7','est','Efeito específico do ritual ou criatura responsável. Geralmente penalidades a testes ou vulnerabilidades.'],
  ['Atordoado','#4fc3f7','est','Perde todas as ações no turno (mas pode usar reações). –2 na Defesa.'],
  ['Inconsciente','#4fc3f7','est','Não pode agir, fica caído e perde a consciência. –5 na Defesa contra ataques corpo a corpo.'],
  ['Morrendo','#b00020','est','Está com 0 PV. Deve fazer teste de Fortitude DT 15 no início de cada turno ou morrer.']
];
const condInfo=n=>{const c=CONDICOES.find(c=>c[0]===n);return c?{nome:c[0],cor:c[1],grupo:c[2],desc:c[3]}:null};

/* regra de rolagem idêntica à da ficha.html: v<=0 → 2d20 pior; v>=1 → v d20 melhor (1 dado se v=1) */
function rolarSistemaOP(v){
  const qtd=v<=0?2:Math.max(1,v);
  const dados=Array.from({length:qtd},()=>1+Math.floor(secureRandom()*20));
  const usado=v<=0?Math.min(...dados):Math.max(...dados);
  const modo=v<=0?'pior':v>=2?'melhor':'';
  const detalhe=dados.length>1?`${qtd}d20[${dados.join(', ')}] → ${modo} = ${usado}`:`d20[${usado}]`;
  return{total:usado,dados,usado,detalhe,tipo:usado===20?'critico':usado===1?'falha':'normal'};
}
function rolarExpressao(expr){
  const toks=String(expr).replace(/\s+/g,'').match(/[+-]?(\d+d\d+|\d+)/gi);if(!toks)return null;
  let total=0;const partes=[],dados=[];
  toks.forEach((t,i)=>{const neg=t[0]==='-',corpo=(neg||t[0]==='+')?t.slice(1):t,sin=i===0?(neg?'-':''):(neg?' - ':' + ');
    const md=corpo.match(/^(\d+)d(\d+)$/i);
    if(md){const q=clamp(+md[1],1,20),l=Math.max(2,+md[2]);const r=Array.from({length:q},()=>1+Math.floor(secureRandom()*l));const s=r.reduce((a,b)=>a+b,0);total+=neg?-s:s;dados.push(...r);partes.push(`${sin}[${r.join(',')}]`)}
    else{const v=parseInt(corpo,10)||0;total+=neg?-v:v;partes.push(`${sin}${v}`)}});
  return{total,detalhe:partes.join('').trim(),dados};
}

const Fichas={
  mapa:{},unsubs:{},prontos:false,
  iniciar(){
    Net.agentes(lista=>{
      const vivos=new Set();
      for(const a of lista){
        if(!Net.mestre&&(a.playerUid||'')!==Net.uid)continue;   // jogador nunca carrega a ficha dos outros
        const id=String(a.fichaLocalId??a.id??a.docId);vivos.add(id);
        const m=this.mapa[id]||(this.mapa[id]={id,ag:{},est:{},doc:a});m.doc=a;
        if(!this.unsubs[id]){
          const nome=a.playerNome||'';
          const u1=Net.on(`agentes/${nome}/${id}`,v=>{m.ag=v||{};this._mudou(id)});
          const u2=Net.on(`fichas/${id}/estado`,v=>{m.est=v||{};this._mudou(id)});
          this.unsubs[id]=()=>{u1();u2()};
        }
      }
      for(const id of Object.keys(this.mapa))if(!vivos.has(id)){this.unsubs[id]?.();delete this.unsubs[id];delete this.mapa[id]}
      this.prontos=true;this._mudou();
    });
  },
  _t:0,
  _mudou(id){clearTimeout(this._t);this._t=setTimeout(()=>{this._cache=null;Bus.emit('fichas',id)},30)},
  ids(){return Object.keys(this.mapa)},
  lista(){if(!this._cache)this._cache=this.ids().map(id=>this.vm(id)).filter(Boolean).filter(f=>Net.mestre||f.playerUid===Net.uid).sort((a,b)=>a.nome.localeCompare(b.nome));return this._cache},
  minhas(){return this.lista().filter(f=>f.playerUid===Net.uid)},
  ehMeu(id){if(id==null||id==='')return false;const f=this.pegar(id);return !!f&&f.playerUid===Net.uid},
  ativoId(){const m=this.minhas();return m.find(f=>f.id===String(UI.ativo))?.id||m[0]?.id||''},
  pegar(id){return this.lista().find(f=>f.id===String(id))||null},
  /* view-model: junta cadastro, estado e valores derivados */
  vm(id){
    const m=this.mapa[id];if(!m)return null;const a={...m.doc,...m.ag},e=m.est||{};
    const at=a.atributos||{};const A={};ATRIBS.forEach(k=>A[k]=+at[k]||0);
    const vida=e.vida||{atual:20,max:20},san=e.san||{atual:20,max:20},esf=e.esf||{atual:10,max:10},prog=e.progressao||{};
    const per=PERICIAS.map(p=>{const s=(e.pericias||{})[p.nome]||{};const treinada=!!s.treinada,bonus=(+s.bonus||0)+(+s.outros||0);return{nome:p.nome,atrib:p.atrib,treinada,bonus,total:(treinada?5:0)+bonus}});
    const agi=A.AGI;const refl=per.find(p=>p.nome==='Reflexos');
    return{
      id:String(id),nome:a.nome||'Sem nome',codinome:a.codinome||'',classe:a.classe||'',origem:a.origem||'',trilha:a.trilha||'',nivel:a.nivel||1,
      sistema:a.sistema||'op',nex:prog.nex||a.nex||'5%',foto:a.fotoCostum||a.foto||'',playerUid:m.doc.playerUid||a.playerUid||'',playerNome:m.doc.playerNome||'',
      attr:A,attrN:A,
      pv:vida.atual??0,pvMax:vida.max??0,san:san.atual??0,sanMax:san.max??0,pe:esf.atual??0,peMax:esf.max??0,
      defesa:10+agi,desl:prog.desl||'9m',peTurno:prog.pe??'',inic:agi+(refl?refl.total:0),
      pericias:per,ataques:e.ataques||[],inventario:e.inventario||[],habilidades:e.habilidadesPersonagem||[],rituais:e.rituaisPersonagem||[],
      descricao:e.descricao||{},raw:m
    };
  },
  /* ---------- escrita direta nos dados do site ---------- */
  ajustar(id,rec,delta,origem='manual'){
    const f=this.pegar(id);if(!f)return;
    const key={pv:'vida',pe:'esf',san:'san'}[rec];const max={pv:f.pvMax,pe:f.peMax,san:f.sanMax}[rec];
    const antes=f[rec];const novo=clamp(antes+delta,0,max);const real=novo-antes;if(!real)return;
    Net.set(`fichas/${id}/estado/${key}/atual`,novo);
    const m=this.mapa[id];m.est={...m.est,[key]:{...(m.est[key]||{}),atual:novo}};this._mudou(id);
    Sync.evento({tipo:'dano',alvo:f.nome,medidor:rec.toUpperCase(),valor:real,txt:`${f.nome}: ${rec.toUpperCase()} ${real>0?'+':''}${real}${origem!=='manual'?' ('+origem+')':''}`});
    if(rec==='san'&&real<0)Bus.emit('san');
  },
  /* ---------- rolagens ---------- */
  _publicar(f,rotulo,r,secreta,extra){
    const ev={tipo:'roll',quem:f.nome,rotulo,dados:r.dados,usado:r.usado??r.total,total:r.total,detalhe:r.detalhe,crit:r.tipo,secreta:!!secreta,...extra};
    Sync.evento(ev);Bus.emit('rolagem',ev);
    if(!secreta)Net.publicarEscudo(f.nome,rotulo,r.detalhe,r.total);
    return ev;
  },
  rolarAtributo(id,k,secreta=false){const f=this.pegar(id);if(!f)return null;const r=rolarSistemaOP(f.attr[k]);return this._publicar(f,`Teste de ${ATRIB_NOME[k]}`,r,secreta)},
  rolarPericia(id,nome,{secreta=false,rotulo,extra=0}={}){
    const f=this.pegar(id);if(!f)return null;const p=f.pericias.find(x=>x.nome===nome);if(!p)return null;
    const r0=rolarSistemaOP(f.attr[p.atrib]);const treino=p.treinada?5:0;const total=r0.total+p.total+extra;
    const partes=[r0.detalhe];if(treino)partes.push(`+${treino} treino`);if(p.bonus)partes.push(`${p.bonus>0?'+':''}${p.bonus} bônus`);if(extra)partes.push(`${extra>0?'+':''}${extra} situação`);
    return this._publicar(f,rotulo||`${nome} (${p.atrib} ${f.attr[p.atrib]})`,{...r0,total,detalhe:partes.join(' ')},secreta);
  },
  rolarAtaque(id,i){const f=this.pegar(id);const a=f?.ataques?.[i];if(!a)return null;const r=rolarExpressao(a.dano);if(!r)return null;return this._publicar(f,`Ataque: ${a.nome}`,{...r,usado:r.total,tipo:'normal',detalhe:`${a.dano} → ${r.detalhe}`},false)},
  rolarLivre(quem,expr,secreta=false){const r=rolarExpressao(expr);if(!r){toast('Use o formato 2d6+3');return null}
    return this._publicar({nome:quem},expr,{...r,usado:r.total,tipo:'normal',detalhe:r.detalhe},secreta)},
  /* ---------- exemplos para o modo demonstração (mesmo formato do site) ---------- */
  semearDemo(){
    const mk=(id,uid,nome,cod,classe,origem,nex,at,tr,vida,san,esf,extra={})=>({
      doc:{fichaLocalId:id,playerUid:uid,playerNome:nome.split(' ')[0],nome,codinome:cod,classe,origem,nivel:Math.round(parseInt(nex)/5)||1,foto:''},
      ag:{id,nome,codinome:cod,classe,origem,nivel:Math.round(parseInt(nex)/5)||1,atributos:at,fotoCostum:''},
      est:{vida:{atual:vida[0],max:vida[1]},san:{atual:san[0],max:san[1]},esf:{atual:esf[0],max:esf[1]},
        pericias:Object.fromEntries(tr.map(([n,b])=>[n,{treinada:true,bonus:b||0,outros:0}])),
        ataques:extra.ataques||[],inventario:extra.inv||[],habilidadesPersonagem:extra.hab||[],rituaisPersonagem:extra.rit||[],
        descricao:extra.desc||{},logRolagens:[],progressao:{nex,pe:extra.peT||4,desl:'9m'}}});
    const L=[
      mk('f_marina','demo-p1','Marina Valença','Véu','Ocultista','Acadêmica','35%',{AGI:2,FOR:1,INT:3,PRE:3,VIG:1},[['Ocultismo',5],['Investigação'],['Percepção'],['Vontade'],['Religião'],['Intuição']],[31,31],[40,50],[49,49],
        {ataques:[{nome:'Revólver .38',dano:'2d6',tipo:'Balístico'},{nome:'Faca ritual',dano:'1d4+1',tipo:'Corte'}],
         inv:[{nome:'Lanterna de mão',cat:'GERAL',qtd:1,desc:'Alcance 9 m.'},{nome:'Livro de rituais',cat:'GERAL',qtd:1,desc:''},{nome:'Revólver .38',cat:'ARMA',qtd:1,desc:'Calibre 38, 6 tiros.'}],
         hab:[{nome:'Escolhido pelo Outro Lado',descricao:'Você pode lançar rituais de 1º círculo.'},{nome:'Camuflar Ocultismo',descricao:'Conjura rituais sem componentes visíveis.'}],
         rit:[{nome:'Cicatrização',circulo:1,elemento:'Sangue'},{nome:'Terceiro Olho',circulo:1,elemento:'Conhecimento'}],
         desc:{personalidade:'Reservada, curiosa até o limite do medo.',ideal:'Entender o que existe do outro lado.',historia:'Ex-professora de antropologia recrutada depois do caso do arquivo de 1998.'},peT:7}),
      mk('f_caio','demo-p2','Caio Barros','Trovão','Combatente','Policial','35%',{AGI:3,FOR:3,INT:1,PRE:1,VIG:3},[['Luta',5],['Pontaria',5],['Fortitude'],['Atletismo'],['Reflexos'],['Tática']],[65,65],[30,30],[21,21],
        {ataques:[{nome:'Fuzil de assalto',dano:'2d8',tipo:'Balístico'},{nome:'Soco',dano:'1d3+3',tipo:'Impacto'}],
         inv:[{nome:'Lanterna tática',cat:'GERAL',qtd:1,desc:'Alcance 18 m.'},{nome:'Fuzil de assalto',cat:'ARMA',qtd:1,desc:''},{nome:'Colete leve',cat:'PROTEÇÃO',qtd:1,desc:'Defesa +5.'}],
         hab:[{nome:'Ataque Especial',descricao:'Gasta 2 PE para somar +5 no ataque.'}],rit:[],desc:{personalidade:'Direto, protetor.',ideal:'Ninguém fica para trás.'},peT:5}),
      mk('f_helena','demo-p3','Dra. Helena Prado','Bisturi','Especialista','Cientista','20%',{AGI:2,FOR:1,INT:4,PRE:2,VIG:2},[['Medicina',5],['Ciências'],['Investigação',5],['Percepção'],['Tecnologia'],['Atualidades']],[34,34],[39,39],[24,24],
        {ataques:[{nome:'Bisturi',dano:'1d4',tipo:'Corte'}],inv:[{nome:'Lanterna de mão',cat:'GERAL',qtd:1,desc:''},{nome:'Kit de medicina',cat:'GERAL',qtd:2,desc:'Cura 2d8.'}],
         hab:[{nome:'Eclético',descricao:'Pode gastar 2 PE para ser treinada em uma perícia por cena.'}],rit:[],desc:{personalidade:'Analítica, sem paciência para superstição.'},peT:4})
    ];
    const ag={};L.forEach(x=>{const id=x.doc.fichaLocalId;ag[id]={...x.doc};Net.set(`agentes/${x.doc.playerNome}/${id}`,x.ag);Net.set(`fichas/${id}/estado`,x.est)});
    Net.set('demo/agentes',ag);
  }
};
