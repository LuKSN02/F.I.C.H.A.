<div align="center">

<img src="assets/img/ui/ordem-paranormal-enigma-do-medo.gif" alt="F.I.C.H.A." height="96">

# F.I.C.H.A.

**Fichas, campanhas, mesa virtual e homebrew para Ordem Paranormal.**

Projeto de fãs, não oficial.

</div>

---

## O que é

O F.I.C.H.A. é uma plataforma web para jogar Ordem Paranormal. Cada jogador cria e mantém a ficha do seu agente, o Mestre reúne a mesa em uma campanha e todos jogam juntos em uma mesa virtual com mapa, luz, dados e investigação. Tudo roda no navegador, sem instalar nada.

## Recursos

| Área | O que tem |
|---|---|
| **Agentes** | Criação de agente ou NPC, ficha completa com atributos, perícias, ataques, inventário, rituais, habilidades, condições, descrição e histórico de rolagens. Modo de visualização para o Mestre e para os colegas de mesa. |
| **Compartilhar ficha** | O link abre a ficha inteira em **modo inspeção** (somente leitura), sem precisar adicionar. Quem recebe pode, se quiser, adicionar uma cópia à própria conta. O link vale por 7 dias. |
| **Sistema Vigília** | Ficha própria para o sistema Vigília, com visão para tablet. |
| **Campanhas** | O Mestre cria a campanha, convida jogadores e vincula os agentes. Rolagens ficam compartilhadas em tempo real. |
| **Mesa Virtual (VTT)** | Mapa 2D e 3D, névoa de guerra, portas e lanternas, tokens ligados às fichas, iniciativa, chat de dados, mural de investigação e gerador de handouts. Detalhes abaixo. |
| **Portraits** | Retratos do personagem para uso em transmissão (overlay para OBS), incluindo o estilo Vigilante e o tema Natal Macabro. |
| **Homebrew** | Conteúdo caseiro: classes, rituais e regras extras. |
| **Modo leve** | Para PCs fracos ou para jogar com Discord e stream abertos: tira animações, desfoques, partículas e efeitos decorativos. Liga sozinho em máquinas com 4 núcleos ou menos; o botão no canto da tela força ligado, desligado ou automático. |
| **Temas** | Medo, Sangue, Morte, Conhecimento, Energia, Dossiê de Investigação e Natal Macabro. O tema escolhido vale em todas as páginas. |

## Mesa Virtual (VTT)

Abra pela página de **Campanhas** (botão Tabletop) ou direto em `vtt.html?campanha=ID`.

**Mapa e cena**
- Visão 2D e 3D, trocando ao vivo para todos.
- Paredes que bloqueiam movimento e luz, portas que abrem e fecham com um clique, memória do que já foi explorado e névoa de guerra por jogador.
- Editor de mapa, importação de PNG como fundo e várias cenas por campanha.
- Câmera 3D com acompanhar token, girar, inclinar e zoom.

**Tokens**
- Qualquer imagem como token, com tamanho real (de 0,5 a 6 casas) e movimento livre ou preso à grade.
- Lanternas (de mão, tática, lampião, vela) com bateria; clique no token para ligar e botão direito para apontar o feixe.
- Barras de PV e SAN, condições e destaque do turno direto no mapa.
- O token de um agente é ligado à ficha dele, e cada jogador controla só os próprios tokens.

**Ficha na mesa**
- Mesmas informações da ficha do site: atributos com gráfico, recursos, 28 perícias, ataques, inventário, habilidades, rituais, descrição e as 22 condições.
- Rolagens seguem a regra do sistema (2d20 pegando o pior quando o atributo é 0, críticos e falhas) e vão para o chat da mesa e da campanha.
- Mudar PV, SAN ou PE na mesa altera a ficha do site.
- Botão para abrir a ficha completa original por cima da mesa.

**Mesa de jogo**
- Iniciativa com ordem de turnos e rodadas.
- Chat de dados compartilhado, com rolagens ocultas para o Mestre.
- Ping no mapa com Alt + clique.
- Mural de investigação com cartas, fios, pistas reveladas por teste de perícia e handouts.
- Painel do Mestre com atmosfera (medo e perigo), cena de medo, portas e memória do mapa.

**Atalhos principais**

| Ação | Como |
|---|---|
| Mover o token | Arrastar, ou `W A S D` |
| Ligar a lanterna | Clicar no token ou `L` |
| Apontar o feixe | Segurar o botão direito |
| Zoom | Roda, `+` e `−` |
| Focar no token | `F` |
| Seguir token (3D) | `T` |
| Girar a câmera 3D | `Q` e `E`, ou Shift + botão direito |
| Chamar atenção | Alt + clique (2D) |

### Configuração do Firebase

A mesa grava no Realtime Database em `vtt/{campanha}`. Sem regra para esse caminho, as gravações são negadas. Exemplo mínimo, liberando qualquer usuário logado:

