const ecopontos = [
  {
    nome: 'Ecoponto Parque das Américas',
    endereco: 'R. Geovani Batista Lorenzetto, 85, Mauá - SP',
    lat: -23.6923955,
    lng: -46.4423584,
  },
  {
    nome: 'Ecoponto Jardim Cerqueira Leite',
    endereco: 'R. Washington Luiz, 2200, Mauá - SP',
    lat: -23.6602057,
    lng: -46.4510931,
  },
  {
    nome: 'PEV Jardim Zaíra',
    endereco: 'Av. Washington Luiz, s/n, Mauá - SP',
    lat: -23.6484225,
    lng: -46.4330135,
  },
];

let mapaAtivo;
let marcadorBusca;
let buscaAbortController;
let limitesEcopontos;
const marcadoresPorIndice = [];

function normalizarEndereco(endereco) {
  return endereco
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function criarConteudoPopup(grupo) {
  const conteudo = document.createElement('div');

  grupo.ecopontos.forEach((ecoponto, indice) => {
    if (indice > 0) conteudo.append(document.createElement('hr'));

    const nome = document.createElement('strong');
    nome.textContent = ecoponto.nome;
    conteudo.append(nome, document.createElement('br'));

    const endereco = document.createElement('span');
    endereco.textContent = ecoponto.endereco;
    conteudo.append(endereco);
  });

  return conteudo;
}

function inicializarMapa() {
  const mapaEl = document.getElementById('mapa');
  if (!mapaEl) return;

  if (typeof L === 'undefined') {
    mapaEl.textContent = 'Não foi possível carregar o mapa. Recarregue a página para tentar novamente.';
    return;
  }

  mapaAtivo = L.map(mapaEl).setView([-23.6683, -46.4616], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(mapaAtivo);

  const gruposPorEndereco = new Map();
  ecopontos.forEach((ecoponto, indice) => {
    const chaveEndereco = normalizarEndereco(ecoponto.endereco);
    let grupo = gruposPorEndereco.get(chaveEndereco);

    if (!grupo) {
      grupo = { ecopontos: [], indices: [], lat: ecoponto.lat, lng: ecoponto.lng };
      gruposPorEndereco.set(chaveEndereco, grupo);
    }

    grupo.ecopontos.push(ecoponto);
    grupo.indices.push(indice);
  });

  limitesEcopontos = L.latLngBounds([]);
  gruposPorEndereco.forEach((grupo) => {
    const posicao = [grupo.lat, grupo.lng];
    const opcoes = grupo.ecopontos.length > 1
      ? {
          icon: L.divIcon({
            className: '',
            html: `<span class="marcador-agrupado">${grupo.ecopontos.length}</span>`,
            iconSize: [38, 38],
            iconAnchor: [19, 19],
          }),
          title: `${grupo.ecopontos.length} ecopontos neste endereço`,
        }
      : { title: grupo.ecopontos[0].nome };
    const marcador = L.marker(posicao, opcoes)
      .addTo(mapaAtivo)
      .bindPopup(criarConteudoPopup(grupo));

    grupo.indices.forEach((indice) => {
      marcadoresPorIndice[indice] = marcador;
    });
    limitesEcopontos.extend(posicao);
  });

  if (limitesEcopontos.isValid()) {
    mapaAtivo.fitBounds(limitesEcopontos, { padding: [30, 30], maxZoom: 13 });
  }

  document.querySelectorAll('.lista-ecopontos li[data-index]').forEach((itemLista) => {
    itemLista.addEventListener('click', () => {
      const marcador = marcadoresPorIndice[Number(itemLista.dataset.index)];
      if (!marcador) return;

      mapaAtivo.setView(marcador.getLatLng(), 16);
      marcador.openPopup();
    });
  });
}

async function buscarEnderecoNoMapa(event) {
  event.preventDefault();

  const campoBusca = document.getElementById('busca-endereco');
  const statusBusca = document.getElementById('status-busca-mapa');
  const consulta = campoBusca.value.trim();
  const somenteNumeros = consulta.replace(/\D/g, '');
  const pareceCep = /^[\d\s.-]+$/.test(consulta);

  if (!consulta) {
    statusBusca.textContent = 'Digite um CEP ou o nome de uma rua.';
    campoBusca.focus();
    return;
  }

  if (pareceCep && somenteNumeros.length !== 8) {
    statusBusca.textContent = 'O CEP deve ter 8 números. Você também pode buscar pelo nome da rua.';
    campoBusca.focus();
    return;
  }

  if (!mapaAtivo) {
    statusBusca.textContent = 'A busca no mapa está indisponível. Recarregue a página e tente novamente.';
    return;
  }

  if (buscaAbortController) buscaAbortController.abort();
  buscaAbortController = new AbortController();
  statusBusca.textContent = 'Buscando endereço...';

  const ehCep = somenteNumeros.length === 8 && pareceCep;
  const parametros = new URLSearchParams({
    format: 'jsonv2',
    limit: '1',
    countrycodes: 'br',
    ...(ehCep
      ? { postalcode: consulta, city: 'Mauá', state: 'São Paulo', country: 'Brasil' }
      : { q: `${consulta}, Mauá, São Paulo, Brasil` }),
  });

  try {
    const resposta = await fetch(`https://nominatim.openstreetmap.org/search?${parametros}`, {
      signal: buscaAbortController.signal,
      headers: { 'Accept-Language': 'pt-BR' },
    });

    if (!resposta.ok) throw new Error(`Busca de endereço retornou HTTP ${resposta.status}`);

    const resultados = await resposta.json();
    if (!resultados.length) {
      statusBusca.textContent = 'Não encontramos esse endereço em Mauá. Confira o CEP ou tente outra forma de escrever a rua.';
      return;
    }

    const resultado = resultados[0];
    const latitude = Number(resultado.lat);
    const longitude = Number(resultado.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw new Error('A busca de endereço retornou coordenadas inválidas.');
    }

    const posicao = [latitude, longitude];
    const conteudoPopup = document.createElement('span');
    conteudoPopup.textContent = `Endereço buscado: ${resultado.display_name}`;
    mapaAtivo.setView(posicao, 16);
    if (marcadorBusca) marcadorBusca.remove();
    marcadorBusca = L.marker(posicao, { title: `Endereço buscado: ${resultado.display_name}` })
      .addTo(mapaAtivo)
      .bindPopup(conteudoPopup)
      .openPopup();
    statusBusca.textContent = `Endereço encontrado: ${resultado.display_name}. Os ecopontos continuam listados abaixo.`;
  } catch (erro) {
    if (erro.name === 'AbortError') return;
    console.error('Não foi possível buscar o endereço no mapa.', erro);
    statusBusca.textContent = 'Não foi possível buscar esse endereço. Verifique sua conexão e tente novamente.';
  }
}

function limparBuscaMapa() {
  const campoBusca = document.getElementById('busca-endereco');
  const statusBusca = document.getElementById('status-busca-mapa');

  if (buscaAbortController) buscaAbortController.abort();
  campoBusca.value = '';
  statusBusca.textContent = '';

  if (marcadorBusca) {
    marcadorBusca.remove();
    marcadorBusca = null;
  }

  if (mapaAtivo && limitesEcopontos && limitesEcopontos.isValid()) {
    mapaAtivo.fitBounds(limitesEcopontos, { padding: [30, 30], maxZoom: 13 });
  }
}

window.addEventListener('DOMContentLoaded', inicializarMapa);

const formBuscaMapa = document.getElementById('form-busca-mapa');
const botaoLimparBuscaMapa = document.getElementById('limpar-busca-mapa');

if (formBuscaMapa) {
  formBuscaMapa.addEventListener('submit', buscarEnderecoNoMapa);
}

if (botaoLimparBuscaMapa) {
  botaoLimparBuscaMapa.addEventListener('click', limparBuscaMapa);
}

function iniciarCarrossel() {
  const carrossel = document.querySelector('.carrossel');
  const cards = Array.from(document.querySelectorAll('.card-programa'));
  const botoesPagina = Array.from(document.querySelectorAll('.carrossel-paginacao button'));

  if (!carrossel || cards.length === 0 || botoesPagina.length !== cards.length) return;

  let indiceAtual = 0;
  let temporizador;
  const prefereMovimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function mostrarCard(indice) {
    indiceAtual = (indice + cards.length) % cards.length;
    cards.forEach((card, index) => {
      const ativo = index === indiceAtual;
      card.hidden = !ativo;
      card.classList.toggle('ativo', ativo);
      card.setAttribute('aria-hidden', String(!ativo));
    });
    botoesPagina.forEach((botao, index) => {
      if (index === indiceAtual) {
        botao.setAttribute('aria-current', 'true');
      } else {
        botao.removeAttribute('aria-current');
      }
    });
  }

  function iniciarRotacao() {
    if (prefereMovimentoReduzido || cards.length < 2 || temporizador) return;
    temporizador = window.setInterval(() => mostrarCard(indiceAtual + 1), 5000);
  }

  function pausarRotacao() {
    window.clearInterval(temporizador);
    temporizador = undefined;
  }

  carrossel.querySelector('.anterior').addEventListener('click', () => mostrarCard(indiceAtual - 1));
  carrossel.querySelector('.proximo').addEventListener('click', () => mostrarCard(indiceAtual + 1));
  botoesPagina.forEach((botao, index) => {
    botao.addEventListener('click', () => mostrarCard(index));
  });

  carrossel.addEventListener('mouseenter', pausarRotacao);
  carrossel.addEventListener('mouseleave', iniciarRotacao);
  carrossel.addEventListener('focusin', pausarRotacao);
  carrossel.addEventListener('focusout', (evento) => {
    if (!carrossel.contains(evento.relatedTarget)) iniciarRotacao();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pausarRotacao();
    } else {
      iniciarRotacao();
    }
  });

  mostrarCard(indiceAtual);
  iniciarRotacao();
}

window.addEventListener('DOMContentLoaded', iniciarCarrossel);
