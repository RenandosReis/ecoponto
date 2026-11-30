# EcoPonto

Site de ecopontos de Mauá baseado em [RenandosReis/ecoponto](https://github.com/RenandosReis/ecoponto). O mapa usa Leaflet e OpenStreetMap. O painel usa Supabase Auth, PostgreSQL e Storage.

## Abrir o site

No Windows de 64 bits, baixe o [executável do EcoPonto](Abrir%20EcoPonto%20-%20Python%20e%20Supabase.exe) ou extraia o ZIP deste repositório e dê dois cliques em `Abrir EcoPonto - Python e Supabase.exe`. O executável inclui o Python e as dependências. Ele inicia o servidor e abre o site e a tela de login no navegador padrão. Mantenha a janela do servidor aberta. A consulta ao Supabase e o mapa-base precisam de internet.

Para gerar o executável em um Windows de 64 bits com Python 3.14, execute na raiz do repositório:

```powershell
py -3.14 -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r windows/requirements-build.txt
& .\.venv\Scripts\python.exe -m PyInstaller windows/EcoPonto.spec
```

O arquivo fica na pasta `dist`. O executável usa a configuração pública de `ecopontos-publico.json` e mantém os registros locais de denúncias no perfil do Windows.

O mapa precisa ser aberto por HTTP para carregar os blocos do OpenStreetMap; abrir `mapa.html` diretamente como arquivo (`file://`) impede o carregamento do mapa. No Windows, abra o PowerShell nesta pasta, execute `py -m http.server 8000` e acesse `http://localhost:8000/mapa.html`. Se `py` não estiver disponível, use `python -m http.server 8000`. Mantenha o terminal aberto enquanto usa o site. Os cinco ecopontos incluídos na página ficam disponíveis; a busca por endereço depende dos serviços externos de CEP e geocodificação.

Para usar o restante do site, use o executável Windows distribuído com o projeto ou sirva a pasta por HTTP. As rotas de contato e denúncia exigem `server.py`, suas dependências Python e a configuração de servidor já usada pelo projeto. Para abrir a administração, acrescente `admin.html` ao endereço do site.

O acesso direto do navegador usa a chave publicável. Em um ambiente de teste, aponte `ecopontos-publico.json` para o projeto de teste, e ajuste as variáveis do servidor para o mesmo projeto se estiver usando o Python. Monte o executável novamente para incorporar essa configuração.

## Ativação do painel

O login legado em `administrador` pode abrir o painel, enquanto a seção Administradores depende de permissões na tabela `administradores`. Se a seção informar que a gestão está bloqueada, confira a estrutura e as políticas pelo inventário antes de aplicar os SQLs.

1. Use um Supabase de teste com a estrutura base do EcoPonto. Rode `supabase/painel/00_inventario.sql` no SQL Editor e salve as políticas e restrições retornadas. Confira especialmente os nomes das chaves estrangeiras em posts e pontos de coleta e os papéis legados. O inventário é somente leitura. Se o editor mostrar apenas a última grade, selecione e execute cada `SELECT` do inventário individualmente, sem o `BEGIN` e o `ROLLBACK`.
2. Execute os arquivos numerados de `01` a `05` na ordem, verificando o resultado de cada transação. Os SQLs são pensados para uma primeira aplicação. O arquivo `02` copia as contas da tabela legada `administrador`, convertendo `admin` em `superadmin` e `editor` em `editor_conteudo`. A tabela legada e `is_admin()` continuam vinculados ao formulário de suporte.
3. No banco auditado, a tabela `ecopontos` e os cinco registros iniciais já existem. O arquivo antigo `202611270001_ecopontos.sql` em `supabase/migrations` fica como referência da implantação inicial. Para esse banco, use a sequência de `supabase/painel`. A migration antiga revoga permissões de escrita, por isso não deve ser repetida depois do SQL `04`.
4. Entre com a conta migrada como superadministrador. Crie ou convide contas no Supabase Auth e, no painel, use o ID delas para cadastrar o editor e o gestor. A senha é administrada pelo próprio Supabase Auth. Caso o banco de teste tenha a tabela legada vazia, primeiro insira uma conta Auth existente como `superadmin` pelo SQL Editor, informando as colunas `id`, `nome` e `papel` em `public.administradores`.
5. Confira cadastro, edição e exclusão para cada seção autorizada. Use também uma conta comum, um editor tentando abrir `admin.html#pontos`, um post em rascunho por link direto e um cadastro ativo na seção Ecopontos para confirmar a publicação no mapa. Compare os totais da visão geral com os do banco.

O site público consulta apenas posts e perguntas publicados. O campo de conteúdo do blog é exibido como texto, com as quebras de linha preservadas. As imagens são enviadas ao bucket público `ecoponto-blog`. Um arquivo desse bucket pode ser acessado por seu URL mesmo enquanto a postagem estiver em rascunho.
