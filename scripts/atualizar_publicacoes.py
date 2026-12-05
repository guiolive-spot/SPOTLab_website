#!/usr/bin/env python3
"""Atualiza _data/publicacoes_importadas.yml a partir do ORCID, do Lattes e do Google Scholar.

Fontes:
  ORCID   – automático, pela API pública (https://pub.orcid.org). Metadados completos via Crossref.
  Lattes  – arquivo XML exportado do Currículo Lattes ("Exportar" → XML; pode ser o .zip).
  Scholar – arquivo BibTeX exportado do Google Scholar (Meu perfil → selecionar tudo → Exportar → BibTeX).

Uso:
  python scripts/atualizar_publicacoes.py                       # só ORCID
  python scripts/atualizar_publicacoes.py --lattes curriculo.zip --bibtex citations.bib
  python scripts/atualizar_publicacoes.py --sem-orcid --bibtex citations.bib

Regras de fusão:
  * Itens iguais (mesmo DOI, ou mesmo título normalizado) viram um só; a prioridade de dados é
    ORCID/Crossref > Lattes > Scholar.
  * O arquivo _data/publicacoes.yml (curado à mão) SEMPRE vence: um item com o mesmo DOI/título lá
    substitui o importado. Para esconder um item importado, coloque o DOI ou o título em
    'ocultar:' de _data/publicacoes.yml.
  * Este script só escreve _data/publicacoes_importadas.yml (pode ser regerado sem medo).
"""
import argparse
import io
import json
import re
import sys
import unicodedata
import urllib.request
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
SAIDA = ROOT / "_data" / "publicacoes_importadas.yml"
ORCID_ID = "0000-0002-5881-0896"
UA = "SPOT-lab-site/1.0 (mailto:spot@unicamp.br)"

TIPO_ORCID = {
    "journal-article": "artigo", "review": "revisao", "book-chapter": "capitulo",
    "preprint": "preprint", "software": "software", "data-set": "software",
    "conference-paper": "artigo", "other": "artigo",
}
TIPO_CROSSREF = {
    "journal-article": "artigo", "book-chapter": "capitulo", "posted-content": "preprint",
    "proceedings-article": "artigo", "dataset": "software", "software": "software",
}


