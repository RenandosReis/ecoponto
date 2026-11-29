const centroMaua = [-23.669, -46.460];
const areaBuscaMaua = '-46.53,-23.73,-46.36,-23.58';
const urlOpenStreetMap = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const urlPhoton = 'https://photon.komoot.io/api/';
const formatoQuilometros = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const chaveUltimoEcoponto = 'ecoponto.ultimo-consultado';
const chaveCatalogo = 'ecoponto.catalogo';
const apiUltimoEcoponto = 'api/ultimo-ecoponto';

function lerArmazenamento(chave) {
    try {
        return localStorage.getItem(chave);
    } catch {
        return null;
    }
}

function salvarArmazenamento(chave, valor) {
    try {
        localStorage.setItem(chave, valor);
    } catch {
        // O cartão continua funcionando quando o navegador bloqueia o armazenamento.
    }
}

function validarCatalogo(dados) {
    const ids = new Set();
    if (!Array.isArray(dados) || !dados.every(ponto => {
        if (!ponto || typeof ponto.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(ponto.id) || ids.has(ponto.id)) {
            return false;
        }
        ids.add(ponto.id);
        return typeof ponto.nome === 'string' && ponto.nome.trim().length > 0 && ponto.nome.length <= 120 &&
            typeof ponto.endereco === 'string' && ponto.endereco.trim().length > 0 && ponto.endereco.length <= 240 &&
            typeof ponto.cep === 'string' && /^\d{5}-?\d{3}$/.test(ponto.cep) &&
            Number.isFinite(ponto.latitude) && Math.abs(ponto.latitude) <= 90 &&
            Number.isFinite(ponto.longitude) && Math.abs(ponto.longitude) <= 180;
    })) {
        throw new Error('Cadastro de ecopontos inválido.');
    }
    return dados;
}

async function carregarCatalogo() {
    if (location.protocol === 'file:') return { pontos: null, local: true };

    try {
        const signal = AbortSignal.timeout(6500);
        let resposta = await fetch('api/ecopontos', { cache: 'no-store', signal });
        if (resposta.status === 404) {
            const config = await lerJson('ecopontos-publico.json', signal);
            if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)) {
                throw new Error('O catálogo requer uma chave publicável.');
            }
            const url = new URL('/rest/v1/ecopontos', config.url);
            if (url.protocol !== 'https:') throw new Error('O catálogo requer HTTPS.');
            url.search = new URLSearchParams({
                select: 'id,nome,endereco,cep,latitude,longitude',
                ativo: 'eq.true',
                order: 'nome,id',
            });
            resposta = await fetch(url, { headers: { apikey: config.publishableKey }, cache: 'no-store', signal });
        }
        if (!resposta.ok) throw new Error('Cadastro de ecopontos indisponível.');
        const pontos = validarCatalogo(await resposta.json());
        salvarArmazenamento(chaveCatalogo, JSON.stringify(pontos));
        return { pontos, local: resposta.headers.get('X-Ecoponto-Catalogo') === 'cache' };
    } catch {
        try {
            return { pontos: validarCatalogo(JSON.parse(lerArmazenamento(chaveCatalogo))), local: true };
        } catch {
            return { pontos: null, local: true };
        }
    }
}

function itemDoCatalogo(ponto) {
    const item = document.createElement('li');
    item.dataset.ecoponto = ponto.id;
    item.dataset.cep = ponto.cep.replace('-', '');
    const link = document.createElement('a');
    const url = new URL('https://www.openstreetmap.org/');
    url.search = new URLSearchParams({ mlat: ponto.latitude, mlon: ponto.longitude, zoom: 17 });
    link.href = url;
    link.textContent = ponto.nome;
    const endereco = document.createElement('span');
    endereco.className = 'endereco-ecoponto';
    endereco.textContent = ponto.endereco;
    const distancia = document.createElement('span');
    distancia.className = 'distancia-ecoponto';
    distancia.hidden = true;
    item.append(link, endereco, distancia);
    return item;
}

