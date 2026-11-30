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

    /* ── respingos de sangue (gerados a partir do nome: cada personagem tem os seus) ── */
    function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function respingos(nome) {
        var seed = 0; for (var i = 0; i < nome.length; i++) seed = (seed * 31 + nome.charCodeAt(i)) | 0;
        var r = rng(seed || 7), c = [];
        for (var k = 0; k < 9; k++) {
            var cx = r() * 100, cy = r() * 60, R = .7 + r() * 2.1;
            c.push({ x: cx, y: cy, r: R, o: .5 + r() * .35 });
            for (var d = 0; d < 9; d++) { var an = r() * 6.283, di = R * (1.4 + r() * 3.6); c.push({ x: cx + Math.cos(an) * di, y: cy + Math.sin(an) * di * .8, r: R * (.1 + r() * .25), o: .45 + r() * .4 }); }
            var an2 = r() * 6.283, len = 3 + (r() * 5) | 0;
            for (var j = 1; j <= len; j++) c.push({ x: cx + Math.cos(an2) * R * j * 1.1, y: cy + Math.sin(an2) * R * j * 1.1, r: R * (.5 - j * .06 > .08 ? .5 - j * .06 : .08), o: .6 });
        }
        return c;
    }
    function svgRespingos(nome) {
        return '<svg class="nm-splat" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">' +
            respingos(nome).map(function (c) { return '<circle cx="' + c.x.toFixed(2) + '" cy="' + c.y.toFixed(2) + '" r="' + c.r.toFixed(2) + '" fill="#6a0009" fill-opacity="' + c.o.toFixed(2) + '"/>'; }).join('') + '</svg>';
    }
    var HAT = '<svg class="nm-hat" viewBox="0 0 100 80" aria-hidden="true"><path d="M10 64C14 30 40 6 78 10C92 12 96 28 88 40C80 52 72 56 70 64Z" fill="#c1121f" stroke="#3d0005" stroke-width="2"/><rect x="4" y="58" width="76" height="17" rx="8.5" fill="#efe4dc" stroke="#3d0005" stroke-width="2"/><circle cx="90" cy="38" r="9" fill="#efe4dc" stroke="#3d0005" stroke-width="2"/><circle cx="24" cy="66" r="3.4" fill="#8b000c"/><circle cx="52" cy="70" r="2.4" fill="#8b000c"/><path d="M36 74v10c0 4 5 4 5 0V74z" fill="#8b000c"/><circle cx="88" cy="35" r="2.6" fill="#8b000c"/></svg>';
    var CANE = '<svg class="nm-cane" viewBox="0 0 100 170" aria-hidden="true"><path d="M30 165V40C30 8 74 8 74 40" fill="none" stroke="#efe4dc" stroke-width="17" stroke-linecap="round"/><path d="M30 165V40C30 8 74 8 74 40" fill="none" stroke="#c1121f" stroke-width="17" stroke-dasharray="9 13" stroke-dashoffset="4"/><circle cx="74" cy="46" r="6" fill="#7a000c"/><path d="M71 50v22c0 5 6 5 6 0V50z" fill="#7a000c"/></svg>';

    function pct(r) { r = r || {}; var m = Number(r.max) || 0, a = Number(r.atual) || 0; return { a: a, m: m, p: m ? Math.max(0, Math.min(100, a / m * 100)) : 0 }; }
    function barras() {
        var semSan = !!(estado && estado.regraOpc && estado.regraOpc.semSan);
        var l = [['vida', 'PV', pct(estado && estado.vida)]];
        if (semSan) l.push(['san', 'DET', pct(estado && estado.det)]);
        else { l.push(['san', 'SAN', pct(estado && estado.san)]); l.push(['esf', 'PE', pct(estado && estado.esf)]); }
        return l;
    }
    function nexTxt() { return String((estado && estado.progressao && estado.progressao.nex) || '').trim(); }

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
            var longo = String(h.desc || '').length > 100;
            return '<div class="nm-hb' + (h.custo ? '' : ' red') + '"' + (longo ? ' data-more="1"' : '') + '><div class="t"><span>' + esc(h.nome) + (longo ? '<b class="mais">▾</b>' : '') + '</span>' + (h.custo ? '<i>' + esc(h.custo) + '</i>' : '') + '</div><div class="d"><span class="s">' + esc(h.desc) + '</span><span class="f">' + esc(String(h.desc || '').slice(0, 900)) + '</span></div></div>';
        }).join('') || '<div class="nm-hb red"><div class="t"><span>Sem habilidades</span></div><div class="d"><span class="s">Adicione habilidades e rituais na ficha para que apareçam aqui.</span></div></div>';
        var st = barras().map(function (b) { return '<div class="b ' + b[0] + '"><em>' + b[1] + '</em><div class="tk"><u style="width:' + b[2].p.toFixed(0) + '%"></u></div><strong>' + b[2].a + '/' + b[2].m + '</strong></div>'; }).join('') + (nexTxt() ? '<div class="nx">NEX ' + esc(nexTxt()) + '</div>' : '');
        var r = rng(nome.length * 977 + 13), drips = '';
        var nd = Math.max(3, Math.min(8, nome.length));
        for (var i = 0; i < nd; i++) drips += '<i class="dr" style="left:' + (6 + (i + r() * .7) * (88 / nd)).toFixed(1) + '%;height:' + (1.8 + r() * 4.8).toFixed(1) + 'cqw;--t:' + (8 + r() * 6).toFixed(1) + 's;--d:-' + (r() * 8).toFixed(1) + 's"></i>';
        document.getElementById('nm-stage').innerHTML = svgRespingos(nome) +
            (f ? '<div class="nm-ph" style="background-image:url(\'' + f.replace(/'/g, '%27') + '\')"></div>' : '<div class="nm-ph none">☠</div>') +
            CANE +
            '<div class="nm-nome" style="font-size:' + tam.toFixed(2) + 'cqw"><span>' + esc(nome) + '</span>' + drips + HAT + '</div>' +
            '<div class="nm-frase" id="nm-frase" title="Toque para editar a frase"><b>' + esc(p1) + '</b> ' + esc(partes.join(' ')) + '<span class="ed" aria-hidden="true">✎</span></div>' +
            '<div class="nm-hexs"><img src="assets/img/ui/roda-atributos-natal.png" alt="Atributos">' + hexs + '</div>' +
            '<div class="nm-habs">' + habs + '</div>' +
            '<div class="nm-st">' + st + '</div>' +
            '<div class="nm-logo"><img src="assets/img/ui/selo-nao-oficial.png" alt=""><span>F.I.C.H.A.</span></div>';
        document.getElementById('nm-frase').onclick = editarFrase;
        var hb = document.querySelector('#nm-stage .nm-habs');
        hb.querySelectorAll('.nm-hb[data-more]').forEach(function (el) {
            el.onclick = function () {
                var abre = !el.classList.contains('open');
                hb.querySelectorAll('.nm-hb.open').forEach(function (o) { o.classList.remove('open'); });
                if (abre) el.classList.add('open');
                hb.classList.toggle('has-open', abre);
            };
        });
    }
    function editarFrase() {
        var atual = (estado && estado.natalFrase) || '';
        var n = prompt('Frase do personagem (aparece abaixo do nome):', atual);
        if (n === null) return;
        estado.natalFrase = n.trim();
        try { salvarEstado(); } catch (e) {}
        render();
    }
    function abrirCartao() { render(); document.getElementById('nm-tablet').classList.add('show'); mostrarBarra(); }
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
    window.nmFecharTablet = function () { document.getElementById('nm-tablet').classList.remove('show'); clearTimeout(tBarra); if (document.fullscreenElement) document.exitFullscreen(); };
    window.nmTelaCheia = function () {
        var el = document.getElementById('nm-tablet');
        if (document.fullscreenElement) { document.exitFullscreen(); return; }
        if (el.requestFullscreen) el.requestFullscreen().then(function () { try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} }).catch(function () {});
    };

    /* ── barra de controles que some sozinha ── */
    var tBarra;
    function mostrarBarra() {
        var b = document.getElementById('nm-bar'); if (!b) return;
        b.classList.remove('hide'); clearTimeout(tBarra);
        tBarra = setTimeout(function () { if (document.getElementById('nm-tablet').classList.contains('show')) b.classList.add('hide'); }, 3200);
    }
    ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(function (ev) { document.getElementById('nm-tablet').addEventListener(ev, mostrarBarra, { passive: true }); });

    /* ── link do portrait para OBS ── */
    function usuarioAtual() { return sessionStorage.getItem('ficha_user') || localStorage.getItem('ficha_user_ativo') || ''; }
    function urlObs() {
        var u = new URL('portrait-natal.html', location.href);
        u.searchParams.set('id', ficha.id); if (usuarioAtual()) u.searchParams.set('usuario', usuarioAtual());
        return u.href;
    }
    window.nmAbrirObs = function () {
        if (!ficha) return;
        var m = document.getElementById('nm-obs');
        if (!m) {
            m = document.createElement('div'); m.id = 'nm-obs';
            m.innerHTML = '<div class="bx"><h3>Portrait para OBS</h3><p>Adicione como <b>Fonte de Navegador</b> no OBS (640×400, fundo transparente). Ele mostra foto, nome, PV, SAN e PE em tempo real, no estilo Natal Macabro.</p><input id="nm-obs-url" readonly><div class="ft"><button class="ok" id="nm-obs-c">Copiar link</button><button id="nm-obs-a">Abrir</button><button id="nm-obs-f">Fechar</button></div></div>';
            document.body.appendChild(m);
            m.onclick = function (e) { if (e.target === m) m.classList.remove('show'); };
            m.querySelector('#nm-obs-f').onclick = function () { m.classList.remove('show'); };
            m.querySelector('#nm-obs-a').onclick = function () { window.open(urlObs(), '_blank'); };
            m.querySelector('#nm-obs-c').onclick = function () {
                var i = m.querySelector('#nm-obs-url'), b = this; i.select();
                (navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.resolve(document.execCommand('copy'))).then(function () { b.textContent = 'Copiado ✓'; setTimeout(function () { b.textContent = 'Copiar link'; }, 1600); });
            };
        }
        m.querySelector('#nm-obs-url').value = urlObs(); m.classList.add('show');
    };

    /* ── salvar o cartão como imagem (PNG) ── */
    function carregaImg(src, cors) { return new Promise(function (ok) { if (!src) return ok(null); var i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }
    function poly(c, pts) { c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); }
    function quebra(c, txt, max, linhas) {
        var pal = String(txt || '').split(/\s+/), out = [], l = '';
        for (var i = 0; i < pal.length; i++) {
            var t = l ? l + ' ' + pal[i] : pal[i];
            if (c.measureText(t).width > max && l) { out.push(l); l = pal[i]; if (out.length === linhas) break; } else l = t;
        }
        if (out.length < linhas && l) out.push(l);
        else if (out.length === linhas) { var u = out[linhas - 1]; while (c.measureText(u + '…').width > max && u.length) u = u.slice(0, -1); out[linhas - 1] = u.trimEnd() + '…'; }
        return out;
    }
    function svgUrl(t) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); }
    async function desenhar(comFoto) {
        var W = 2000, H = 1200, u = W / 100, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
        try { await Promise.all(['400 40px "NM Eater"', '700 20px "NM Oswald"', '600 20px "NM Oswald"', '20px "NM Elite"'].map(function (f) { return document.fonts.load(f); })); } catch (e) {}
        var nome = (ficha && ficha.nome) || 'Agente';
        var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#7a0610'); g.addColorStop(.7, '#2a0206'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        [[14, 24, 45, 36, 'rgba(210,20,20,.7)'], [62, 86, 45, 33, 'rgba(150,0,10,.8)'], [96, 4, 34, 26, 'rgba(190,10,20,.65)']].forEach(function (b) {
            c.save(); c.translate(b[0] / 100 * W, b[1] / 100 * H); c.scale(b[2] / 100 * W, b[3] / 100 * H);
            var rg = c.createRadialGradient(0, 0, 0, 0, 0, 1); rg.addColorStop(0, b[4]); rg.addColorStop(.7, 'rgba(0,0,0,0)'); c.fillStyle = rg; c.beginPath(); c.arc(0, 0, 1, 0, 6.283); c.fill(); c.restore();
        });
        respingos(nome).forEach(function (s) { c.fillStyle = 'rgba(70,0,8,' + s.o + ')'; c.beginPath(); c.arc(s.x * u, s.y * u, s.r * u, 0, 6.283); c.fill(); });
        var f = comFoto ? await carregaImg(foto(), !/^data:/.test(foto())) : null;
        if (f) {
            var px = W * .68, pw = W * .32, o = document.createElement('canvas'); o.width = pw; o.height = H; var oc = o.getContext('2d');
            var k = Math.max(pw / f.width, H / f.height), dw = f.width * k, dh = f.height * k; oc.drawImage(f, (pw - dw) / 2, 0, dw, dh);
            oc.globalCompositeOperation = 'destination-in'; var mg = oc.createLinearGradient(0, 0, pw, 0); mg.addColorStop(0, 'rgba(0,0,0,0)'); mg.addColorStop(.36, '#000'); mg.addColorStop(.93, '#000'); mg.addColorStop(1, 'rgba(0,0,0,0)'); oc.fillStyle = mg; oc.fillRect(0, 0, pw, H);
            oc.globalCompositeOperation = 'source-over'; var sg = oc.createLinearGradient(0, H * .6, 0, H); sg.addColorStop(0, 'rgba(25,0,3,0)'); sg.addColorStop(1, 'rgba(25,0,3,.75)'); oc.fillStyle = sg; oc.fillRect(0, 0, pw, H);
            c.drawImage(o, px, 0);
        }
        var vg = c.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, W * .65); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
        // nome
        var tam = Math.max(5, Math.min(15, 64 / (Math.max(nome.length, 1) * 0.74)));
        c.save(); c.translate(6 * u, 4 / 100 * H); c.rotate(-1.5 * Math.PI / 180); c.font = '400 ' + tam * u + 'px "NM Eater", Impact, sans-serif'; c.textBaseline = 'top';
        c.fillStyle = 'rgba(60,0,6,.8)'; c.fillText(nome.toUpperCase(), .5 * u, .5 * u);
        c.shadowColor = 'rgba(255,60,60,.5)'; c.shadowBlur = 2.4 * u; c.fillStyle = '#fff4ee'; c.fillText(nome.toUpperCase(), 0, 0); c.shadowColor = 'transparent';
        var nw = c.measureText(nome.toUpperCase()).width, dr = rng(nome.length * 977 + 13), nd = Math.max(3, Math.min(8, nome.length));
        for (var di = 0; di < nd; di++) { var dx = (6 + (di + dr() * .7) * (88 / nd)) / 100 * nw, dh2 = (1.8 + dr() * 4.8) * u, dy = tam * u * .9 * .82; dr(); dr(); c.fillStyle = '#a00a14'; c.fillRect(dx, dy, .5 * u, dh2); c.fillStyle = '#8b000c'; c.beginPath(); c.arc(dx + .25 * u, dy + dh2 + .3 * u, .45 * u, 0, 6.283); c.fill(); }
        var hi = await carregaImg(svgUrl(HAT)); if (hi) { c.save(); c.translate(-4 * u + 4.2 * u, -3.2 * u + 3.4 * u); c.rotate(-16 * Math.PI / 180); c.drawImage(hi, -4.2 * u, -3.4 * u, 8.4 * u, 6.72 * u); c.restore(); }
        c.restore();
        var ci = await carregaImg(svgUrl(CANE)); if (ci) { c.save(); c.translate(93.4 * u + 3 * u, -1.2 * u + 5.1 * u); c.rotate(28 * Math.PI / 180); c.drawImage(ci, -3 * u, -5.1 * u, 6 * u, 10.2 * u); c.restore(); }
        // frase
        var frase = (estado && estado.natalFrase) || ((ficha.classe || '') + (ficha.origem ? ' · ' + ficha.origem : ''));
        var pp = String(frase).trim().split(/\s+/), p1 = pp.shift() || '';
        c.textBaseline = 'alphabetic'; c.font = 'italic 700 ' + 3.2 * u + 'px "NM Oswald", sans-serif'; c.fillStyle = '#fff'; var y0 = .265 * H + 3.2 * u; c.fillText(p1, 8 * u, y0);
        var x1 = 8 * u + c.measureText(p1).width + .8 * u;
        c.font = 'italic 700 ' + 2.3 * u + 'px "NM Oswald", sans-serif'; c.fillStyle = '#e0191c';
        quebra(c, pp.join(' '), 30 * u - (x1 - 8 * u), 2).forEach(function (l, i) { c.fillText(l, x1, y0 + i * 2.6 * u); });
        // roda
        var wi = await carregaImg('assets/img/ui/roda-atributos-natal.png'), wx = 1 * u, wy = .38 * H, ww = 33 * u, wh = ww * 478 / 522;
        if (wi) c.drawImage(wi, wx, wy, ww, wh);
        var pos = { AGI: [48.1, 17.4], INT: [72.7, 35.8], VIG: [64.9, 68.5], PRE: [30.7, 68], FOR: [23.5, 34.6] }, at = (ficha && ficha.atributos) || {};
        c.font = '400 ' + 3.2 * u + 'px "NM Eater", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(255,40,40,.85)'; c.shadowBlur = 1.2 * u; c.fillStyle = '#fff';
        Object.keys(pos).forEach(function (k) { c.fillText(String(at[k] != null ? at[k] : 0), wx + pos[k][0] / 100 * ww, wy + pos[k][1] / 100 * wh); });
        c.shadowColor = 'transparent'; c.textAlign = 'left';
        // habilidades
        var hx = 36 * u, hw = 33 * u, hy = .35 * H, desc = 1.5 * u;
        destaques().forEach(function (h, i) {
            var x = hx + (i % 2 ? .8 * u : 0), tb = 3 * u; c.font = '600 ' + desc + 'px "NM Oswald", sans-serif'; var ls = quebra(c, h.desc, hw - 3.2 * u, 3), dh = ls.length * desc * 1.32 + 1.4 * u;
            c.save(); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = .8 * u; c.shadowOffsetY = .5 * u;
            poly(c, [[x, hy], [x + hw, hy + tb * .08], [x + hw * .99, hy + tb], [x + hw * .01, hy + tb * .92]]);
            var bg = c.createLinearGradient(x, 0, x + hw, 0); if (h.custo) { bg.addColorStop(0, '#e9e2dd'); bg.addColorStop(1, '#8f8a86'); } else { bg.addColorStop(0, '#d20f19'); bg.addColorStop(1, '#7d0008'); }
            c.fillStyle = bg; c.fill(); c.restore();
            c.fillStyle = '#040000'; poly(c, [[x, hy + tb], [x + hw * .99, hy + tb + dh * .03], [x + hw, hy + tb + dh], [x + hw * .02, hy + tb + dh * .96]]); c.fill();
            c.fillStyle = h.custo ? '#0a0000' : '#fff'; c.font = '700 ' + 2 * u + 'px "NM Oswald", sans-serif'; c.textBaseline = 'alphabetic';
            var tit = String(h.nome).toUpperCase(); while (c.measureText(tit).width > hw - 10 * u && tit.length > 3) tit = tit.slice(0, -1); c.fillText(tit, x + 1.2 * u, hy + 2.3 * u);
            if (h.custo) { c.font = 'italic 700 ' + 2.1 * u + 'px "NM Oswald", sans-serif'; c.textAlign = 'right'; c.fillText(h.custo, x + hw - 2 * u, hy + 2.3 * u); c.textAlign = 'left'; }
            c.fillStyle = '#f6ece8'; c.font = '600 ' + desc + 'px "NM Oswald", sans-serif'; ls.forEach(function (l, j) { c.fillText(l, x + 1.6 * u, hy + tb + .6 * u + desc + j * desc * 1.32); });
            hy += tb + dh + .9 * u;
        });
        // status
        var sx = 3 * u, sy = .905 * H, lar = 64 * u, bs = barras(), nx = nexTxt(), nxw = nx ? 12 * u : 0, bw = (lar - nxw - (bs.length) * 1.6 * u) / bs.length;
        c.font = '600 ' + 1.45 * u + 'px "NM Oswald", sans-serif'; c.textBaseline = 'middle';
        var cores = { vida: ['#d0141f', '#8b000c'], san: ['#e7dcd3', '#a79a92'], esf: ['#b4300f', '#5a1206'] };
        bs.forEach(function (b, i) {
            var x = sx + i * (bw + 1.6 * u), lw = 4 * u, vw = 6 * u, tx = x + lw, tw = bw - lw - vw, ty = sy + .7 * u - .85 * u;
            c.fillStyle = '#efe4dc'; c.textAlign = 'left'; c.fillText(b[1], x, sy + .7 * u);
            c.fillStyle = '#050001'; c.fillRect(tx, ty, tw, 1.7 * u); c.strokeStyle = '#5a0008'; c.lineWidth = 2; c.strokeRect(tx, ty, tw, 1.7 * u);
            c.save(); c.beginPath(); c.rect(tx, ty, tw * b[2].p / 100, 1.7 * u); c.clip();
            var cc = cores[b[0]]; for (var q = -3 * u; q < tw + 3 * u; q += 1.8 * u) { c.fillStyle = cc[0]; poly(c, [[tx + q, ty + 1.7 * u], [tx + q + .9 * u, ty + 1.7 * u], [tx + q + .9 * u + 1.7 * u, ty], [tx + q + 1.7 * u, ty]]); c.fill(); }
            c.fillStyle = cc[1]; c.fillRect(tx, ty, 0, 0); c.restore();
            c.fillStyle = '#fff'; c.font = '700 ' + 1.45 * u + 'px "NM Oswald", sans-serif'; c.fillText(b[2].a + '/' + b[2].m, tx + tw + .8 * u, sy + .7 * u); c.font = '600 ' + 1.45 * u + 'px "NM Oswald", sans-serif';
        });
        if (nx) { var xx = sx + bs.length * (bw + 1.6 * u); c.fillStyle = '#efe4dc'; poly(c, [[xx, sy - .6 * u], [xx + nxw, sy - .45 * u], [xx + nxw * .98, sy + 2 * u], [xx + nxw * .02, sy + 1.8 * u]]); c.fill(); c.fillStyle = '#0a0000'; c.font = '700 ' + 1.45 * u + 'px "NM Oswald", sans-serif'; c.textAlign = 'center'; c.fillText('NEX ' + nx, xx + nxw / 2, sy + .7 * u); c.textAlign = 'left'; }
        // selo + logo
        var lg = await carregaImg('assets/img/ui/selo-nao-oficial.png');
        c.globalAlpha = .9; c.font = '' + 1.5 * u + 'px "NM Elite", monospace'; c.fillStyle = '#fff'; c.textAlign = 'right'; c.textBaseline = 'middle';
        c.fillText('F.I.C.H.A.', 98 * u, 55.4 * u); if (lg) c.drawImage(lg, 98 * u - c.measureText('F.I.C.H.A.').width - 7 * u, 55.4 * u - 3 * u * (lg.height / lg.width), 6 * u, 6 * u * (lg.height / lg.width)); c.globalAlpha = 1;
        return cv;
    }
    window.nmSalvarPng = async function () {
        var cv; try { cv = await desenhar(true); cv.toDataURL(); } catch (e) { cv = await desenhar(false); }
        cv.toBlob(function (b) {
            if (!b) return;
            var nome = String((ficha && ficha.nome) || 'agente').replace(/[^\w\-]+/g, '_'), file = new File([b], nome + '-natal-macabro.png', { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) { navigator.share({ files: [file], title: nome }).catch(function () {}); return; }
            var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        }, 'image/png');
    };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var o = document.getElementById('nm-obs'); if (o && o.classList.contains('show')) o.classList.remove('show'); else window.nmFecharTablet(); } });
    // se o tema mudar com o tablet aberto, fecha
    new MutationObserver(function () { if (document.documentElement.getAttribute('data-tema') !== 'natal-macabro') window.nmFecharTablet(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
})();
