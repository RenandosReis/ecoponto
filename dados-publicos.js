async function consultarDadosPublicos(tabela, parametros) {
    const opcoes = { signal: AbortSignal.timeout(6500), cache: 'no-store' };
    let resposta = await fetch('api/config-admin', opcoes);
    if (resposta.status === 404) resposta = await fetch('ecopontos-publico.json', opcoes);
    if (!resposta.ok) throw new Error('Fonte de dados indisponível.');

    const { url, publishableKey } = await resposta.json();
    const projeto = new URL(url);
    if (projeto.protocol !== 'https:' || projeto.username || projeto.password ||
        !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
        throw new Error('Configuração pública inválida.');
    }

    const consulta = new URL('/rest/v1/' + tabela, projeto);
    consulta.search = new URLSearchParams(parametros);
    const dados = await fetch(consulta, { ...opcoes, headers: { apikey: publishableKey } });
    if (!dados.ok) {
        const falha = await dados.json().catch(() => ({}));
        throw Object.assign(new Error('Dados indisponíveis.'), { code: falha.code });
    }
    return dados.json();
}

function imagemPublica(url, alternativa) {
    if (!url) return null;
    try {
        const origem = new URL(url, document.baseURI);
        if (origem.protocol !== 'https:' && !(origem.protocol === 'http:' && origem.origin === location.origin)) return null;
        const imagem = document.createElement('img');
        imagem.alt = alternativa;
        imagem.loading = 'lazy';
        imagem.decoding = 'async';
        imagem.addEventListener('error', () => imagem.remove(), { once: true });
        imagem.src = origem.href;
        return imagem;
    } catch {
        return null;
    }
}
