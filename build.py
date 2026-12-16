#!/usr/bin/env python3
"""Gera o site estático do SPOT em _site/ (português na raiz, inglês em /en/, espanhol em /es/).

Fontes: _data/*.yml (campos traduzidos terminam em _en / _es) e content/**.md
(traduções: arquivo.en.md / arquivo.es.md ao lado do original).

Uso:  python build.py            # gera _site/
      python build.py --check    # só valida os dados (não gera)
"""
import datetime as dt
import html
import re
import shutil
import sys
import unicodedata
from email.utils import format_datetime
from pathlib import Path

import markdown
import yaml
from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "_site"
MD = markdown.Markdown(extensions=["extra", "sane_lists", "smarty"])


# ------------------------------------------------------------------ utilidades
def md(text: str) -> str:
    MD.reset()
    return MD.convert(text or "")


def md_inline(text: str) -> str:
    out = md(text).strip()
    return re.sub(r"^<p>(.*)</p>$", r"\1", out, flags=re.S)


def load(name):
    p = ROOT / "_data" / f"{name}.yml"
    if not p.exists():
        return {}
    with open(p, encoding="utf-8") as fh:
        return yaml.safe_load(fh) or {}


def read_front(path: Path):
    raw = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", raw, flags=re.S)
    if not m:
        raise ValueError(f"{path}: faltando cabeçalho --- ... ---")
    return yaml.safe_load(m.group(1)) or {}, m.group(2)