function normalizar(texto) {
    return (texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ').trim();
}

function chaveDaRua(texto) {
    return normalizar(texto).replace(/^(r|rua|av|avenida|tv|travessa|alameda|estrada)\b\s*/, '');
}

async function lerJson(url, signal) {
    const resposta = await fetch(url, { signal });
    if (!resposta.ok) throw new Error('Serviço de busca indisponível.');
    return resposta.json();
}

async function localizarEndereco(consulta, cep, ecopontos, signal) {
    const enderecoDigitado = chaveDaRua(consulta);
    const ruaDigitada = chaveDaRua(consulta.split(',')[0]).replace(/\s+\d+$/, '');
    const pontoOficial = ecopontos.find(ponto => cep
        ? ponto.item.dataset.cep === cep
        : [ponto.endereco.split(',')[0], ponto.endereco.split(' · ')[0]]
            .some(endereco => chaveDaRua(endereco) === enderecoDigitado));

    if (pontoOficial) {
        return { coordenadas: pontoOficial.coordenadas, endereco: pontoOficial.endereco, referencia: true };
    }

    let rua = consulta;
    if (cep) {
        const dadosCep = await lerJson('https://viacep.com.br/ws/' + cep + '/json/', signal);
        if (dadosCep.erro) return null;
        if (dadosCep.ibge !== '3529401') return { foraDeMaua: true };
        if (!dadosCep.logradouro) return null;
        rua = dadosCep.logradouro;
    }

    const url = new URL(urlPhoton);
    url.search = new URLSearchParams({
        q: rua,
        bbox: areaBuscaMaua,
        lat: centroMaua[0],
        lon: centroMaua[1],
        countrycode: 'BR',
        limit: '8',
    });
    const dados = await lerJson(url, signal);
    const ruaProcurada = cep ? chaveDaRua(rua) : ruaDigitada;
    const candidatos = dados.features.filter(({ properties, geometry }) => {
        if (![properties.city, properties.municipality].some(cidade => normalizar(cidade) === 'maua')) {
            return false;
        }
        const nomeRua = chaveDaRua(properties.street || properties.name || '');
        const ruaCorresponde = nomeRua === ruaProcurada || (!cep && nomeRua.length >= 3 &&
            (nomeRua.startsWith(ruaProcurada + ' ') || ruaProcurada.startsWith(nomeRua + ' ')));
        return (properties.street || properties.type === 'street') && ruaCorresponde &&
            geometry.type === 'Point' && geometry.coordinates.slice(0, 2).every(Number.isFinite);
    });
    const resultado = candidatos.find(({ properties }) => cep && properties.postcode?.replace(/\D/g, '') === cep)
        || candidatos[0];
    if (!resultado) return null;

    const [lon, lat] = resultado.geometry.coordinates;
    const local = resultado.properties;
    const endereco = [
        local.street || local.name,
        local.housenumber,
        local.district,
        'Mauá',
    ].filter(Boolean).join(', ');
    return { coordenadas: L.latLng(lat, lon), endereco };
}

function conteudoDoPonto(ponto) {
    const popup = document.createElement('div');
    const nome = document.createElement('strong');
    const endereco = document.createElement('div');
    const link = document.createElement('a');
    nome.textContent = ponto.nome;
    endereco.textContent = ponto.endereco;
    link.textContent = 'Abrir no OpenStreetMap';
    link.href = ponto.link.href;
    popup.append(nome, endereco, link);
    return popup;
}

async function iniciarMapa() {
    const mapaEl = document.getElementById('mapa');
    const avisoMapa = document.getElementById('aviso-mapa');
    const lista = document.getElementById('enderecos-ecopontos');
    const totalEcopontos = document.getElementById('total-ecopontos');
    const instrucaoLista = document.getElementById('instrucao-lista-ecopontos');
    const form = document.getElementById('form-busca-mapa');
    const campo = document.getElementById('busca-endereco');
    const botaoBuscar = form.querySelector('button[type="submit"]');
    const statusBusca = document.getElementById('status-busca-mapa');
    const ultimaBusca = document.getElementById('ultima-busca');
    const ultimaBuscaNome = document.getElementById('ultima-busca-nome');
    const ultimaBuscaEndereco = document.getElementById('ultima-busca-endereco');
    const ultimaBuscaLink = document.getElementById('ultima-busca-link');
    const verTodos = document.getElementById('mapa-ver-todos');
    const legenda = document.getElementById('mapa-legenda');
    const legendaEndereco = document.getElementById('mapa-legenda-endereco');
    const usarArmazenamentoDoAplicativo = ultimaBusca.hasAttribute('data-armazenamento-local');
    let ultimoPonto;
    let versaoConsulta = 0;
    let gravacao = Promise.resolve();

    function mostrarAviso(mensagem) {
        avisoMapa.textContent = mensagem;
        avisoMapa.hidden = !mensagem;
    }

    function atualizarRolagemDaLista() {
        const podeRolar = lista.scrollHeight > lista.clientHeight;
        instrucaoLista.hidden = !podeRolar;
        if (podeRolar) {
            lista.tabIndex = 0;
            lista.setAttribute('aria-describedby', instrucaoLista.id);
        } else {
            lista.removeAttribute('tabindex');
            lista.removeAttribute('aria-describedby');
        }
    }

    new ResizeObserver(atualizarRolagemDaLista).observe(lista);

    if (!window.L) {
        mostrarAviso('O mapa interativo está indisponível. Você pode abrir os endereços pela lista.');
        return;
    }

    const catalogo = await carregarCatalogo();
    if (catalogo.pontos) lista.replaceChildren(...catalogo.pontos.map(itemDoCatalogo));
    const quantidade = lista.children.length;
    totalEcopontos.textContent = quantidade === 1 ? '1 ponto' : quantidade + ' pontos';
    atualizarRolagemDaLista();
    const avisoCatalogo = document.getElementById('aviso-catalogo');
    if (catalogo.local || !lista.children.length) {
        avisoCatalogo.textContent = location.protocol === 'file:'
            ? 'Usando a lista de ecopontos incluída na página.'
            : lista.children.length
                ? 'Exibindo o cadastro disponível neste dispositivo.'
            : 'Nenhum ecoponto ativo no cadastro disponível.';
        avisoCatalogo.hidden = false;
    }

    const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
    const mapa = L.map(mapaEl, { zoomControl: false, zoomAnimation: !movimentoReduzido.matches });
    L.control.zoom({ position: 'topright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(mapa);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(mapa);
    const fundo = L.tileLayer(urlOpenStreetMap, {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    fundo.on('load', () => {
        const carregou = fundo.getContainer()?.querySelector('.leaflet-tile-loaded');
        mostrarAviso(carregou ? '' : location.protocol === 'file:'
            ? 'Para carregar o mapa, execute py -m http.server 8000 nesta pasta e abra http://localhost:8000/mapa.html.'
            : 'O fundo do mapa está indisponível. Os pontos continuam na lista e no mapa.');
    });
    fundo.addTo(mapa);

    const iconeEcoponto = L.divIcon({
        className: 'mapa-pin',
        html: '<span class="mapa-pin-corpo" aria-hidden="true"><svg class="mapa-icone" viewBox="0 0 24 24"><path d="M20 4v4a9 9 0 0 1-9 9H7a7 7 0 0 1 7-7h3M4 20l8-7"/></svg></span>',
        iconSize: [34, 36],
        iconAnchor: [17, 35],
        popupAnchor: [0, -34],
    });
    let pontoAtivo;
    let particulas;

    function destacarPonto(ponto) {
        pontoAtivo?.item.classList.remove('ponto-ativo');
        pontoAtivo?.link.removeAttribute('aria-current');
        pontoAtivo?.marcador.getElement().classList.remove('ponto-ativo');
        pontoAtivo = ponto;
        ponto?.item.classList.add('ponto-ativo');
        ponto?.link.setAttribute('aria-current', 'location');
        ponto?.marcador.getElement().classList.add('ponto-ativo');
    }

    function exibirParticulas(local, tipo) {
        if (movimentoReduzido.matches) return;
        particulas?.remove();
        const camada = document.createElement('div');
        camada.className = 'mapa-particulas mapa-particulas-' + tipo;
        camada.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 6; i++) camada.append(document.createElement('span'));
        L.DomUtil.setPosition(camada, mapa.latLngToLayerPoint(local));
        mapa.getPane('markerPane').append(camada);
        particulas = camada;
        setTimeout(() => camada.remove(), 700);
    }

    function abrirPontoNoMapa(event, ponto) {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        mapa.setView(ponto.coordenadas, 16, { animate: false });
        ponto.marcador.openPopup();
        if (matchMedia('(max-width: 800px)').matches) {
            mapaEl.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
    }

    const ecopontos = [...lista.children].map(item => {
        const link = item.querySelector('a');
        const parametros = new URL(link.href).searchParams;
        const ponto = {
            id: item.dataset.ecoponto,
            item,
            link,
            nome: link.textContent,
            endereco: item.querySelector('.endereco-ecoponto').textContent,
            distancia: item.querySelector('.distancia-ecoponto'),
            coordenadas: L.latLng(Number(parametros.get('mlat')), Number(parametros.get('mlon'))),
        };
        ponto.marcador = L.marker(ponto.coordenadas, { title: ponto.nome, icon: iconeEcoponto })
            .on('add', function () {
                this.getElement().setAttribute('aria-label', ponto.nome);
            })
            .addTo(mapa).bindPopup(conteudoDoPonto(ponto));
        ponto.marcador.on('popupopen', () => {
            registrarConsulta(ponto);
            exibirParticulas(ponto.coordenadas, 'ecoponto');
        });
        link.addEventListener('click', event => abrirPontoNoMapa(event, ponto));
        return ponto;
    });

    const limites = L.latLngBounds(ecopontos.map(ponto => ponto.coordenadas));
    const resultados = new Map();
    let buscaAtiva;
    let marcadorBusca;
    const mostrarTodos = () => limites.isValid()
        ? mapa.fitBounds(limites, { padding: [36, 36], maxZoom: 15, animate: false })
        : mapa.setView(centroMaua, 13, { animate: false });
    mostrarTodos();
    form.hidden = false;
    ultimaBusca.hidden = false;
    legenda.hidden = ecopontos.length === 0;
    verTodos.hidden = ecopontos.length === 0;
    verTodos.addEventListener('click', () => {
        mapa.closePopup();
        destacarPonto();
        mostrarTodos();
    });
    if (location.protocol !== 'file:') {
        mostrarOutrosPontosDeColeta(mapa, limites, verTodos);
    }
    ultimaBuscaLink.addEventListener('click', event => abrirPontoNoMapa(event, ultimoPonto));
    carregarUltimaBusca();

    function exibirUltimaBusca(ponto) {
        ultimoPonto = ponto;
        ultimaBuscaNome.textContent = ponto.nome;
        ultimaBuscaEndereco.textContent = ponto.endereco;
        ultimaBuscaEndereco.hidden = false;
        ultimaBuscaLink.href = ponto.link.href;
        ultimaBuscaLink.hidden = false;
    }

    async function carregarUltimaBusca() {
        let id = lerArmazenamento(chaveUltimoEcoponto);
        if (usarArmazenamentoDoAplicativo) {
            try {
                const resposta = await fetch(apiUltimoEcoponto, { cache: 'no-store' });
                if (resposta.ok) id = await resposta.text() || id;
            } catch {
                // Usa o armazenamento do navegador se o aplicativo estiver indisponível.
            }
        }
        const ponto = ecopontos.find(ponto => ponto.id === id);
        if (!ultimoPonto && ponto) exibirUltimaBusca(ponto);
    }

    function registrarConsulta(ponto) {
        versaoConsulta++;
        destacarPonto(ponto);
        exibirUltimaBusca(ponto);
        salvarArmazenamento(chaveUltimoEcoponto, ponto.id);
        if (usarArmazenamentoDoAplicativo) {
            gravacao = gravacao.then(() => fetch(apiUltimoEcoponto, {
                method: 'PUT',
                headers: { 'X-Ecoponto-Ponto': ponto.id },
                keepalive: true,
            })).catch(() => {});
        }
    }

    function limparResultado() {
        marcadorBusca?.remove();
        marcadorBusca = undefined;
        particulas?.remove();
        legendaEndereco.hidden = true;
        legenda.hidden = ecopontos.length === 0;
        destacarPonto();
        for (const ponto of ecopontos) {
            ponto.distancia.hidden = true;
            lista.append(ponto.item);
        }
        lista.scrollTop = 0;
    }

    function exibirResultado({ coordenadas, endereco, referencia }, versaoInicial) {
        const ordenados = ecopontos.map(ponto => ({
            ponto,
            metros: coordenadas.distanceTo(ponto.coordenadas),
        })).sort((a, b) => a.metros - b.metros);

        for (const { ponto, metros } of ordenados) {
            ponto.distancia.textContent = formatoQuilometros.format(metros / 1000) + ' km';
            ponto.distancia.hidden = false;
            lista.append(ponto.item);
        }
        lista.scrollTop = 0;

        const titulo = referencia ? 'Endereço de referência' : 'Endereço aproximado';
        marcadorBusca = L.circleMarker(coordenadas, {
            radius: 9,
            color: '#fff',
            weight: 3,
            fillColor: '#1659be',
            fillOpacity: 1,
        }).addTo(mapa);
        const textoPopup = document.createElement('span');
        textoPopup.textContent = titulo + ': ' + endereco;
        marcadorBusca.bindPopup(textoPopup);

        mapa.closePopup();
        const maisProximo = ordenados[0]?.ponto;
        if (maisProximo) {
            mapa.fitBounds([coordenadas, maisProximo.coordenadas], { padding: [40, 40], maxZoom: 16, animate: false });
        } else {
            mapa.setView(coordenadas, 16, { animate: false });
        }
        statusBusca.textContent = titulo + ': ' + endereco +
            (maisProximo ? '. Distâncias em linha reta.' : '. Nenhum ecoponto ativo no cadastro.');
        legenda.hidden = false;
        legendaEndereco.hidden = false;
        exibirParticulas(coordenadas, 'endereco');
        if (maisProximo && versaoConsulta === versaoInicial) registrarConsulta(maisProximo);
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (buscaAtiva) return;
        const consulta = campo.value.trim();
        const cep = /^[\d\s.-]+$/.test(consulta) ? consulta.replace(/\D/g, '') : '';
        if ((cep && cep.length !== 8) || /^[\s.-]*$/.test(consulta)) {
            statusBusca.textContent = 'Informe um CEP de 8 dígitos ou o nome de uma rua.';
            campo.focus();
            return;
        }

        limparResultado();
        const chave = cep || normalizar(consulta);
        const pedido = new AbortController();
        const versaoInicial = versaoConsulta;
        buscaAtiva = pedido;
        botaoBuscar.disabled = true;
        statusBusca.textContent = 'Buscando endereço…';
        const prazo = setTimeout(() => pedido.abort(), 12000);
        try {
            if (!resultados.has(chave)) {
                const resultado = await localizarEndereco(consulta, cep, ecopontos, pedido.signal);
                if (buscaAtiva !== pedido) return;
                resultados.set(chave, resultado);
            }

            const resultado = resultados.get(chave);
            if (resultado?.foraDeMaua) {
                statusBusca.textContent = 'Esse CEP está fora de Mauá. Informe um endereço do município.';
            } else if (resultado) {
                exibirResultado(resultado, versaoInicial);
            } else {
                statusBusca.textContent = 'Endereço não encontrado em Mauá. Confira o CEP ou tente o nome da rua.';
            }
        } catch {
            if (buscaAtiva === pedido) {
                statusBusca.textContent = 'A busca está indisponível no momento. Consulte os ecopontos na lista.';
            }
        } finally {
            clearTimeout(prazo);
            if (buscaAtiva === pedido) {
                buscaAtiva = undefined;
                botaoBuscar.disabled = false;
            }
        }
    });

    document.getElementById('limpar-busca-mapa').addEventListener('click', () => {
        buscaAtiva?.abort();
        buscaAtiva = undefined;
        botaoBuscar.disabled = false;
        campo.value = '';
        statusBusca.textContent = '';
        limparResultado();
        mapa.closePopup();
        mostrarTodos();
        campo.focus();
    });
}

iniciarMapa();

async function mostrarOutrosPontosDeColeta(mapa, limites, verTodos) {
    try {
        const dados = await consultarDadosPublicos('ponto_coleta', {
            select: 'id,nome,endereco,latitude,longitude,tipo_coleta', order: 'nome,id',
        });
        const lista = document.getElementById('enderecos-pontos-coleta');
        for (const ponto of dados) {
            if (!ponto.nome || !Number.isFinite(ponto.latitude) || !Number.isFinite(ponto.longitude) ||
                Math.abs(ponto.latitude) > 90 || Math.abs(ponto.longitude) > 180) continue;
            const local = [ponto.latitude, ponto.longitude];
            const url = new URL('https://www.openstreetmap.org/');
            url.search = new URLSearchParams({ mlat: ponto.latitude, mlon: ponto.longitude, zoom: 17 });
            const item = document.createElement('li');
            const link = document.createElement('a');
            link.href = url.href;
            link.textContent = ponto.nome;
            const endereco = document.createElement('span');
            endereco.className = 'endereco-ecoponto';
            endereco.textContent = [ponto.endereco, ponto.tipo_coleta].filter(Boolean).join(' · ');
            item.append(link, endereco);
            lista.append(item);
            const marcador = L.marker(local, { title: ponto.nome, alt: ponto.nome })
                .addTo(mapa).bindPopup(conteudoDoPonto({ ...ponto, link }));
            limites.extend(local);
            link.addEventListener('click', evento => {
                if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
                evento.preventDefault();
                mapa.setView(local, 16, { animate: false });
                marcador.openPopup();
            });
        }
        if (lista.children.length) {
            document.getElementById('pontos-coleta-publicos').hidden = false;
            verTodos.hidden = false;
        }
    } catch {
        // O catálogo de ecopontos é independente e já está disponível no mapa.
    }
}
