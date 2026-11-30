async function iniciarLoginAdmin() {
    const form = document.getElementById('form-conta');
    const campos = document.getElementById('campos-conta');
    const email = document.getElementById('conta-email');
    const senha = document.getElementById('conta-senha');
    const estado = document.getElementById('conta-estado');
    const erro = document.getElementById('conta-erro');
    const motivo = new URLSearchParams(window.location.search).get('motivo');
    let cliente;

    function definirEstado(mensagem, bloqueado = Boolean(mensagem)) {
        campos.disabled = bloqueado;
        form.setAttribute('aria-busy', String(Boolean(mensagem)));
        estado.textContent = mensagem;
    }

    if (motivo === 'permissao') erro.textContent = 'Esta conta não tem acesso ao painel administrativo.';
    if (motivo === 'sessao') erro.textContent = 'Sua sessão expirou. Entre novamente.';

    definirEstado('Conectando…');
    try {
        cliente = await criarClienteAuth(chaveSessaoEcoPonto);
    } catch {
        definirEstado('', true);
        erro.textContent = 'O login está indisponível no momento. Atualize a página para tentar de novo.';
        return;
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (campos.disabled) return;
        erro.textContent = '';
        definirEstado('Entrando…');
        try {
            const { error } = await cliente.auth.signInWithPassword({
                email: email.value.trim(),
                password: senha.value,
            });
            if (error) {
                erro.textContent = erroDeLogin(error);
                return;
            }
            window.location.replace('admin.html' + window.location.hash);
        } catch {
            erro.textContent = 'Não foi possível iniciar sua sessão. Tente novamente.';
        } finally {
            senha.value = '';
            definirEstado('');
        }
    });

    definirEstado('');
}

iniciarLoginAdmin();
