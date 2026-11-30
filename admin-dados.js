const camposLocalAdmin = [
    ['nome', 'Nome', 'text', 120], ['endereco', 'Endereço', 'text', 240], ['cep', 'CEP', 'cep'],
    ['latitude', 'Latitude', 'lat'], ['longitude', 'Longitude', 'lng'],
];

const cadastrosAdmin = {
    blog: {
        tabela: 'posts', busca: 'titulo', ordem: 'criado_em', desc: true, autoria: 'autor_id',
        campos: [
            ['titulo', 'Título', 'text', 160], ['resumo', 'Resumo', 'long', 500],
            ['conteudo', 'Conteúdo', 'long', 30000], ['categoria', 'Categoria', 'text', 100],
            ['imagem_url', 'Imagem', 'imagem'], ['publicado', 'Publicado', 'checkbox'],
        ],
    },
    faq: {
        tabela: 'faq', busca: 'pergunta', ordem: 'ordem', autoria: 'autor_id',
        campos: [
            ['pergunta', 'Pergunta', 'text', 250], ['resposta', 'Resposta', 'long', 8000],
            ['categoria', 'Categoria', 'text', 100], ['ordem', 'Ordem', 'inteiro'],
            ['publicado', 'Publicado', 'checkbox'],
        ],
    },
    pontos: {
        tabela: 'ponto_coleta', busca: 'nome', ordem: 'nome', autoria: 'cadastrado_por_id', mapa: true,
        campos: [...camposLocalAdmin, ['tipo_coleta', 'Tipo de coleta', 'text', 120],
            ['horario_funcionamento', 'Funcionamento', 'opcional', 240]],
    },
    ecopontos: {
        tabela: 'ecopontos', busca: 'nome', ordem: 'nome', mapa: true,
        campos: [...camposLocalAdmin, ['ativo', 'Ativo no mapa', 'checkbox']],
    },
    admins: {
        tabela: 'administradores', busca: 'email', ordem: 'nome',
        campos: [['id', 'ID do usuário no Supabase Auth', 'uuid'], ['nome', 'Nome', 'text', 120],
            ['papel', 'Papel', 'papel']],
    },
};

function elementoAdmin(tag, texto, atributos = {}) {
    const el = document.createElement(tag);
    if (texto != null) el.textContent = texto;
    for (const [nome, valor] of Object.entries(atributos)) el.setAttribute(nome, valor);
    return el;
}

function botaoAdmin(texto, acao, classe = '') {
    const botao = elementoAdmin('button', texto, { type: 'button', class: classe });
    botao.addEventListener('click', acao);
    return botao;
}

function slugAdmin(texto) {
    return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48).replace(/-$/, '') || 'registro';
}

function mensagemAdmin(erro) {
    const falhas = {
        '42501': 'Seu perfil não tem permissão para esta operação.',
        '23505': 'Já existe um registro com estes dados. Verifique o título ou o usuário informado.',
        '23503': 'Há um vínculo com outro registro ou o usuário informado não existe no Supabase Auth.',
        '23514': 'Confira os campos. O banco recusou um dos valores.',
        'PGRST204': 'Falta configurar uma coluna no Supabase.',
        'PGRST205': 'Falta configurar esta tabela no Supabase.',
        'PGRST116': 'O registro mudou ou deixou de estar disponível. Atualize a lista.',
        'EC001': 'O administrador não pode alterar o próprio papel nem remover a própria conta.',
        'EC002': 'O painel precisa manter pelo menos um superadministrador.',
        'EC003': 'Informe o ID de uma conta com e-mail no Supabase Auth.',
    };
    return falhas[erro?.code] || (erro instanceof Error ? erro.message : 'Não foi possível concluir a operação.');
}