# ---------------------------------------------------------------- utilidades
def norm(t: str) -> str:
    t = unicodedata.normalize("NFKD", t or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def chave(item) -> str:
    doi = (item.get("doi") or "").lower().strip()
    return f"doi:{doi}" if doi else f"t:{norm(item.get('titulo', ''))}"


def limpa_doi(d: str) -> str:
    d = (d or "").strip()
    d = re.sub(r"^(https?://)?(dx\.)?doi\.org/", "", d, flags=re.I)
    d = re.sub(r"^doi:\s*", "", d, flags=re.I)
    return d


def iniciais(given: str) -> str:
    partes = re.split(r"[\s\-]+", (given or "").replace(".", " ").strip())
    return "".join(p[0].upper() + "." for p in partes if p)


def autores_fmt(lista) -> str:
    """lista de (sobrenome, iniciais) -> 'Barbosa, G.O., Silva, A. & Kornberg, T.B.'"""
    nomes = [f"{f}, {i}" if i else f for f, i in lista if f]
    if len(nomes) <= 1:
        return "".join(nomes)
    return ", ".join(nomes[:-1]) + " & " + nomes[-1]


def get_json(url, accept="application/json"):
    req = urllib.request.Request(url, headers={"Accept": accept, "User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


# ---------------------------------------------------------------- Crossref
def de_crossref(msg) -> dict:
    autores = [(a.get("family", ""), iniciais(a.get("given", ""))) for a in msg.get("author", [])]
    ano = ""
    for campo in ("published-print", "published-online", "issued"):
        dp = (msg.get(campo) or {}).get("date-parts") or [[None]]
        if dp and dp[0] and dp[0][0]:
            ano = dp[0][0]
            break
    vol = msg.get("volume", "")
    pag = msg.get("page") or msg.get("article-number") or ""
    volume = ", ".join(x for x in [str(vol), str(pag)] if x)
    return {
        "ano": ano,
        "tipo": TIPO_CROSSREF.get(msg.get("type", ""), "artigo"),
        "autores": autores_fmt(autores),
        "titulo": re.sub(r"<[^>]+>", "", (msg.get("title") or [""])[0]).strip(),
        "revista": (msg.get("container-title") or [msg.get("publisher", "")])[0],
        "volume": volume,
        "doi": msg.get("DOI", "").lower(),
    }


def crossref(doi):
    try:
        return de_crossref(get_json(f"https://api.crossref.org/works/{urllib.request.quote(doi)}")["message"])
    except Exception as e:  # noqa: BLE001
        print(f"  ! Crossref falhou para {doi}: {e}", file=sys.stderr)
        return None


# ---------------------------------------------------------------- ORCID
def de_orcid(data, usar_crossref=True):
    itens = []
    for grupo in data.get("group", []):
        resumo = (grupo.get("work-summary") or [{}])[0]
        doi = ""
        for eid in ((resumo.get("external-ids") or {}).get("external-id") or []):
            if eid.get("external-id-type") == "doi":
                doi = limpa_doi(eid.get("external-id-value", ""))
                break
        base = {
            "ano": int(((resumo.get("publication-date") or {}).get("year") or {}).get("value") or 0) or "",
            "tipo": TIPO_ORCID.get(resumo.get("type", ""), "artigo"),
            "autores": "",
            "titulo": (((resumo.get("title") or {}).get("title") or {}).get("value") or "").strip(),
            "revista": ((resumo.get("journal-title") or {}).get("value") or ""),
            "doi": doi.lower(),
            "fonte": "orcid",
        }
        if doi and usar_crossref:
            cr = crossref(doi)
            if cr:
                base.update({k: v for k, v in cr.items() if v})
                if base["tipo"] == "software" or TIPO_ORCID.get(resumo.get("type", "")) in ("revisao", "preprint", "software"):
                    base["tipo"] = TIPO_ORCID.get(resumo.get("type", ""), base["tipo"])
        if base["titulo"]:
            itens.append(base)
    return itens


def orcid(orcid_id=ORCID_ID, usar_crossref=True):
    print(f"ORCID {orcid_id}…")
    return de_orcid(get_json(f"https://pub.orcid.org/v3.0/{orcid_id}/works"), usar_crossref)


# ---------------------------------------------------------------- Lattes (XML)
def lattes(caminho: Path):
    print(f"Lattes {caminho}…")
    raw = caminho.read_bytes()
    if zipfile.is_zipfile(io.BytesIO(raw)):
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            nome = next(n for n in z.namelist() if n.lower().endswith(".xml"))
            raw = z.read(nome)
    # O Lattes exporta em ISO-8859-1 (declarado no cabeçalho). Se o arquivo na verdade for UTF-8
    # (ex.: salvo de novo por outro programa), lê como UTF-8 e ignora o cabeçalho.
    try:
        txt = raw.decode("utf-8")
        root = ET.fromstring(re.sub(r"^<\?xml[^>]*\?>", "", txt.lstrip("\ufeff")).strip())
    except UnicodeDecodeError:
        root = ET.fromstring(raw)
    itens = []

    def autores_de(no):
        lst = []
        for a in sorted(no.findall("AUTORES"), key=lambda a: int(a.get("ORDEM-DE-AUTORIA") or 0)):
            cit = (a.get("NOME-PARA-CITACAO") or a.get("NOME-COMPLETO-DO-AUTOR") or "").split(";")[0].strip()
            if "," in cit:
                fam, ini = [x.strip() for x in cit.split(",", 1)]
                lst.append((fam.title(), iniciais(ini)))
            elif cit:
                partes = cit.split()
                lst.append((partes[-1].title(), iniciais(" ".join(partes[:-1]))))
        return autores_fmt(lst)

    for art in root.iter("ARTIGO-PUBLICADO"):
        b = art.find("DADOS-BASICOS-DO-ARTIGO")
        d = art.find("DETALHAMENTO-DO-ARTIGO")
        if b is None:
            continue
        pi, pf = (d.get("PAGINA-INICIAL", "") if d is not None else ""), (d.get("PAGINA-FINAL", "") if d is not None else "")
        pag = f"{pi}-{pf}" if pi and pf and pi != pf else pi
        vol = d.get("VOLUME", "") if d is not None else ""
        itens.append({
            "ano": int(b.get("ANO-DO-ARTIGO") or 0) or "",
            "tipo": "artigo",
            "autores": autores_de(art),
            "titulo": (b.get("TITULO-DO-ARTIGO") or "").strip(),
            "revista": (d.get("TITULO-DO-PERIODICO-OU-REVISTA", "") if d is not None else "").title(),
            "volume": ", ".join(x for x in [vol, pag] if x),
            "doi": limpa_doi(b.get("DOI", "")).lower(),
            "fonte": "lattes",
        })
    for cap in root.iter("CAPITULO-DE-LIVRO-PUBLICADO"):
        b = cap.find("DADOS-BASICOS-DO-CAPITULO")
        d = cap.find("DETALHAMENTO-DO-CAPITULO")
        if b is None:
            continue
        itens.append({
            "ano": int(b.get("ANO") or 0) or "",
            "tipo": "capitulo",
            "autores": autores_de(cap),
            "titulo": (b.get("TITULO-DO-CAPITULO-DO-LIVRO") or "").strip(),
            "revista": (d.get("TITULO-DO-LIVRO", "") if d is not None else ""),
            "doi": limpa_doi(b.get("DOI", "")).lower(),
            "fonte": "lattes",
        })
    return [i for i in itens if i["titulo"]]


# ---------------------------------------------------------------- Scholar (BibTeX)
def _bib_entradas(txt):
    i = 0
    while True:
        m = re.compile(r"@(\w+)\s*\{\s*([^,]*),", re.S).search(txt, i)
        if not m:
            return
        prof, j = 1, m.end()
        while j < len(txt) and prof:
            prof += {"{": 1, "}": -1}.get(txt[j], 0)
            j += 1
        yield m.group(1).lower(), txt[m.end(): j - 1]
        i = j


def _bib_campos(corpo):
    campos, i = {}, 0
    padrao = re.compile(r"\s*(\w+)\s*=\s*", re.S)
    while True:
        m = padrao.match(corpo, i)
        if not m:
            break
        k, j = m.group(1).lower(), m.end()
        if j < len(corpo) and corpo[j] == "{":
            prof, s = 1, j + 1
            j += 1
            while j < len(corpo) and prof:
                prof += {"{": 1, "}": -1}.get(corpo[j], 0)
                j += 1
            v = corpo[s: j - 1]
        elif j < len(corpo) and corpo[j] == '"':
            s = j + 1
            j = corpo.index('"', s) + 1
            v = corpo[s: j - 1]
        else:
            s = j
            while j < len(corpo) and corpo[j] not in ",\n":
                j += 1
            v = corpo[s:j]
        campos[k] = re.sub(r"\s+", " ", v.replace("{", "").replace("}", "")).strip()
        nxt = corpo.find(",", j)
        i = nxt + 1 if nxt != -1 else len(corpo)
    return campos


def scholar(caminho: Path):
    print(f"Scholar (BibTeX) {caminho}…")
    itens = []
    for tipo, corpo in _bib_entradas(caminho.read_text(encoding="utf-8", errors="replace")):
        c = _bib_campos(corpo)
        autores = []
        for a in re.split(r"\s+and\s+", c.get("author", "")):
            a = a.strip()
            if not a:
                continue
            if "," in a:
                fam, giv = [x.strip() for x in a.split(",", 1)]
            else:
                p = a.split()
                fam, giv = p[-1], " ".join(p[:-1])
            autores.append((fam, iniciais(giv)))
        vol = c.get("volume", "")
        num = c.get("number", "")
        pag = c.get("pages", "").replace("--", "-")
        volume = vol + (f"({num})" if num and vol else "")
        itens.append({
            "ano": int(c["year"]) if c.get("year", "").isdigit() else "",
            "tipo": {"incollection": "capitulo", "inbook": "capitulo", "misc": "preprint"}.get(tipo, "artigo"),
            "autores": autores_fmt(autores),
            "titulo": c.get("title", ""),
            "revista": c.get("journal") or c.get("booktitle") or c.get("publisher", ""),
            "volume": ", ".join(x for x in [volume, pag] if x),
            "doi": limpa_doi(c.get("doi", "")).lower(),
            "fonte": "scholar",
        })
    return [i for i in itens if i["titulo"]]


# ---------------------------------------------------------------- fusão
def fundir(*listas):
    """Listas em ordem de prioridade (a primeira vence campo a campo)."""
    final, por_titulo = {}, {}
    for lista in listas:
        for it in lista:
            k = chave(it)
            kt = f"t:{norm(it.get('titulo', ''))}"
            alvo = final.get(k) or final.get(por_titulo.get(kt, ""))
            if alvo is None:
                final[k] = dict(it)
                por_titulo[kt] = k
            else:
                for campo, v in it.items():
                    if v and not alvo.get(campo):
                        alvo[campo] = v
                fontes = set(str(alvo.get("fonte", "")).split("+")) | set(str(it.get("fonte", "")).split("+"))
                alvo["fonte"] = "+".join(sorted(f for f in fontes if f))
    return sorted(final.values(), key=lambda x: (-(x["ano"] or 0), norm(x["titulo"])))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--orcid", default=ORCID_ID)
    ap.add_argument("--sem-orcid", action="store_true")
    ap.add_argument("--sem-crossref", action="store_true")
    ap.add_argument("--orcid-json", type=Path, help="usar um JSON do ORCID salvo (testes/offline)")
    ap.add_argument("--lattes", type=Path)
    ap.add_argument("--bibtex", type=Path)
    ap.add_argument("--manter-anteriores", action="store_true", default=True,
                    help="mantém itens já importados de fontes que não foram lidas agora (padrão)")
    a = ap.parse_args(argv)

    anteriores = []
    if SAIDA.exists():
        anteriores = (yaml.safe_load(SAIDA.read_text(encoding="utf-8")) or {}).get("lista", []) or []

    listas, lidas = [], set()
    if a.orcid_json:
        listas.append(de_orcid(json.loads(a.orcid_json.read_text()), not a.sem_crossref)); lidas.add("orcid")
    elif not a.sem_orcid:
        try:
            listas.append(orcid(a.orcid, not a.sem_crossref)); lidas.add("orcid")
        except Exception as e:  # noqa: BLE001
            print(f"  ! ORCID indisponível: {e}", file=sys.stderr)
    if a.lattes:
        listas.append(lattes(a.lattes)); lidas.add("lattes")
    if a.bibtex:
        listas.append(scholar(a.bibtex)); lidas.add("scholar")
    if not lidas:
        print("Nenhuma fonte lida; nada mudou.")
        return 1
    # itens anteriores de fontes não lidas agora continuam (ex.: Lattes importado mês passado)
    if a.manter_anteriores:
        resto = [i for i in anteriores if set(str(i.get("fonte", "")).split("+")) - lidas]
        listas.append(resto)

    lista = fundir(*listas)
    antes = {chave(i) for i in anteriores}
    novos = [i for i in lista if chave(i) not in antes]
    SAIDA.write_text(
        "# GERADO AUTOMATICAMENTE por scripts/atualizar_publicacoes.py — não edite à mão.\n"
        "# Para corrigir um item, copie-o para _data/publicacoes.yml (que tem prioridade);\n"
        "# para escondê-lo, ponha o DOI ou o título em 'ocultar:' de _data/publicacoes.yml.\n"
        + yaml.safe_dump({"lista": lista}, allow_unicode=True, sort_keys=False, width=120),
        encoding="utf-8")
    print(f"{len(lista)} publicações em {SAIDA.relative_to(ROOT)} ({len(novos)} novas).")
    for n in novos:
        print(f"  + {n['ano']} {n['titulo'][:90]}")
    novas_txt = ROOT / ".novas_publicacoes.md"
    novas_txt.write_text("".join(f"- {n['ano']} — {n['titulo']} ({n.get('revista','')}) {('https://doi.org/'+n['doi']) if n.get('doi') else ''}\n" for n in novos), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