def norm(t) -> str:
    t = unicodedata.normalize("NFKD", str(t or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def destacar(autores: str, nomes) -> str:
    out = html.escape(autores or "")
    for n in nomes or []:
        out = out.replace(html.escape(n), f"<strong>{html.escape(n)}</strong>")
    return out


def iniciais_spot(nome: str) -> str:
    """Contorna as iniciais S, P, O, T do nome do laboratório (o O em vermelho), como no logo."""
    out = []
    for w in (nome or "").split(" "):
        if w and w[0] in "SPOT":
            cls = "ini ini--o" if w[0] == "O" else "ini"
            out.append(f'<span class="{cls}">{html.escape(w[0])}</span>{html.escape(w[1:])}')
        else:
            out.append(html.escape(w))
    return " ".join(out)


def mesclar_publicacoes(pubs):
    """Junta _data/publicacoes.yml (curado, tem prioridade) com _data/publicacoes_importadas.yml."""
    manuais = [dict(p) for p in (pubs.get("lista") or [])]
    importadas = load("publicacoes_importadas").get("lista") or []
    ocultar = {norm(x) for x in (pubs.get("ocultar") or [])}
    vistos = set()
    for p in manuais:
        if p.get("doi"):
            vistos.add("d:" + str(p["doi"]).lower())
        vistos.add("t:" + norm(p.get("titulo")))
    lista = list(manuais)
    for p in importadas:
        if (p.get("doi") and "d:" + str(p["doi"]).lower() in vistos) or "t:" + norm(p.get("titulo")) in vistos:
            continue
        if norm(p.get("doi")) in ocultar or norm(p.get("titulo")) in ocultar:
            continue
        lista.append(dict(p))
    lista = [p for p in lista if norm(p.get("doi")) not in ocultar or not p.get("doi")]
    lista.sort(key=lambda p: int(p["ano"]) if str(p.get("ano") or "").isdigit() else -1, reverse=True)
    return lista


# ------------------------------------------------------------------ coleta
def ler_md_traduzido(pasta: Path):
    """{slug: {'pt': (meta, corpo), 'en': (...), 'es': (...)}}"""
    itens = {}
    for f in sorted(pasta.glob("*.md")):
        partes = f.stem.rsplit(".", 1)
        slug, lang = (partes[0], partes[1]) if len(partes) == 2 and partes[1] in ("en", "es") else (f.stem, "pt")
        meta, corpo = read_front(f)
        meta["arquivo"] = f.name
        itens.setdefault(slug, {})[lang] = (meta, corpo)
    return itens


def collect():
    noticias = []
    for slug, versoes in ler_md_traduzido(ROOT / "content" / "noticias").items():
        if "pt" not in versoes:
            raise ValueError(f"noticias/{slug}: falta a versão em português ({slug}.md)")
        meta, corpo = versoes["pt"]
        if meta.get("rascunho"):
            continue
        n = dict(meta, slug=slug, html=md(corpo))
        if isinstance(n.get("data"), str):
            n["data"] = dt.date.fromisoformat(n["data"])
        for lg in ("en", "es"):
            if lg in versoes:
                m2, c2 = versoes[lg]
                for k in ("titulo", "resumo", "imagem_alt"):
                    if m2.get(k):
                        n[f"{k}_{lg}"] = m2[k]
                n[f"html_{lg}"] = md(c2)
        noticias.append(n)
    noticias.sort(key=lambda n: n.get("data") or dt.date.min, reverse=True)

    paginas = {}
    for slug, versoes in ler_md_traduzido(ROOT / "content" / "paginas").items():
        meta, corpo = versoes["pt"]
        pg = dict(meta, html=md(corpo))
        for lg in ("en", "es"):
            if lg in versoes:
                m2, c2 = versoes[lg]
                for k in ("titulo", "resumo"):
                    if m2.get(k):
                        pg[f"{k}_{lg}"] = m2[k]
                pg[f"html_{lg}"] = md(c2)
        paginas[slug] = pg

    pubs = load("publicacoes")
    lista = mesclar_publicacoes(pubs)
    for p in lista:
        p["autores_html"] = destacar(p.get("autores"), pubs.get("destacar"))
        p["titulo_html"] = md_inline(p.get("titulo", ""))

    membros = load("membros")
    for p in membros.get("pessoas", []) or []:
        if p.get("ate") and p.get("grupo") != "ex":
            p["grupo_original"] = p["grupo"]
            p["grupo"] = "ex"

    return {
        "lab": load("lab"), "pesquisa": load("pesquisa"), "membros": membros,
        "pubs": pubs, "pubs_lista": lista,
        "pubs_por_ano": [(a, [p for p in lista if p.get("ano") == a])
                         for a in sorted({p["ano"] for p in lista if str(p.get("ano") or "").isdigit()}, reverse=True)],
        "pubs_sem_ano": [p for p in lista if not str(p.get("ano") or "").isdigit()],
        "pubs_fontes": [n for k, n in (("orcid", "ORCID"), ("lattes", "Lattes"), ("scholar", "Google Scholar"))
                        if any(k in str(p.get("fonte", "")) for p in lista)],
        "ferramentas": load("ferramentas"), "outreach": load("outreach"), "materiais": load("materiais"),
        "noticias": noticias, "paginas": paginas, "i18n": load("i18n"), "comida": load("comida"),
    }


def validate(d):
    erros = []
    t_pt = d["i18n"]["textos"]["pt"]
    for lg, tx in d["i18n"]["textos"].items():
        faltam = set(t_pt) - set(tx)
        if faltam:
            erros.append(f"i18n: idioma '{lg}' sem os textos {sorted(faltam)}")
    slugs = set()
    grupos = {g["id"] for g in d["membros"].get("grupos", [])}
    for p in d["membros"].get("pessoas", []) or []:
        for k in ("slug", "nome", "grupo"):
            if not p.get(k):
                erros.append(f"membros: pessoa sem '{k}': {p.get('nome')}")
        if p.get("slug") in slugs:
            erros.append(f"membros: slug repetido {p['slug']}")
        slugs.add(p.get("slug"))
        if p.get("grupo") not in grupos:
            erros.append(f"membros: grupo desconhecido '{p.get('grupo')}' ({p.get('nome')})")
        if p.get("foto") and not (ROOT / p["foto"]).exists():
            erros.append(f"membros: foto não encontrada {p['foto']}")
    for pub in d["pubs_lista"]:
        if not pub.get("titulo"):
            erros.append("publicacoes: item sem título")
        if pub.get("tipo") and pub["tipo"] not in t_pt["tipos_pub"]:
            erros.append(f"publicacoes: tipo inválido {pub['tipo']}")
    tipos_mat = {x["id"] for x in d["materiais"].get("tipos", [])}
    for m in d["materiais"].get("lista", []) or []:
        if not m.get("titulo") or not m.get("link"):
            erros.append(f"materiais: item sem titulo/link: {m.get('titulo') or m.get('link')}")
        if m.get("tipo") not in tipos_mat:
            erros.append(f"materiais: tipo '{m.get('tipo')}' não existe ({', '.join(sorted(tipos_mat))}) em {m.get('titulo')}")
    for n in d["noticias"]:
        for k in ("titulo", "data", "resumo"):
            if not n.get(k):
                erros.append(f"noticias/{n['arquivo']}: faltando '{k}'")
        if n.get("categoria") and n["categoria"] not in t_pt["categorias"]:
            erros.append(f"noticias/{n['arquivo']}: categoria '{n['categoria']}' não existe "
                         f"({', '.join(t_pt['categorias'])})")
        img = n.get("imagem")
        if img and not img.startswith("http") and not (ROOT / img).exists():
            erros.append(f"noticias/{n['arquivo']}: imagem não encontrada {img}")
    return erros


# ------------------------------------------------------------------ geração
def build():
    d = collect()
    erros = validate(d)
    if erros:
        print("Problemas encontrados:\n  - " + "\n  - ".join(erros))
        sys.exit(1)
    if "--check" in sys.argv:
        print("Dados OK.")
        return

    env = Environment(loader=FileSystemLoader(ROOT / "templates"),
                      autoescape=select_autoescape(["html"]), trim_blocks=True, lstrip_blocks=True)
    env.filters["md"] = md
    env.filters["mdi"] = md_inline
    env.filters["iniciais_spot"] = iniciais_spot
    env.filters["dec"] = lambda txt, lang: Markup(re.sub(r"(\d),(\d)", r"\1.\2", str(txt))) if lang == "en" else txt

    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    shutil.copytree(ROOT / "assets", OUT / "assets")
    jogo = ROOT / "flylab" / "dist"
    if jogo.exists():
        shutil.copytree(jogo, OUT / "flylab")
    else:
        print("Aviso: flylab/dist não existe (rode 'npm run build' em flylab/); a aba FlyLab Game ficará sem o jogo.")
    if (ROOT / "CNAME").exists():
        shutil.copy(ROOT / "CNAME", OUT / "CNAME")
    (OUT / ".nojekyll").write_text("")

    idiomas = d["i18n"]["idiomas"]
    base_url = d["lab"].get("url", "").rstrip("/")
    paginas_geradas = []

    for idi in idiomas:
        lang = idi["codigo"]
        t = d["i18n"]["textos"][lang]

        def loc(obj, campo, _lang=lang):
            """Valor traduzido de obj[campo] (campo_en / campo_es), com o português como reserva."""
            if obj is None:
                return ""
            if _lang != "pt":
                v = obj.get(f"{campo}_{_lang}")
                if v not in (None, "", []):
                    return v
            return obj.get(campo, "")

        def fdata(dd, _t=t):
            if not dd:
                return ""
            if isinstance(dd, str):
                dd = dt.date.fromisoformat(dd)
            return _t["data_fmt"].format(d=dd.day, m=_t["meses"][dd.month - 1], a=dd.year)

        def render(tpl, out, **extra):
            profundidade = out.count("/") + (1 if idi["prefixo"] else 0)
            root = "../" * profundidade                       # até a raiz do site (assets)
            lroot = "../" * out.count("/")                     # até a raiz do idioma (páginas)
            ctx = dict(d, lang=lang, idioma=idi, idiomas=idiomas, t=t, loc=loc, fdata=fdata,
                       root=root, lroot=lroot, pagina=out, ano=dt.date.today().year,
                       base_url=base_url, **extra)
            html_ = env.get_template(tpl).render(**ctx)
            p = OUT / idi["prefixo"] / out
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(html_, encoding="utf-8")
            paginas_geradas.append(idi["prefixo"] + out)

        render("index.html", "index.html", ativo="inicio")
        render("pesquisa.html", "pesquisa.html", ativo="pesquisa", titulo=t["nav_pesquisa"])
        render("equipe.html", "equipe.html", ativo="equipe", titulo=t["nav_equipe"])
        for p in d["membros"].get("pessoas", []) or []:
            render("pessoa.html", f"equipe/{p['slug']}.html", ativo="equipe", titulo=p["nome"], p=p)
        render("publicacoes.html", "publicacoes.html", ativo="publicacoes", titulo=t["nav_publicacoes"])
        render("ferramentas.html", "ferramentas.html", ativo="ferramentas", titulo=t["nav_ferramentas"])
        render("comida.html", "comida.html", ativo="comida", titulo=t["nav_comida"])
        render("divulgacao.html", "divulgacao.html", ativo="divulgacao", titulo=t["nav_divulgacao"])
        render("materiais.html", "materiais.html", ativo="materiais", titulo=t["nav_materiais"])
        render("noticias.html", "noticias.html", ativo="noticias", titulo=t["nav_noticias"])
        for n in d["noticias"]:
            render("noticia.html", f"noticias/{n['slug']}.html", ativo="noticias", titulo=loc(n, "titulo"), n=n)
        for slug, pg in d["paginas"].items():
            render("pagina.html", f"{slug}.html", ativo=slug, titulo=loc(pg, "titulo"), pg=pg)
        render("404.html", "404.html", titulo=t["nao_encontrada"])

        # RSS por idioma
        def L(o, c):
            return loc(o, c)
        itens = "".join(
            f"<item><title>{html.escape(L(n, 'titulo'))}</title>"
            f"<link>{base_url}/{idi['prefixo']}noticias/{n['slug']}.html</link>"
            f"<guid>{base_url}/{idi['prefixo']}noticias/{n['slug']}.html</guid>"
            f"<pubDate>{format_datetime(dt.datetime.combine(n['data'], dt.time(12)).replace(tzinfo=dt.timezone.utc))}</pubDate>"
            f"<description>{html.escape(L(n, 'resumo'))}</description></item>"
            for n in d["noticias"][:20])
        (OUT / idi["prefixo"] / "feed.xml").write_text(
            f'<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>'
            f"<title>SPOT – {html.escape(t['nav_noticias'])}</title><link>{base_url}/{idi['prefixo']}</link>"
            f"<language>{idi['html']}</language>"
            f"<description>{html.escape(L(d['lab'], 'nome'))}</description>{itens}</channel></rss>",
            encoding="utf-8")

    urls = "".join(f"<url><loc>{base_url}/{p}</loc></url>" for p in paginas_geradas if not p.endswith("404.html"))
    (OUT / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>',
        encoding="utf-8")
    print(f"Site gerado em {OUT} ({len(paginas_geradas)} páginas, {len(idiomas)} idiomas).")


if __name__ == "__main__":
    build()