function mostrarTotaisAdmin(corpo, cliente, secoes, navegar) {
    const leitura = new AbortController();
    const grade = elementoAdmin('div', null, { class: 'admin-totais' });
    const atalhos = elementoAdmin('div', null, { class: 'admin-acoes' });
    const mensagem = elementoAdmin('p', 'Carregando totais…', { role: 'status' });
    corpo.append(grade, mensagem, atalhos);
    for (const secao of secoes) atalhos.append(botaoAdmin(secoesAdmin[secao], () => navegar(secao)));
    const totais = [
        ['ponto_coleta', 'Pontos de coleta'], ['ecopontos', 'Ecopontos ativos', 'ativo'],
        ['posts', 'Posts publicados', 'publicado'], ['faq', 'Perguntas publicadas', 'publicado'],
    ];
    Promise.all(totais.map(async ([tabela, nome, filtro]) => {
        const valor = elementoAdmin('strong', '…');
        const card = elementoAdmin('div');
        card.append(elementoAdmin('span', nome), valor);
        grade.append(card);
        try {
            let consulta = cliente.from(tabela).select('id', { count: 'exact', head: true });
            if (filtro) consulta = consulta.eq(filtro, true);
            const { count, error } = await consulta.abortSignal(leitura.signal);
            if (error || count == null) throw error;
            valor.textContent = count.toLocaleString('pt-BR');
            return true;
        } catch {
            valor.textContent = 'Indisponível';
            return false;
        }
    })).then(resultados => {
        mensagem.textContent = resultados.every(Boolean) ? '' : 'Alguns totais estão indisponíveis. Tente atualizar a página.';
    });
    return () => leitura.abort();
}

function controleAdmin([nome, rotulo, tipo, max], registro, edicao) {
    const attrs = { name: nome, id: 'campo-' + nome };
    let controle;
    if (tipo === 'papel') {
        controle = elementoAdmin('select', null, attrs);
        for (const [chave, papel] of Object.entries(papeisAdmin)) {
            controle.append(elementoAdmin('option', papel.nome, { value: chave }));
        }
    } else if (tipo === 'long') {
        controle = elementoAdmin('textarea', null, { ...attrs, rows: nome === 'conteudo' ? 7 : 3 });
    } else {
        const numeric = ['lat', 'lng', 'inteiro'].includes(tipo);
        const inputType = numeric ? 'number' : ({ checkbox: 'checkbox', imagem: 'file' }[tipo] || 'text');
        controle = elementoAdmin('input', null, { ...attrs, type: inputType });
        if (numeric) {
            controle.step = tipo === 'inteiro' ? '1' : 'any';
            controle.min = { lat: -90, lng: -180, inteiro: 0 }[tipo];
            controle.max = { lat: 90, lng: 180, inteiro: 1000000 }[tipo];
        }
        if (tipo === 'cep') controle.pattern = '[0-9]{5}-?[0-9]{3}';
        if (tipo === 'uuid') {
            controle.pattern = '[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}';
            controle.readOnly = edicao;
        }
        if (tipo === 'imagem') controle.accept = 'image/jpeg,image/png,image/webp';
    }
    if (tipo === 'checkbox') controle.checked = registro[nome] ?? nome === 'ativo';
    else if (tipo !== 'imagem') controle.value = registro[nome] ?? (tipo === 'inteiro' ? '0' : tipo === 'papel' ? 'editor_conteudo' : '');
    if (max) controle.maxLength = max;
    controle.required = !['imagem', 'checkbox', 'opcional'].includes(tipo);
    const campo = elementoAdmin('div', null, { class: 'admin-campo' });
    campo.append(elementoAdmin('label', rotulo, { for: controle.id }), controle);
    return { campo, controle };
}

function mapaDoCadastro(corpo, latitude, longitude) {
    if (!window.L) return () => {};
    const botao = elementoAdmin('button', 'Escolher coordenadas no mapa', { type: 'button' });
    const area = elementoAdmin('div', null, { class: 'admin-mapa-editor', 'aria-label': 'Mapa para escolher coordenadas', hidden: '' });
    let mapa;
    let marcador;
    botao.addEventListener('click', () => {
        area.hidden = !area.hidden;
        if (area.hidden) return;
        if (mapa) return mapa.invalidateSize();
        const temLocal = latitude.value !== '' && longitude.value !== ''
            && latitude.validity.valid && longitude.validity.valid;
        const local = [Number(latitude.value), Number(longitude.value)];
        mapa = L.map(area, { scrollWheelZoom: false }).setView(temLocal ? local : [-23.669, -46.460], 13);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(mapa);
        if (temLocal) marcador = L.marker(local).addTo(mapa);
        mapa.on('click', evento => {
            latitude.value = evento.latlng.lat.toFixed(7);
            longitude.value = evento.latlng.lng.toFixed(7);
            if (marcador) marcador.setLatLng(evento.latlng);
            else marcador = L.marker(evento.latlng).addTo(mapa);
        });
    });
    corpo.append(botao, area);
    return () => mapa?.remove();
}

