async function criarClienteAuth(chaveSessao) {
    const opcoes = { cache: 'no-store', signal: AbortSignal.timeout(7000) };
    let resposta = await fetch('api/config-admin', opcoes);
    if (resposta.status === 404) {
        resposta = await fetch('ecopontos-publico.json', opcoes);
    }
    if (!resposta.ok) throw new Error('Configuração indisponível.');

    const { url, publishableKey } = await resposta.json();
    const projeto = new URL(url);
    if (projeto.protocol !== 'https:' || projeto.username || projeto.password ||
        !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey ?? '')) {
        throw new Error('Configuração pública inválida.');
    }

    return window.supabase.createClient(projeto.origin, publishableKey, {
        auth: {
            storage: window.sessionStorage,
            storageKey: chaveSessao,
            persistSession: true,
            detectSessionInUrl: false,
        },
    });
}

function erroDeLogin(erro) {
    if (erro.code === 'invalid_credentials') return 'E-mail ou senha incorretos.';
    if (erro.code === 'email_not_confirmed') return 'Confirme seu e-mail antes de entrar.';
    if (erro.status === 429) return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
    return 'Não foi possível entrar. Tente novamente.';
}

async function encerrarSessaoAuth(cliente, chaveSessao) {
    try {
        const { error } = (await cliente.auth.signOut({ scope: 'local' })) ?? {};
        if (error) throw error;
    } finally {
        window.sessionStorage.removeItem(chaveSessao);
    }
}
const chaveSessaoEcoPonto = 'ecoponto-conta-auth';

window.addEventListener('pageshow', evento => {
    if (evento.persisted) window.location.reload();
});

