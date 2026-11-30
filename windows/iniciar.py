import json
import os
import sys
import webbrowser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path


def iniciar():
    if getattr(sys, "frozen", False):
        arquivos = Path(sys._MEIPASS) / "ecoponto"
    else:
        arquivos = Path(__file__).resolve().parents[1]
        sys.path.insert(0, str(arquivos))
    config = json.loads((arquivos / "ecopontos-publico.json").read_text(encoding="utf-8"))
    chave_publicavel = config["publishableKey"]
    os.environ.update(
        SUPABASE_URL=config["url"],
        SUPABASE_KEY=chave_publicavel,
        SUPABASE_PUBLISHABLE_KEY=chave_publicavel,
        PYTHON_DOTENV_DISABLED="1",
    )

    import server

    dados = Path(os.environ["LOCALAPPDATA"]) / "EcoPonto" / "Python"
    server.DATA_FILE = dados / "denuncias.json"
    handler = partial(server.EcoMovimentoHandler, directory=str(arquivos))
    with ThreadingHTTPServer(("127.0.0.1", 8000), handler) as http:
        site = f"http://127.0.0.1:{http.server_port}/"
        painel = site + "admin.html"
        print(f"Site    {site}")
        print(f"Painel  {painel}")
        print("Deixe esta janela aberta enquanto usa o EcoPonto.", flush=True)
        if "--sem-abas" not in sys.argv:
            webbrowser.open(site, new=2)
            webbrowser.open(painel, new=2)
        http.serve_forever()


if __name__ == "__main__":
    try:
        iniciar()
    except KeyboardInterrupt:
        pass
    except Exception as erro:
        if getattr(erro, "winerror", None) == 10048:
            print("A porta 8000 está em uso. Feche a outra janela do servidor do EcoPonto e tente de novo.")
        else:
            print(f"Não foi possível iniciar o EcoPonto. {erro}")
        if "--sem-abas" not in sys.argv:
            input("Pressione Enter para fechar.")
        sys.exit(1)
