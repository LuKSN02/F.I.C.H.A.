/* Tema Natal Macabro — modo tablet (cartão de personagem) */
(function () {
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
    function foto() {
        try {
            return (estado && estado.fotoCostum) || (ficha && ficha.fotoCostum) ||
                localStorage.getItem(getPrefix() + 'foto_ficha_' + (ficha && ficha.id)) || '';
        } catch (e) { return ''; }
    }
    function resumir(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; }
    function custoPE(txt) { var m = /(\d+)\s*PE\b/i.exec(txt || ''); return m ? m[1] + ' PE' : ''; }
    var CIRCULO_PE = { 1: 1, 2: 3, 3: 6, 4: 10 };

    function itens() {
        var lista = [];
        ((estado && estado.habilidadesPersonagem) || []).forEach(function (h) {
            lista.push({ nome: h.nome, custo: custoPE(h.desc), desc: h.desc });
        });
        ((estado && estado.rituaisPersonagem) || []).forEach(function (r) {
            var c = CIRCULO_PE[r.circulo];
            lista.push({ nome: r.nome, custo: c ? c + ' PE' : '', desc: r.desc || r.efeito || ('Ritual de ' + (r.elem || '') + ' · ' + (r.circulo || '?') + 'º círculo.') });
        });
        return lista;
    }
    // habilidades escolhidas (até 3) para o cartão
    function destaques() {
        var todas = itens(), sel = (estado && estado.natalDestaques) || [];
        var esc = sel.map(function (n) { return todas.find(function (h) { return h.nome === n; }); }).filter(Boolean);
        return esc.length ? esc.slice(0, 3) : todas.slice(0, 3);
    }

    function render() {
        var a = (ficha && ficha.atributos) || {};
        var nome = (ficha && ficha.nome) || 'Agente';
        var tam = Math.max(5, Math.min(15, 64 / (Math.max(nome.length, 1) * 0.74)));
        var frase = (estado && estado.natalFrase) || ((ficha.classe || '') + (ficha.origem ? ' · ' + ficha.origem : ''));
        var partes = String(frase).trim().split(/\s+/); var p1 = partes.shift() || '';
        var f = foto();
        var hexs = [['AGI', 'Agilidade'], ['FOR', 'Força'], ['INT', 'Intelecto'], ['PRE', 'Presença'], ['VIG', 'Vigor']].map(function (x) {
            return '<div class="nm-hex ' + x[0] + '" title="' + x[1] + '"><span class="n">' + (a[x[0]] != null ? a[x[0]] : 0) + '</span></div>';
        }).join('');
        var habs = destaques().map(function (h) {
            return '<div class="nm-hb' + (h.custo ? '' : ' red') + '"><div class="t"><span>' + esc(h.nome) + '</span>' + (h.custo ? '<i>' + esc(h.custo) + '</i>' : '') + '</div><div class="d">' + esc(resumir(h.desc, 230)) + '</div></div>';
        }).join('') || '<div class="nm-hb red"><div class="t"><span>Sem habilidades</span></div><div class="d">Adicione habilidades e rituais na ficha para que apareçam aqui.</div></div>';
        document.getElementById('nm-stage').innerHTML =
            (f ? '<div class="nm-ph" style="background-image:url(\'' + f.replace(/'/g, '%27') + '\')"></div>' : '<div class="nm-ph none">☠</div>') +
            '<div class="nm-nome" style="font-size:' + tam.toFixed(2) + 'cqw">' + esc(nome) + '</div>' +
            '<div class="nm-frase" id="nm-frase" title="Clique para editar a frase"><b>' + esc(p1) + '</b> ' + esc(partes.join(' ')) + '</div>' +
            '<div class="nm-hexs"><img src="assets/img/ui/roda-atributos-natal.png" alt="Atributos">' + hexs + '</div>' +
            '<div class="nm-habs">' + habs + '</div>' +
            '<div class="nm-logo"><img src="assets/img/ui/selo-nao-oficial.png" alt=""><span>F.I.C.H.A.</span></div>';
        document.getElementById('nm-frase').onclick = editarFrase;
    }
    function editarFrase() {
        var atual = (estado && estado.natalFrase) || '';
        var n = prompt('Frase do personagem (aparece abaixo do nome):', atual);
        if (n === null) return;
        estado.natalFrase = n.trim();
        try { salvarEstado(); } catch (e) {}
        render();
    }
    function abrirCartao() { render(); document.getElementById('nm-tablet').classList.add('show'); }
    function seletor(aoConfirmar) {
        var todas = itens(), sel = ((estado && estado.natalDestaques) || []).filter(function (n) { return todas.some(function (h) { return h.nome === n; }); }).slice(0, 3);
        if (!sel.length) sel = todas.slice(0, 3).map(function (h) { return h.nome; });
        var m = document.getElementById('nm-pick'); if (m) m.remove();
        m = document.createElement('div'); m.id = 'nm-pick';
        m.innerHTML = '<div class="nm-pk"><h3>Escolha 3 habilidades</h3><p>Elas serão as principais no cartão do modo tablet.</p><div class="nm-pk-list">' +
            todas.map(function (h, i) { return '<label class="nm-pk-it" data-i="' + i + '"><input type="checkbox"><span class="bx"></span><span class="nm"><b>' + esc(h.nome) + '</b>' + (h.custo ? ' <i>' + esc(h.custo) + '</i>' : '') + '<small>' + esc(resumir(h.desc, 90)) + '</small></span></label>'; }).join('') +
            '</div><div class="nm-pk-ft"><span id="nm-pk-n"></span><button type="button" class="c">Cancelar</button><button type="button" class="ok">Abrir cartão</button></div></div>';
        document.body.appendChild(m);
        var boxes = m.querySelectorAll('.nm-pk-it');
        function atualiza() {
            boxes.forEach(function (b) { var on = sel.indexOf(todas[b.dataset.i].nome) >= 0; b.classList.toggle('on', on); b.querySelector('input').checked = on; b.classList.toggle('off', !on && sel.length >= 3); });
            m.querySelector('#nm-pk-n').textContent = sel.length + '/3';
            m.querySelector('.ok').disabled = sel.length < 1;
        }
        boxes.forEach(function (b) { b.onclick = function (e) {
            e.preventDefault(); var n = todas[b.dataset.i].nome, k = sel.indexOf(n);
            if (k >= 0) sel.splice(k, 1); else if (sel.length < 3) sel.push(n);
            atualiza(); }; });
        m.querySelector('.c').onclick = function () { m.remove(); };
        m.querySelector('.ok').onclick = function () { estado.natalDestaques = sel.slice(); try { salvarEstado(); } catch (e) {} m.remove(); aoConfirmar(); };
        atualiza();
    }
    window.nmAbrirTablet = function () {
        if (itens().length > 3) seletor(abrirCartao); else abrirCartao();
    };
    window.nmTrocarHabs = function () { if (itens().length > 3) seletor(render); };
    window.nmFecharTablet = function () { document.getElementById('nm-tablet').classList.remove('show'); if (document.fullscreenElement) document.exitFullscreen(); };
    window.nmTelaCheia = function () {
        var el = document.getElementById('nm-tablet');
        if (document.fullscreenElement) { document.exitFullscreen(); return; }
        if (el.requestFullscreen) el.requestFullscreen().then(function () { try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} }).catch(function () {});
    };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') window.nmFecharTablet(); });
    // se o tema mudar com o tablet aberto, fecha
    new MutationObserver(function () { if (document.documentElement.getAttribute('data-tema') !== 'natal-macabro') window.nmFecharTablet(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
})();
