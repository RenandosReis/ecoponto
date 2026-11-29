const papeisAdmin = {
    superadmin: { nome: 'Superadministrador', secoes: ['blog', 'faq', 'pontos', 'ecopontos', 'admins'] },
    editor_conteudo: { nome: 'Editor de conteúdo', secoes: ['blog', 'faq'] },
    gestor_pontos: { nome: 'Gestor de pontos', secoes: ['pontos', 'ecopontos'] },
};

async function buscarAdministrador(cliente, id) {
    // A função consulta administradores pelo auth.uid() e devolve apenas id, nome e papel da própria conta.
    const { data: admin, error } = await cliente.rpc('obter_meu_acesso_admin')
        .abortSignal(AbortSignal.timeout(5000))
        .maybeSingle();

    if (['PGRST202', '42P01', '42501'].includes(error?.code)) return null;
    if (error) throw error;
    return admin?.id === id && Object.hasOwn(papeisAdmin, admin.papel) ? admin : null;
}
