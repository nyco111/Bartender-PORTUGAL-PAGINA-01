(() => {
  "use strict";
  const dialogo = document.querySelector("#ficha-dialog");
  const imagem = document.querySelector("#ficha-imagem");
  const titulo = document.querySelector("#ficha-titulo");
  let origemFoco;
  document.querySelectorAll(".ficha").forEach(botao => {
    botao.addEventListener("click", () => {
      origemFoco = botao;
      titulo.textContent = botao.dataset.nome;
      imagem.src = botao.dataset.completa;
      imagem.alt = "Ficha ilustrada de " + botao.dataset.nome;
      dialogo.showModal();
    });
  });
  document.querySelector(".fechar").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("click", evento => { if (evento.target === dialogo) dialogo.close(); });
  dialogo.addEventListener("close", () => {
    imagem.removeAttribute("src");
    if (origemFoco) origemFoco.focus();
  });

  document.querySelectorAll(".carrossel").forEach(carrossel => {
    const trilho = carrossel.querySelector(".trilho");
    const fichas = [...trilho.querySelectorAll(".ficha")];
    const anterior = carrossel.querySelector(".anterior");
    const seguinte = carrossel.querySelector(".seguinte");
    const posicao = carrossel.querySelector(".posicao");
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)");
    function atualizar() {
      const inicio = trilho.getBoundingClientRect().left + 2;
      let atual = fichas.findIndex(f => {
        const caixa = f.getBoundingClientRect();
        return caixa.right > inicio + caixa.width / 2;
      });
      if (atual < 0) atual = 0;
      posicao.textContent = (atual + 1) + " / " + fichas.length;
      anterior.disabled = trilho.scrollLeft < 2;
      seguinte.disabled = trilho.scrollLeft + trilho.clientWidth >= trilho.scrollWidth - 2;
    }
    function mover(direcao) {
      const passo = fichas[1].offsetLeft - fichas[0].offsetLeft;
      trilho.scrollBy({left: direcao * passo, behavior: reduzir.matches ? "auto" : "smooth"});
    }
    anterior.addEventListener("click", () => mover(-1));
    seguinte.addEventListener("click", () => mover(1));
    trilho.addEventListener("scroll", atualizar, {passive:true});
    new ResizeObserver(atualizar).observe(trilho);
    atualizar();
  });

  const tabs = [...document.querySelectorAll("[data-ecrã]")];
  const conteudo = document.querySelector("#app-conteudo");
  const legenda = document.querySelector("#app-legenda");
  const fichas = [...document.querySelectorAll(".ficha")];
  const descricoes = [
    "Consulte as fichas ilustradas por volume.",
    "Pesquise pelo nome do cocktail para encontrar a ficha.",
    "Guarde as fichas que consulta com mais frequência nos favoritos.",
    "Abra a ficha para ver ingredientes, doses e preparação.",
    "Consulte os guias práticos incluídos no kit.",
    "Crie uma conta com o e-mail usado na compra.",
    "Se já tem conta, inicie sessão para voltar ao receituário."
  ];
  function elemento(tag, texto, classe) {
    const no = document.createElement(tag);
    if (texto) no.textContent = texto;
    if (classe) no.className = classe;
    return no;
  }
  function miniaturas(indices) {
    const bloco = elemento("div", "", "miniaturas");
    indices.forEach(i => {
      const img = fichas[i].querySelector("img").cloneNode();
      img.alt = "Exemplo de " + fichas[i].dataset.nome;
      bloco.append(img);
    });
    return bloco;
  }
  function mostrarEcrã(indice) {
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === indice));
      tab.tabIndex = i === indice ? 0 : -1;
    });
    conteudo.replaceChildren();
    const titulos = ["Receituário", "Pesquisar", "Favoritos", "Ficha ilustrada", "Guias bónus", "Criar conta", "Iniciar sessão"];
    conteudo.append(elemento("h3", titulos[indice]));
    if (indice === 0) {
      conteudo.append(elemento("div", "312 fichas · 13 volumes", "linha-demo"), miniaturas([0,1,2,3]));
    } else if (indice === 1) {
      conteudo.append(elemento("div", "Pesquisar cocktail…", "campo-demo"), miniaturas([3,4]));
    } else if (indice === 2) {
      conteudo.append(elemento("div", "As suas fichas guardadas", "linha-demo"), miniaturas([0,5]));
    } else if (indice === 3) {
      const bloco = elemento("div", "", "miniaturas");
      bloco.style.gridTemplateColumns = "1fr";
      bloco.append(fichas[0].querySelector("img").cloneNode());
      conteudo.append(bloco);
    } else if (indice === 4) {
      ["O Código da Cristalaria", "Conversas ao Balcão", "Operação sem Caos", "20 Cocktails para Começar"]
        .forEach(nome => conteudo.append(elemento("div", nome, "linha-demo")));
    } else {
      conteudo.append(elemento("div", "E-mail", "campo-demo"), elemento("div", "Palavra-passe", "campo-demo"),
        elemento("div", indice === 5 ? "Criar conta" : "Iniciar sessão", "linha-demo"));
    }
    legenda.textContent = descricoes[indice];
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => mostrarEcrã(i));
    tab.addEventListener("keydown", evento => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(evento.key)) return;
      evento.preventDefault();
      const destino = evento.key === "Home" ? 0 : evento.key === "End" ? tabs.length - 1 :
        (i + (evento.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      mostrarEcrã(destino);
      tabs[destino].focus();
    });
  });
  mostrarEcrã(0);
  const endereco = window.BARTENDER_CONFIG?.checkoutUrl?.trim();
  if (endereco) {
    try {
      const url = new URL(endereco);
      if (url.protocol === "https:") {
        document.querySelectorAll(".checkout").forEach(a => { a.href = url.href; });
        document.querySelector("#checkout-info").hidden = true;
      }
    } catch (_) { /* Mantém a indicação de configuração em falta. */ }
  }
})();
