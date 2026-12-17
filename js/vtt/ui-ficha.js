'use strict';
/* ============================================================
   Ficha dentro da mesa: mesmos dados e regras da ficha do site.
   FichaUI.montar(alvo, id, {compacta}) desenha a ficha completa ou a versão do painel lateral.
   ============================================================ */
const GRUPOS_COND={fis:'Físicas',men:'Mentais',est:'Estados'};
const FichaUI={
  filtro:'todas',situ:0,aba:{},
  podeEditar(id){return ehMestre()||Fichas.ehMeu(id)},
  tokenDaFicha(id){for(const c of S.cenas){const t=c.tokens.find(t=>t.jogador&&String(t.jogador)===String(id));if(t)return t}return null},
  alternarCond(id,nome){
    const tk=this.tokenDaFicha(id);if(!tk){toast('Esse personagem ainda não tem token na mesa.');return}
    tk.cond=tk.cond||[];const i=tk.cond.indexOf(nome);
    if(i>=0)tk.cond.splice(i,1);else tk.cond.push(nome);
    commit('mov');Sync.evento({tipo:'cond',txt:`${tk.nome}: ${i>=0?'saiu de':'ficou'} ${nome}`});
  },
  urlFicha(f){
    const camp=Net.cid||'';
    if(Fichas.ehMeu(f.id))return`ficha.html?id=${encodeURIComponent(f.id)}&campanha=${encodeURIComponent(camp)}`;
    return`ficha-view.html?fichaId=${encodeURIComponent(f.id)}&playerNome=${encodeURIComponent(f.playerNome||'')}&campanha=${encodeURIComponent(camp)}`;
  },
  abrirSite(f){
    if(Net.modo==='demo'){toast('No modo demonstração a ficha original do site não abre. Em campanhas reais ela abre aqui dentro.',4200);return}
    $('#fichaFrameT').textContent='Ficha completa · '+f.nome;$('#fichaIf').src=this.urlFicha(f);$('#fichaFrame').classList.add('on');
  },
  radar(f){
    const N=ATRIBS.length,R=62,cx=84,cy=82,max=Math.max(5,...Object.values(f.attr));
    const pt=(i,k)=>{const a=-Math.PI/2+i*2*Math.PI/N;return[cx+Math.cos(a)*R*k,cy+Math.sin(a)*R*k]};
    const poly=k=>ATRIBS.map((_,i)=>pt(i,k).map(n=>n.toFixed(1)).join(',')).join(' ');
    let g='';for(const k of [.33,.66,1])g+=`<polygon points="${poly(k)}" fill="none" stroke="var(--linha)" stroke-width="1"/>`;
    ATRIBS.forEach((_,i)=>{const[x,y]=pt(i,1);g+=`<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--linha)"/>`});
    const dados=ATRIBS.map((a,i)=>pt(i,Math.max(.04,f.attr[a]/max)).map(n=>n.toFixed(1)).join(',')).join(' ');
    g+=`<polygon points="${dados}" fill="rgba(var(--tema-glow-rgb),.28)" stroke="var(--sinal)" stroke-width="2"/>`;
    ATRIBS.forEach((a,i)=>{const[x,y]=pt(i,1.2);g+=`<text x="${x}" y="${y+4}" text-anchor="middle" fill="var(--osso)" font-family="Share Tech Mono" font-size="12">${a} ${f.attr[a]}</text>`});
    return`<svg viewBox="-12 0 192 170" class="radar">${g}</svg>`;
  },
  medidor(f,k,rot,v,max,cor,pode){
    const pc=max?clamp(v/max*100,0,100):0;
    const w=el('div',{class:'med2'},
      el('div',{class:'rot'},el('span',{},rot),el('b',{},`${v}/${max}`)),
      el('div',{class:'bar2'},el('i',{style:`width:${pc}%;background:${cor}`})),
      pode?el('div',{class:'ac'},...[[-5,'−5'],[-1,'−1'],[1,'+1'],[5,'+5']].map(([n,l])=>el('button',{class:'btn mini',onclick:()=>Fichas.ajustar(f.id,k,n,ehMestre()?'Mestre':'jogador')},l))):'');
    return w;
  },
  montar(alvo,id,{compacta=false}={}){
    const f=Fichas.pegar(id);alvo.innerHTML='';
    if(!f){alvo.append(el('div',{class:'vazio'},el('b',{},'Nenhum personagem selecionado'),el('p',{},Fichas.prontos?'Esta campanha ainda não tem agentes vinculados.':'Carregando fichas…')));return}
    const pode=this.podeEditar(f.id),tk=this.tokenDaFicha(f.id);
    const secoes=[];
    /* cabeçalho */
    const foto=f.foto?el('img',{src:f.foto,alt:'',class:'foto'}):el('div',{class:'foto ini'},(f.nome||'?')[0]);
    const estado=f.pv<=0?'Morrendo':f.pv<=f.pvMax/2?'Machucado':'';
    const cab=el('div',{class:'fcab'},foto,el('div',{class:'fid'},el('h2',{},f.nome),
      el('div',{class:'sub'},[f.codinome&&`"${f.codinome}"`,f.classe,f.origem,`NEX ${f.nex}`].filter(Boolean).join(' · '),estado?el('em',{},' · '+estado):''),
      el('div',{class:'linha'},el('button',{class:'btn mini on',onclick:()=>this.abrirSite(f)},'Abrir ficha completa'),
        tk?el('button',{class:'btn mini',onclick:()=>{UI.sel=tk.id;Bus.emit('selecao');App.ir('mesa');Mesa.focar()}},'Focar no token'):'')));
    secoes.push(cab);
    /* recursos */
    secoes.push(el('section',{class:'fs'},el('h4',{},'Recursos'),
      this.medidor(f,'pv','PV',f.pv,f.pvMax,'var(--red)',pode),this.medidor(f,'san','SAN',f.san,f.sanMax,'var(--tema-primary-light)',pode),this.medidor(f,'pe','PE',f.pe,f.peMax,'var(--orange)',pode),
      el('div',{class:'chips'},el('span',{},el('small',{},'Defesa'),el('b',{},f.defesa)),el('span',{},el('small',{},'Deslocamento'),el('b',{},f.desl)),el('span',{},el('small',{},'Iniciativa'),el('b',{},(f.inic>=0?'+':'')+f.inic)),f.peTurno!==''?el('span',{},el('small',{},'PE/turno'),el('b',{},f.peTurno)):'')));
    /* atributos */
    const at=el('section',{class:'fs'},el('h4',{},'Atributos'));
    const rd=el('div',{class:'attrRow'});rd.innerHTML=this.radar(f);
    const bt=el('div',{class:'attrBtns'},...ATRIBS.map(a=>el('button',{class:'btn attr',disabled:!pode,title:`Rolar ${ATRIB_NOME[a]}`,onclick:()=>Fichas.rolarAtributo(f.id,a)},el('small',{},a),el('b',{},f.attr[a]))));
    rd.append(bt);at.append(rd);secoes.push(at);
    /* condições */
    const cd=el('section',{class:'fs'},el('h4',{},'Condições'+(tk?'':' (sem token na mesa)')));
    const ativas=new Set(tk?.cond||[]);
    for(const g of Object.keys(GRUPOS_COND)){
      const lista=CONDICOES.filter(c=>c[2]===g);
      cd.append(el('div',{class:'cgrp'},el('small',{},GRUPOS_COND[g]),el('div',{class:'cond'},...lista.map(([n,cor,,desc])=>
        el('button',{class:'cchip'+(ativas.has(n)?' on':''),style:`--c:${cor}`,title:desc,disabled:!pode||!tk,onclick:()=>this.alternarCond(f.id,n)},n)))));
    }
    if(ativas.size)cd.append(el('div',{class:'cdesc'},...[...ativas].map(n=>{const c=condInfo(n);return el('p',{},el('b',{style:`color:${c?.cor}`},n+': '),c?.desc||'')})));
    secoes.push(cd);
    /* perícias */
    const ps=el('section',{class:'fs'},el('h4',{},'Perícias'));
    const sel=el('select',{onchange:e=>{this.filtro=e.target.value;this.montar(alvo,id,{compacta})}},...[['todas','Todas'],['treinadas','Só treinadas']].map(([v,r])=>el('option',{value:v,selected:this.filtro===v},r)));
    const sit=el('input',{type:'number',value:this.situ,step:1,style:'width:56px',title:'Bônus ou penalidade de situação',onchange:e=>{this.situ=+e.target.value||0}});
    ps.append(el('div',{class:'linha'},sel,el('label',{class:'linha dim'},'situação',sit)));
    const grade=el('div',{class:'pgrid'});
    for(const p of f.pericias){if(this.filtro==='treinadas'&&!p.treinada)continue;
      grade.append(el('button',{class:'per2'+(p.treinada?' tr':''),disabled:!pode,title:`${p.atrib} ${f.attr[p.atrib]}d20${p.treinada?' · treinada (+5)':''}`,onclick:()=>Fichas.rolarPericia(f.id,p.nome,{extra:this.situ})},
        el('span',{class:'n'},p.nome),el('span',{class:'a'},p.atrib),el('b',{},(p.total>=0?'+':'')+p.total)));
    }
    ps.append(grade);secoes.push(ps);
    /* ataques */
    secoes.push(el('section',{class:'fs'},el('h4',{},'Ataques'),
      ...(f.ataques.length?f.ataques.map((a,i)=>el('div',{class:'item'},el('div',{},el('b',{},a.nome),el('small',{},` ${a.tipo||''}`)),el('button',{class:'btn mini',disabled:!pode,onclick:()=>Fichas.rolarAtaque(f.id,i)},'Dano '+a.dano))):[el('p',{class:'dim'},'Nenhum ataque cadastrado.')])));
    /* inventário */
    secoes.push(el('section',{class:'fs'},el('h4',{},'Inventário'),
      ...(f.inventario.length?f.inventario.map(it=>el('div',{class:'item'},el('div',{},el('b',{},it.nome),it.qtd>1?el('small',{},' ×'+it.qtd):'',it.desc?el('div',{class:'dim sm'},it.desc):''),el('small',{class:'cat'},it.cat||''))):[el('p',{class:'dim'},'Inventário vazio.')])));
    if(!compacta||f.habilidades.length)secoes.push(el('section',{class:'fs'},el('h4',{},'Habilidades'),
      ...(f.habilidades.length?f.habilidades.map(h=>el('div',{class:'item col'},el('b',{},h.nome),el('div',{class:'dim sm'},h.descricao||h.desc||''))):[el('p',{class:'dim'},'Sem habilidades registradas.')])));
    if(f.rituais.length)secoes.push(el('section',{class:'fs'},el('h4',{},'Rituais'),...f.rituais.map(r=>el('div',{class:'item'},el('b',{},r.nome),el('small',{},` ${r.circulo?r.circulo+'º círculo':''} ${r.elemento||''}`)))));
    const d=f.descricao||{};const campos=[['personalidade','Personalidade'],['ideal','Ideal'],['vinculo','Vínculo'],['fraqueza','Fraqueza'],['historia','História']].filter(([k])=>d[k]);
    if(campos.length)secoes.push(el('section',{class:'fs'},el('h4',{},'Descrição'),...campos.map(([k,r])=>el('p',{class:'desc'},el('b',{},r+': '),d[k]))));
    alvo.append(...secoes);
  }
};
