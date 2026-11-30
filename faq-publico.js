async function carregarFaqPublico() {
    const secao = document.querySelector('.caixa-faq');
    try {
        const perguntas = await consultarDadosPublicos('faq', {
            select: 'pergunta,resposta,categoria', publicado: 'eq.true', order: 'ordem,id',
        });
        const itens = perguntas.map(pergunta => {
            const item = document.createElement('details');
            item.className = 'item-faq';
            const titulo = document.createElement('summary');
            titulo.textContent = pergunta.pergunta;
            const resposta = document.createElement('p');
            resposta.textContent = pergunta.resposta;
            item.append(titulo, resposta);
            return item;
        });
        secao.querySelectorAll('.item-faq').forEach(item => item.remove());
        if (itens.length) secao.append(...itens);
        else {
            const aviso = document.createElement('p');
            aviso.textContent = 'Nenhuma pergunta publicada.';
            secao.append(aviso);
        }
    } catch (falha) {
        if (falha.code === 'PGRST205') {
            secao.querySelectorAll('.item-faq').forEach(item => { item.hidden = false; });
        } else {
            const aviso = document.createElement('p');
            aviso.textContent = 'Não foi possível carregar as perguntas.';
            secao.append(aviso);
        }
    }
}

carregarFaqPublico();