```json
{
  "rules": {
    "vtt": {
      "$cid": { ".read": "auth != null", ".write": "auth != null" }
    }
  }
}
```

Junte esse trecho às regras que você já usa. Para restringir aos membros da campanha, compare `auth.uid` com um espelho de membros no próprio banco.

**Dados que a mesa lê do site**
- Firestore: `campanhas/{id}` (`mestreUid`, `jogadoresUids`) e `campanhas/{id}/agentes`.
- Realtime Database: `agentes/{jogador}/{fichaId}` e `fichas/{fichaId}/estado`.
- As rolagens públicas são publicadas em `campanhas_rolagens/{campanha}`.

**Limites conhecidos**
- Imagens (mapas, tokens, handouts) são guardadas no banco como dataURL; mantenha cada uma abaixo de uns 4,5 MB.
- As regras da mesa dependem de você ligar o token à ficha (`token.jogador` = id da ficha).

### Modo demonstração

`vtt.html?demo=1` abre a mesa sem login, com dados de exemplo salvos no navegador e um seletor "Ver como" para alternar entre Mestre e jogadores. Abrir duas abas com papéis diferentes mostra a sincronização.

## Tecnologias

- HTML, CSS e JavaScript puros, sem etapa de build.
- [Bootstrap 5.3](https://getbootstrap.com/) nas páginas do site.
- [Firebase](https://firebase.google.com/) 10: Authentication, Firestore e Realtime Database.
- [Three.js](https://threejs.org/) (mesa 3D) e [html2canvas](https://html2canvas.hertzen.com/) (handouts).
- Fontes: Playfair Display, Special Elite, Share Tech Mono e Oswald.

## Estrutura

```
/
├── index.html               # página inicial, agentes e social
├── criar.html               # criação de ficha (agente ou NPC)
├── ficha.html               # ficha completa
├── ficha-view.html          # ficha em modo visualização
├── ficha-vigilia.html       # ficha do sistema Vigília (+ visão Tablet)
├── campanhas.html           # campanhas
├── homebrew.html            # conteúdo homebrew
├── vtt.html                 # Mesa Virtual (versão atual)
├── tabletop.html            # mesa virtual 2D (versão antiga)
├── tabletop3d.html          # mesa virtual 3D (versão antiga)
├── portrait.html            # retrato do personagem (OP)
├── portrait-vigilante.html  # retrato Vigilante (Vigília, overlay OBS)
├── portrait-natal.html      # retrato Natal Macabro
├── 1000.png                 # ícone do app
├── css/
│   ├── ficha-design.css, criar-design.css          # visual das fichas
│   ├── ficha-vigilia.css, criar-vigilia.css, vigilia-shared.css
│   ├── natal-macabro.css, perfil-card.css, perfil-edit.css
│   ├── tabletop.css, tabletop3d.css                # mesas antigas
│   └── vtt.css, vtt-temas.css                      # Mesa Virtual atual e temas do site
├── js/
│   ├── tabletop.js, tabletop3d.js                  # mesas antigas
│   ├── criar-vigilia.js, ficha-vigilia.js, vigilia-shared.js, natal-macabro.js
│   └── vtt/
│       ├── core.js      # estado, utilitários e cena de exemplo
│       ├── net.js       # login, campanha e acesso ao Firebase (ou modo demo)
│       ├── fichas.js    # lê as fichas do site e aplica as regras de rolagem
│       ├── sync.js      # sincroniza cenas, tokens, mural, iniciativa e chat
│       ├── assets.js    # imagens da mesa
│       ├── luz.js, fx.js            # luz, névoa e efeitos de medo
│       ├── mesa.js, mesa3d.js       # mesa 2D e 3D
│       ├── editor.js, tokens.js     # editor de mapa e de tokens
│       ├── mural.js, handouts.js    # investigação e handouts
│       ├── ui-ficha.js  # ficha dentro da mesa
│       └── app.js       # interface, painel lateral e inicialização
└── assets/img/
    ├── rituais/         # símbolos dos elementos (sangue, morte, energia, conhecimento, medo)
    └── ui/              # selo não oficial, logo animado e imagens de interface
```

As páginas HTML ficam na raiz de propósito, para manter os URLs públicos e os links entre páginas.
Arquivos de PWA (`manifest.json`, `sw.js`), quando existirem, também devem ficar na raiz.

## Como rodar

Não há build. Sirva a pasta com qualquer servidor estático e abra no navegador:

```bash
python3 -m http.server 8000
# http://localhost:8000/index.html
# http://localhost:8000/vtt.html?demo=1
```

As páginas com login e campanhas precisam do Firebase do projeto configurado e de um domínio autorizado no Firebase Authentication.

## Aviso

Projeto de fãs, sem fins lucrativos e sem relação com os autores de Ordem Paranormal. Ordem Paranormal é criação de Rafael Lange (Cellbit) e pertence aos seus detentores.
