async function carregarPosts() {
    const container = document.querySelector('.grid-posts');
    try {
        let posts;
        try {
            posts = await consultarDadosPublicos('posts', {
                select: 'titulo,slug,resumo,categoria,imagem_url,criado_em',
                publicado: 'eq.true', order: 'criado_em.desc', limit: '6',
            });
        } catch {
            const resposta = await fetch('api/posts', { cache: 'no-store', signal: AbortSignal.timeout(6500) });
            if (!resposta.ok) throw new Error('Postagens indisponíveis.');
            posts = (await resposta.json()).posts;
        }

        if (!posts.length) {
            container.textContent = 'Nenhuma postagem publicada.';
            return;
        }
        container.replaceChildren(...posts.map(post => {
            const card = document.createElement('article');
            card.className = 'card-post';
            const imagem = imagemPublica(post.imagem_url, '');
            if (imagem) {
                imagem.className = 'imagem-post';
                card.append(imagem);
            }
            const conteudo = document.createElement('div');
            conteudo.className = 'card-post-conteudo';
            const categoria = document.createElement('span');
            categoria.textContent = post.categoria || '';
            const titulo = document.createElement('h2');
            titulo.textContent = post.titulo;
            const data = document.createElement('p');
            data.className = 'data';
            data.textContent = post.criado_em ? new Date(post.criado_em).toLocaleDateString('pt-BR') : '';
            const resumo = document.createElement('p');
            resumo.textContent = post.resumo || '';
            const link = document.createElement('a');
            link.href = 'post.html?' + new URLSearchParams({ slug: post.slug });
            link.className = 'leia-mais';
            link.textContent = 'Leia mais';
            conteudo.append(categoria, titulo, data, resumo, link);
            card.append(conteudo);
            return card;
        }));
    } catch {
        container.textContent = 'Não foi possível carregar as postagens.';
    }
}

carregarPosts();
