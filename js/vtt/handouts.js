'use strict';
/* Gerador de handouts: formulário -> documento HTML/CSS -> PNG (html2canvas, só na exportação). */
const TPL={
  pol:{nome:'Relatório policial',cls:'pol',campos:[['ocorrencia','Nº da ocorrência','B.O. 2026/004871'],['data','Data e hora','14/09/2026 · 03h40'],['local','Local','Hospital Santa Clara, Av. Industrial 1200'],['depoente','Depoente','Vigilante noturno J. Ramos'],['depoimento','Depoimento (use [[texto]] para criar tarjas)','Declara que ouviu passos no 3º andar por volta das 3h. Ao subir, encontrou a porta do leito 14 [[trancada por dentro]]. Não havia ninguém registrado no local desde 1998.','area']],carimbo:'CONFIDENCIAL'},
  jor:{nome:'Recorte de jornal',cls:'jor',campos:[['veiculo','Nome do jornal','Gazeta do Vale'],['data','Data','Quinta-feira, 23 de abril de 1998'],['manchete','Manchete','Enfermeira some em plantão e deixa cinco pacientes'],['texto','Texto','A direção do Hospital Santa Clara informou ontem que a enfermeira Lúcia Meireles não retornou ao turno da noite. Colegas relatam que ela [[escrevia nomes nas paredes]] nas últimas semanas. A polícia não descarta nenhuma hipótese.','area']]},
  nec:{nome:'Exame de necrotério',cls:'nec',campos:[['nome','Nome do periciando','Desconhecido (NI-0413)'],['data','Data do exame','15/09/2026'],['causa','Causa provável','Parada cardíaca sem lesão aparente'],['obs','Observações','Pele sem pigmentação nas palmas. Presença de [[tinta preta nos pulmões]]. Hora da morte incompatível com o estado do corpo.','area'],['perito','Perito','Dr. Álvaro Sendas']],marcas:[[.5,.12],[.45,.5]]},
  ord:{nome:'Relatório da Ordem',cls:'ord',campos:[['codigo','Código do dossiê','ORD-7741-Δ'],['nivel','Nível de acesso','NÍVEL 3'],['assunto','Assunto','Anomalia recorrente: Hospital Santa Clara'],['texto','Conteúdo','O agente designado confirmou atividade de [[entidade de Medo classe II]] no subsolo. Recomenda-se [[contenção imediata]] e vigilância de sobreviventes.','area']],carimbo:'RESTRITO'}
};
const Handouts={
  rasc:null,
  init(){this.novoRascunho('pol');this.montar()},
  novoRascunho(t){const T=TPL[t];this.rasc={id:uid('h'),tpl:t,titulo:T.nome,campos:Object.fromEntries(T.campos.map(c=>[c[0],c[2]])),revelados:[]}},
  /* converte [[texto]] em tarjas clicáveis */
  texto(str,h,inter){
    let i=0;return esc(str).replace(/\[\[(.+?)\]\]/g,(m,t)=>{const k=i++,aberta=(h.revelados||[]).includes(k)||(!inter&&false);return`<span class="red${aberta?' aberta':''}" data-i="${k}">${t}</span>`});
  },
  doc(h,inter=true){
    const T=TPL[h.tpl],c=h.campos,d=el('div',{class:'doc '+T.cls});let html='';
    const tx=s=>this.texto(s||'',h,inter);
    if(h.tpl==='pol')html=`<div class="meta"><span>POLÍCIA CIVIL · ESTADO (brasão genérico)</span><span>${esc(c.ocorrencia)}</span></div><h4>Relatório de ocorrência</h4><div class="p"><b>Data:</b> ${esc(c.data)}\n<b>Local:</b> ${esc(c.local)}\n<b>Depoente:</b> ${esc(c.depoente)}\n\n<b>Depoimento:</b>\n${tx(c.depoimento)}</div>`;
    else if(h.tpl==='jor')html=`<div class="meta"><span>${esc(c.veiculo)}</span><span>${esc(c.data)}</span></div><h4>${esc(c.manchete)}</h4><div class="p">${tx(c.texto)}</div>`;
    else if(h.tpl==='nec'){const m=(T.marcas||[]).map(([a,b])=>`<line x1="${a*90-5}" y1="${b*180-5}" x2="${a*90+5}" y2="${b*180+5}" stroke="#a01218" stroke-width="2"/><line x1="${a*90+5}" y1="${b*180-5}" x2="${a*90-5}" y2="${b*180+5}" stroke="#a01218" stroke-width="2"/>`).join('');
      html=`<div class="meta"><span>INSTITUTO MÉDICO LEGAL</span><span>${esc(c.data)}</span></div><h4>Exame cadavérico</h4><svg class="corpo-svg" viewBox="0 0 90 180"><g fill="none" stroke="#333" stroke-width="1.5"><circle cx="45" cy="16" r="11"/><path d="M45 27v60M20 40l25 6 25-6M45 87l-14 80M45 87l14 80M20 40l-8 50M70 40l8 50"/></g>${m}</svg><div class="p"><b>Periciando:</b> ${esc(c.nome)}\n<b>Causa provável:</b> ${esc(c.causa)}\n\n<b>Observações:</b>\n${tx(c.obs)}\n\n<i>Perito: ${esc(c.perito)}</i></div>`}
    else html=`<div class="meta"><span>ORDEM · ${esc(c.codigo)}</span><span>${esc(c.nivel)}</span></div><h4>${esc(c.assunto)}</h4><div class="p">${tx(c.texto)}</div>`;
    d.innerHTML=html+(T.carimbo?`<div class="carimbo2">${T.carimbo}</div>`:'')+'<div class="grao"></div>';
    if(inter)d.querySelectorAll('.red').forEach(r=>r.addEventListener('click',()=>{if(!ehMestre())return;const k=+r.dataset.i,i=h.revelados.indexOf(k);i>=0?h.revelados.splice(i,1):h.revelados.push(k);r.classList.toggle('aberta');FX.bip(400,.05,.05);commit('mural')}));
    return d;
  },
  montar(){
    const f=$('#hoForm');f.innerHTML='';const h=this.rasc,T=TPL[h.tpl];
    const sel=el('select',{id:'hoTpl'},...Object.entries(TPL).map(([k,v])=>el('option',{value:k,selected:k===h.tpl},v.nome)));
    sel.onchange=()=>{this.novoRascunho(sel.value);this.montar()};
    f.append(el('label',{class:'f'},'Modelo',sel));
    for(const[k,rot,,tipo]of T.campos){const i=tipo==='area'?el('textarea',{rows:6,id:'hc_'+k}):el('input',{type:'text',id:'hc_'+k});i.value=h.campos[k]??'';i.oninput=()=>{h.campos[k]=i.value;this.prev()};f.append(el('label',{class:'f'},rot,i))}
    f.append(el('div',{class:'linha'},el('button',{class:'btn on',onclick:()=>this.salvar()},'Salvar'),el('button',{class:'btn',onclick:()=>this.exportar()},'Exportar PNG')),
      el('div',{class:'dim',style:'font-size:11px'},'Texto entre [[colchetes duplos]] vira tarja de redação. O Mestre clica na tarja para liberar.'));
    this.prev();this.lista();
  },
  prev(){const p=$('#hoPrev');p.innerHTML='';p.append(this.doc(this.rasc,true))},
  salvar(){const h=JSON.parse(JSON.stringify(this.rasc));const i=S.handouts.findIndex(x=>x.id===h.id);i>=0?S.handouts[i]=h:S.handouts.push(h);commit('mural');this.lista();toast('Handout salvo.')},
  lista(){
    const l=$('#hoLista');l.innerHTML='';
    if(!S.handouts.length){l.append(el('div',{class:'dim'},'Nenhum handout salvo ainda. Preencha o formulário e clique em Salvar.'));return}
    for(const h of S.handouts)l.append(el('div',{class:'linha panel'},el('b',{class:'grow'},h.titulo||TPL[h.tpl].nome),
      el('button',{class:'btn mini',onclick:()=>this.ler(h)},'Ler'),el('button',{class:'btn mini',onclick:()=>{this.rasc=JSON.parse(JSON.stringify(h));this.montar()}},'Editar'),
      el('button',{class:'btn mini on',onclick:()=>{Mural.enviarHandout(h);toast('Enviado ao mural.')}},'Ao mural')));
  },
  ler(h){if(!h)return;const m=$('#modal'),b=$('#modal .caixa');b.innerHTML='';b.append(this.doc(h,true),el('button',{class:'btn',onclick:()=>m.classList.remove('on')},'Fechar'));m.classList.add('on')},
  async exportar(){
    if(!window.html2canvas){toast('Exportação indisponível: biblioteca não carregou.');return}
    const alvo=$('#hoPrev .doc');const cv=await html2canvas(alvo,{backgroundColor:null,scale:2,useCORS:true});
    const m=$('#modal'),b=$('#modal .caixa');b.innerHTML='';b.append(el('div',{class:'dim mono'},'Imagem pronta. Clique com o botão direito (ou segure) para salvar.'),el('img',{src:cv.toDataURL('image/png'),alt:'handout exportado'}),el('button',{class:'btn',onclick:()=>m.classList.remove('on')},'Fechar'));m.classList.add('on');
  }
};
