const secoesAdmin = {
    inicio: 'Visão geral',
    blog: 'Blog',
    faq: 'FAQ',
    pontos: 'Pontos de coleta',
    ecopontos: 'Ecopontos',
    admins: 'Administradores',
};

async function iniciarAdmin() {
    const estado = document.getElementById('admin-estado');
    const erro = document.getElementById('admin-erro');
    const aviso = document.getElementById('admin-aviso-painel');
    const painel = document.getElementById('admin-painel');
    const conta = document.getElementById('admin-conta');
    const voltar = document.getElementById('admin-voltar');
    const menu = document.getElementById('admin-menu');
    const titulo = document.getElementById('admin-secao-titulo');
    const conteudo = document.getElementById('admin-secao-conteudo');
    let desmontarSecao;

    function voltarParaLogin(destino = 'conta.html') {
        conta.hidden = true;
        painel.hidden = true;
        desmontarSecao?.();
        menu.replaceChildren();
        window.location.replace(destino);
    }

    function mostrarPainel(cliente, admin) {
        const papel = papeisAdmin[admin.papel];
        const secoes = ['inicio', ...papel.secoes];
        function abrirSecao(secao) {
            desmontarSecao?.();
            conteudo.replaceChildren();
            const permitido = secoes.includes(secao);
            const atual = permitido ? secao : 'inicio';
            for (const botao of menu.querySelectorAll('button')) {
                if (botao.dataset.secao === atual) botao.setAttribute('aria-current', 'page');
                else botao.removeAttribute('aria-current');
            }
            titulo.textContent = secoesAdmin[atual];
            if (!permitido) conteudo.append(elementoAdmin('p', 'Seu perfil não tem acesso a esta seção.', { role: 'alert' }));
            const corpo = elementoAdmin('div');
            conteudo.append(corpo);
            desmontarSecao = atual === 'inicio'
                ? mostrarTotaisAdmin(corpo, cliente, papel.secoes, navegar)
                : montarCadastroAdmin(corpo, cliente, admin, atual);
            titulo.focus();
        }

        function navegar(secao) {
            history.replaceState(null, '', '#' + secao);
            abrirSecao(secao);
        }

        const botoes = secoes.map(secao => {
            const botao = document.createElement('button');
            botao.type = 'button';
            botao.textContent = secoesAdmin[secao];
            botao.dataset.secao = secao;
            botao.addEventListener('click', () => navegar(secao));
            return botao;
        });
        menu.replaceChildren(...botoes);
        document.getElementById('admin-nome').textContent = admin.nome?.trim() || 'Administrador';
        document.getElementById('admin-papel').textContent = papel.nome;
        aviso.hidden = true;
        voltar.hidden = true;
        conta.hidden = false;
        painel.hidden = false;
        abrirSecao(location.hash.slice(1) || 'inicio');
        window.addEventListener('hashchange', () => {
            if (!painel.hidden) abrirSecao(location.hash.slice(1) || 'inicio');
        });
    }

    estado.textContent = 'Verificando o acesso ao painel…';
    try {
        if (!window.sessionStorage.getItem(chaveSessaoEcoPonto)) {
            voltarParaLogin('conta.html' + window.location.hash);
            return;
        }

        const cliente = await criarClienteAuth(chaveSessaoEcoPonto);
        const { data: { session }, error: erroSessao } = await cliente.auth.getSession();
        if (erroSessao?.name === 'AuthRetryableFetchError') throw erroSessao;
        if (!session) {
            voltarParaLogin('conta.html' + window.location.hash);
            return;
        }
        const { data: { user }, error: erroUsuario } = await cliente.auth.getUser();
        if (erroUsuario?.name === 'AuthRetryableFetchError') throw erroUsuario;
        if (erroUsuario || !user) {
            await encerrarSessaoAuth(cliente, chaveSessaoEcoPonto).catch(() => {});
            voltarParaLogin('conta.html?motivo=sessao');
            return;
        }
        const admin = await buscarAdministrador(cliente, user.id);
        if (!admin) {
            await encerrarSessaoAuth(cliente, chaveSessaoEcoPonto).catch(() => {});
            voltarParaLogin('conta.html?motivo=permissao');
            return;
        }
        cliente.auth.onAuthStateChange(evento => {
            if (evento === 'SIGNED_OUT') voltarParaLogin();
        });
        document.getElementById('admin-sair').addEventListener('click', async () => {
            painel.hidden = true;
            conta.hidden = true;
            aviso.hidden = false;
            estado.textContent = 'Encerrando a sessão…';
            await encerrarSessaoAuth(cliente, chaveSessaoEcoPonto).catch(() => {});
            voltarParaLogin();
        });
        mostrarPainel(cliente, admin);
    } catch {
        erro.textContent = 'Não foi possível verificar o acesso ao painel. Tente novamente.';
    } finally {
        estado.textContent = '';
    }
}

iniciarAdmin();
