function iniciarCarrossel() {
  // Declara uma constante usada pelo script.
  const carrossel = document.querySelector('.carrossel');
  // Declara uma constante usada pelo script.
  const cards = Array.from(document.querySelectorAll('.card-programa'));
  // Declara uma constante usada pelo script.
  const botoesPagina = Array.from(document.querySelectorAll('.carrossel-paginacao button'));

  // Executa o código abaixo somente quando esta condição é verdadeira.
  if (!carrossel || cards.length === 0 || botoesPagina.length !== cards.length) return;

  // Declara uma variável cujo valor pode mudar.
  let indiceAtual = 0;
  // Declara uma variável cujo valor pode mudar.
  let temporizador;
  // Declara uma constante usada pelo script.
  const prefereMovimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Define uma função reutilizável com uma parte da lógica.
  function mostrarCard(indice) {
    // Executa uma instrução da lógica da página.
    indiceAtual = (indice + cards.length) % cards.length;
    // Executa uma instrução da lógica da página.
    cards.forEach((card, index) => {
      // Declara uma constante usada pelo script.
      const ativo = index === indiceAtual;
      // Executa uma instrução da lógica da página.
      card.hidden = !ativo;
      // Executa uma instrução da lógica da página.
      card.classList.toggle('ativo', ativo);
      // Executa uma instrução da lógica da página.
      card.setAttribute('aria-hidden', String(!ativo));
    // Fecha o bloco de código atual.
    });
    // Executa uma instrução da lógica da página.
    botoesPagina.forEach((botao, index) => {
      // Executa o código abaixo somente quando esta condição é verdadeira.
      if (index === indiceAtual) {
        // Executa uma instrução da lógica da página.
        botao.setAttribute('aria-current', 'true');
      // Executa uma instrução da lógica da página.
      } else {
        // Executa uma instrução da lógica da página.
        botao.removeAttribute('aria-current');
      // Fecha o bloco de código atual.
      }
    // Fecha o bloco de código atual.
    });
  // Fecha o bloco de código atual.
  }

  // Define uma função reutilizável com uma parte da lógica.
  function iniciarRotacao() {
    // Executa o código abaixo somente quando esta condição é verdadeira.
    if (prefereMovimentoReduzido || cards.length < 2 || temporizador) return;
    // Executa uma instrução da lógica da página.
    temporizador = window.setInterval(() => mostrarCard(indiceAtual + 1), 5000);
  // Fecha o bloco de código atual.
  }

  // Define uma função reutilizável com uma parte da lógica.
  function pausarRotacao() {
    // Configura uma ação ou evento ligado à janela do navegador.
    window.clearInterval(temporizador);
    // Executa uma instrução da lógica da página.
    temporizador = undefined;
  // Fecha o bloco de código atual.
  }

  // Conecta uma ação do usuário a uma função de resposta.
  carrossel.querySelector('.anterior').addEventListener('click', () => {
    // Executa uma instrução da lógica da página.
    mostrarCard(indiceAtual - 1);
  // Fecha o bloco de código atual.
  });
  // Conecta uma ação do usuário a uma função de resposta.
  carrossel.querySelector('.proximo').addEventListener('click', () => {
    // Executa uma instrução da lógica da página.
    mostrarCard(indiceAtual + 1);
  // Fecha o bloco de código atual.
  });
  // Executa uma instrução da lógica da página.
  botoesPagina.forEach((botao, index) => {
    // Conecta uma ação do usuário a uma função de resposta.
    botao.addEventListener('click', () => mostrarCard(index));
  // Fecha o bloco de código atual.
  });

  // Conecta uma ação do usuário a uma função de resposta.
  carrossel.addEventListener('mouseenter', pausarRotacao);
  // Conecta uma ação do usuário a uma função de resposta.
  carrossel.addEventListener('mouseleave', iniciarRotacao);
  // Conecta uma ação do usuário a uma função de resposta.
  carrossel.addEventListener('focusin', pausarRotacao);
  // Conecta uma ação do usuário a uma função de resposta.
  carrossel.addEventListener('focusout', (evento) => {
    // Executa o código abaixo somente quando esta condição é verdadeira.
    if (!carrossel.contains(evento.relatedTarget)) iniciarRotacao();
  // Fecha o bloco de código atual.
  });
  // Conecta uma ação do usuário a uma função de resposta.
  document.addEventListener('visibilitychange', () => {
    // Executa o código abaixo somente quando esta condição é verdadeira.
    if (document.hidden) {
      // Executa uma instrução da lógica da página.
      pausarRotacao();
    // Executa uma instrução da lógica da página.
    } else {
      // Executa uma instrução da lógica da página.
      iniciarRotacao();
    // Fecha o bloco de código atual.
    }
  // Fecha o bloco de código atual.
  });

  // Executa uma instrução da lógica da página.
  mostrarCard(indiceAtual);
  // Executa uma instrução da lógica da página.
  iniciarRotacao();
// Fecha o bloco de código atual.
}

// Conecta uma ação do usuário a uma função de resposta.
window.addEventListener('DOMContentLoaded', iniciarCarrossel);
