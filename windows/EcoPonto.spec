from pathlib import Path


pasta = Path(SPECPATH).resolve()
site = pasta.parent
extensoes = {".html", ".css", ".js", ".jpg", ".png"}
arquivos = [
    (str(arquivo), "ecoponto")
    for arquivo in site.iterdir()
    if arquivo.is_file() and arquivo.suffix.lower() in extensoes
]
arquivos.extend([
    (str(site / "ecopontos-publico.json"), "ecoponto"),
    (str(site / "vendor"), "ecoponto/vendor"),
])

analise = Analysis(
    [str(pasta / "iniciar.py")],
    pathex=[str(site)],
    datas=arquivos,
)
executavel = EXE(
    PYZ(analise.pure),
    analise.scripts,
    analise.binaries,
    analise.datas,
    name="Abrir EcoPonto - Python e Supabase",
    console=True,
    upx=False,
)
