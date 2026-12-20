/* F.I.C.H.A. — Modo leve
   Reduz o custo de CPU/GPU do site para PCs fracos e para quem joga com Discord, stream ou outras abas abertas.
   - Automático (padrão): liga sozinho em máquinas com 4 núcleos ou menos, pouca memória, "economia de dados"
     ou "reduzir movimento" ativado no sistema.
   - Pode ser forçado (ligado/desligado) pelo botão no canto da tela. A escolha fica salva neste navegador.
   Roda no <head> para aplicar a classe antes da primeira pintura. */
(function () {
  var KEY = 'ficha_leve';
  var pref = 'auto';
  try { pref = localStorage.getItem(KEY) || 'auto'; } catch (e) {}
  var nav = navigator, con = nav.connection || {};
  var fraco = (nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) ||
              (nav.deviceMemory && nav.deviceMemory <= 4) ||
              con.saveData === true ||
              (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var ativo = pref === 'on' || (pref === 'auto' && !!fraco);
  var raiz = document.documentElement;
  if (ativo) raiz.classList.add('leve');
  window.FichaLeve = { ativo: ativo, pref: pref, auto: !!fraco };

  function criarBotao() {
    if (document.getElementById('btn-leve') || /[?&]embed=1/.test(location.search)) return;
    var b = document.createElement('button');
    b.id = 'btn-leve'; b.type = 'button';
    var rotulo = { auto: 'Auto', on: 'Ligado', off: 'Desligado' };
    function pintar() {
      var txt = 'Leve: ' + (pref === 'auto' ? (ativo ? 'auto (ligado)' : 'auto (desligado)') : rotulo[pref].toLowerCase());
      b.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/><circle cx="12" cy="17" r="1.2" fill="currentColor"/></svg><span></span>';
      b.lastChild.textContent = txt;
      b.className = ativo ? 'on' : '';
      b.title = 'Modo leve: tira animações, desfoques e partículas para o site pesar menos.\nClique para alternar: Auto → Ligado → Desligado.';
    }
    pintar();
    b.onclick = function () {
      pref = pref === 'auto' ? 'on' : pref === 'on' ? 'off' : 'auto';
      try { localStorage.setItem(KEY, pref); } catch (e) {}
      location.reload();
    };
    document.body.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', criarBotao); else criarBotao();
})();