async function enviarImagemAdmin(cliente, id, arquivo) {
    const extensoes = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    if (!extensoes[arquivo.type] || arquivo.size > 5 * 1024 * 1024 || !arquivo.size) {
        throw new Error('Use uma imagem JPG, PNG ou WebP de até 5 MB.');
    }
    const caminho = id + '/' + crypto.randomUUID() + '.' + extensoes[arquivo.type];
    const bucket = cliente.storage.from('ecoponto-blog');
    const { error } = await bucket.upload(caminho, arquivo, { contentType: arquivo.type, upsert: false });
    if (error) throw error;
    return bucket.getPublicUrl(caminho).data.publicUrl;
}

function montarCadastroAdmin(corpo, cliente, admin, secao) {
    const config = cadastrosAdmin[secao];
    const status = elementoAdmin('p', '', { role: 'status', class: 'admin-estado' });
    const erro = elementoAdmin('p', '', { role: 'alert', class: 'admin-erro' });
    const editor = elementoAdmin('div');
    const lista = elementoAdmin('ul', null, { class: 'admin-lista', 'aria-label': 'Registros' });
    const paginacao = elementoAdmin('div', null, { class: 'admin-acoes' });
    const ferramentas = elementoAdmin('div', null, { class: 'admin-acoes' });
    const busca = elementoAdmin('input', null, { type: 'search', 'aria-label': 'Buscar registros', placeholder: 'Buscar registros', maxlength: 160 });
    let pagina = 0;
    let filtro = '';
    let leitura;
    let limparMapa;
    let ocupado = false;
    let ativo = true;
    const porPagina = 20;

    function fecharEditor() {
        limparMapa?.();
        limparMapa = null;
        editor.replaceChildren();
    }

    async function listar() {
        leitura?.abort();
        leitura = new AbortController();
        const { signal } = leitura;
        paginacao.replaceChildren();
        lista.replaceChildren();
        status.textContent = 'Carregando registros…';
        erro.textContent = '';
        let consulta = cliente.from(config.tabela).select('*', { count: 'exact' })
            .order(config.ordem, { ascending: !config.desc }).order('id')
            .range(pagina * porPagina, (pagina + 1) * porPagina - 1).abortSignal(signal);
        if (filtro) consulta = consulta.ilike(config.busca, '%' + filtro.replace(/[\\%_]/g, '\\$&') + '%');
        try {
            const { data, count, error } = await consulta;
            if (signal.aborted) return;
            if (error?.code === 'PGRST103' && pagina > 0) {
                pagina--;
                return listar();
            }
            if (error) throw error;
            if (!data.length && pagina > 0) {
                pagina--;
                return listar();
            }
            status.textContent = data.length ? count + ' registro(s).' : 'Nenhum registro encontrado.';
            for (const registro of data) {
                const item = elementoAdmin('li');
                const descricao = elementoAdmin('div');
                descricao.append(elementoAdmin('strong', registro.titulo || registro.pergunta || registro.nome));
                const detalhe = secao === 'admins' ? registro.email + ' · ' + papeisAdmin[registro.papel]?.nome
                    : registro.endereco || (registro.publicado ? 'Publicado' : 'Rascunho');
                descricao.append(elementoAdmin('small', detalhe));
                const acoes = elementoAdmin('div', null, { class: 'admin-acoes' });
                acoes.append(botaoAdmin('Editar', () => { if (!ocupado) abrirEditor(registro); }));
                if (secao !== 'admins' || registro.id !== admin.id) {
                    acoes.append(botaoAdmin(secao === 'admins' ? 'Remover' : 'Excluir', () => excluir(registro), 'admin-perigo'));
                }
                item.append(descricao, acoes);
                lista.append(item);
            }
            function mudarPagina(direcao) {
                if (ocupado) return;
                pagina += direcao;
                listar();
            }
            if (pagina > 0) paginacao.append(botaoAdmin('Anterior', () => mudarPagina(-1)));
            if (count > (pagina + 1) * porPagina) paginacao.append(botaoAdmin('Próxima', () => mudarPagina(1)));
        } catch (falha) {
            if (!signal.aborted) {
                const gestaoBloqueada = secao === 'admins' && ['42501', 'PGRST205'].includes(falha?.code);
                ferramentas.hidden = gestaoBloqueada;
                erro.textContent = gestaoBloqueada
                    ? 'O Supabase ainda não liberou a gestão de administradores neste projeto. Peça ao responsável pelo banco para revisar as permissões da tabela administradores.'
                    : mensagemAdmin(falha);
                status.textContent = '';
            }
        }
    }

    async function executar(acao, mensagem) {
        if (ocupado) return;
        ocupado = true;
        editor.querySelector('fieldset')?.setAttribute('disabled', '');
        erro.textContent = '';
        status.textContent = 'Salvando…';
        try {
            await acao();
            if (!ativo) return;
            fecharEditor();
            await listar();
            if (!erro.textContent) status.textContent = mensagem;
        } catch (falha) {
            erro.textContent = mensagemAdmin(falha);
            status.textContent = '';
        } finally {
            ocupado = false;
            editor.querySelector('fieldset')?.removeAttribute('disabled');
        }
    }

    function excluir(registro) {
        if (ocupado || !confirm('Confirma a remoção deste registro?')) return;
        executar(async () => {
            const { error } = await cliente.from(config.tabela).delete().eq('id', registro.id).select('id').single();
            if (error) throw error;
        }, 'Registro removido.');
    }

    function abrirEditor(registro = {}) {
        fecharEditor();
        const edicao = registro.id != null;
        const form = elementoAdmin('form', null, { class: 'admin-editor' });
        const campos = elementoAdmin('fieldset');
        const controles = {};
        for (const campo of config.campos) {
            const [nome] = campo;
            const { campo: linha, controle } = controleAdmin(campo, registro, edicao);
            controles[nome] = controle;
            if (secao === 'admins' && nome === 'papel' && registro.id === admin.id) controle.disabled = true;
            campos.append(linha);
        }
        if (config.mapa) limparMapa = mapaDoCadastro(campos, controles.latitude, controles.longitude);
        const botoes = elementoAdmin('div', null, { class: 'admin-acoes' });
        botoes.append(elementoAdmin('button', 'Salvar', { type: 'submit' }), botaoAdmin('Cancelar', fecharEditor));
        campos.append(botoes);
        form.append(elementoAdmin('h2', edicao ? 'Editar registro' : 'Novo registro'), campos);
        editor.append(form);
        campos.querySelector('input, textarea, select')?.focus();
        form.addEventListener('submit', evento => {
            evento.preventDefault();
            executar(async () => {
                const dados = {};
                for (const [nome, , tipo] of config.campos) {
                    if (tipo === 'imagem' || (nome === 'id' && edicao) ||
                        (nome === 'papel' && registro.id === admin.id)) continue;
                    const campo = controles[nome];
                    if (tipo === 'checkbox') dados[nome] = campo.checked;
                    else if (campo.type === 'number') dados[nome] = campo.valueAsNumber;
                    else dados[nome] = campo.value.trim();
                    if (campo.required && dados[nome] === '') throw new Error('Preencha os campos obrigatórios.');
                }
                if (config.autoria && !edicao) dados[config.autoria] = admin.id;
                if (secao === 'blog') {
                    if (!edicao) {
                        dados.slug = slugAdmin(dados.titulo) + '-' + crypto.randomUUID().slice(0, 8);
                        dados.autor = admin.nome;
                    }
                    if (controles.imagem_url.files[0]) {
                        dados.imagem_url = await enviarImagemAdmin(cliente, admin.id, controles.imagem_url.files[0]);
                    }
                }
                if (secao === 'ecopontos' && !edicao) dados.id = slugAdmin(dados.nome) + '-' + crypto.randomUUID().slice(0, 8);
                const tabela = cliente.from(config.tabela);
                const consulta = edicao ? tabela.update(dados).eq('id', registro.id) : tabela.insert(dados);
                const { error } = await consulta.select('id').single();
                if (error) throw error;
            }, 'Registro salvo.');
        });
    }

    const formBusca = elementoAdmin('form', null, { role: 'search', class: 'admin-acoes' });
    formBusca.append(busca, elementoAdmin('button', 'Buscar', { type: 'submit' }));
    formBusca.addEventListener('submit', evento => {
        evento.preventDefault();
        if (ocupado) return;
        filtro = busca.value.trim();
        pagina = 0;
        listar();
    });
    ferramentas.append(formBusca, botaoAdmin('Novo registro', () => { if (!ocupado) abrirEditor(); }));
    if (secao === 'pontos') {
        corpo.append(elementoAdmin('p', 'Para exibir um local no mapa público, cadastre-o na seção Ecopontos.'));
    }
    corpo.append(ferramentas, status, erro, editor, lista, paginacao);
    listar();
    return () => {
        ativo = false;
        leitura?.abort();
        fecharEditor();
    };
}
