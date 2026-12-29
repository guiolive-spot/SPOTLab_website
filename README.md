# Site do SPOT – Sinalização Parácrina na Organização Tecidual (IB/UNICAMP)

Site em **três idiomas** — português (raiz), inglês (`/en/`) e espanhol (`/es/`) — com seletor de
bandeiras no canto superior direito.

Site estático publicado no **GitHub Pages**. Todo o conteúdo fica em arquivos de texto simples;
ao salvar uma alteração na branch `main`, o GitHub gera e publica o site sozinho (≈1 minuto).

## Onde fica cada coisa

| O que | Arquivo |
|---|---|
| Nome, apresentação, endereço, e-mail, redes | `_data/lab.yml` |
| Linhas de pesquisa, técnicas, financiamento | `_data/pesquisa.yml` |
| Equipe (atual e ex-membros) e currículos | `_data/membros.yml` |
| Publicações (curadas à mão, têm prioridade) | `_data/publicacoes.yml` |
| Publicações importadas (ORCID/Lattes/Scholar) — gerado, não editar | `_data/publicacoes_importadas.yml` |
| Ferramentas / software | `_data/ferramentas.yml` |
| Comida de mosca (receita, textos e referências da calculadora) | `_data/comida.yml` |
| Divulgação, eventos, outreach | `_data/outreach.yml` |
| Materiais sobre Drosophila (vídeos, canais, modelos, sites) | `_data/materiais.yml` |
| Notícias | `content/noticias/AAAA-MM-DD-titulo-curto.md` |
| Páginas de texto (ex.: Junte-se) | `content/paginas/*.md` |
| Fotos e imagens | `assets/media/equipe/`, `assets/media/noticias/` |
| Cores e estilo (claro e escuro) | `assets/css/style.css` |

### Traduções
- **Dados (`_data/*.yml`)**: cada campo de texto pode ter versões `_en` e `_es`
  (ex.: `resumo`, `resumo_en`, `resumo_es`). Sem tradução, o site mostra o português.
- **Notícias e páginas**: crie `2027-03-15-defesa-maria.en.md` e `.es.md` ao lado do original, só com
  `titulo`, `resumo` e o texto (data, categoria e imagem vêm do original). Sem tradução, a página em
  inglês/espanhol mostra o texto em português com um aviso.
- **Textos fixos da interface** (menus, botões, datas): `_data/i18n.yml`.
- Títulos de artigos não são traduzidos (ficam como publicados).

### Nova notícia
Crie `content/noticias/2027-03-15-defesa-maria.md`:

```markdown
---
titulo: Maria defendeu o mestrado!
data: 2027-03-15
categoria: defesa        # laboratorio | artigo | ferramenta | evento | divulgacao | equipe | premio | defesa | financiamento
resumo: Uma frase que aparece no cartão da notícia.
imagem: assets/media/noticias/2027-03-15-defesa-maria.jpg
instagram: ""            # link do post, depois de publicado
linkedin: ""
---
Texto em Markdown...
```

### Pessoa que saiu do laboratório
Em `_data/membros.yml`, acrescente `ate: 2027` na pessoa — ela passa automaticamente para "Ex-membros".

## Publicações: ORCID, Lattes e Google Scholar

- **ORCID** (0000-0002-5881-0896): lido automaticamente **toda segunda-feira** pelo workflow
  "Atualizar publicações". Se houver item novo, o GitHub abre um *Pull Request* para você revisar;
  ao aceitar, o site é atualizado. Os metadados completos (autores, volume, páginas) vêm do Crossref pelo DOI.
  → Mantenha o ORCID em dia (ele pode puxar automaticamente do Crossref e do Scopus).
- **Lattes** e **Google Scholar** não têm API aberta: exporte o XML do Lattes e/ou o BibTeX do Scholar,
  coloque em `importar/` e rode o workflow manualmente (instruções em `importar/LEIA-ME.md`).
- Itens repetidos entre as fontes são unidos (mesmo DOI ou mesmo título).
- Para **corrigir** um item importado, copie-o para `_data/publicacoes.yml` e edite; para **esconder**,
  ponha o DOI ou o título em `ocultar:` no mesmo arquivo. Para **destacar** na página inicial, copie-o
  para `_data/publicacoes.yml` com `destaque: true`.
- Os links para ORCID, Scholar e Lattes ficam em `_data/lab.yml > perfis` e aparecem na página de
  publicações, no rodapé e no perfil do coordenador.

Rodar localmente: `python scripts/atualizar_publicacoes.py [--lattes arquivo.zip] [--bibtex arquivo.bib]`.

## Testar no computador (opcional)

```bash
pip install -r requirements.txt
python build.py            # gera _site/
python build.py --check    # só valida os dados
python -m http.server -d _site 8000   # abrir http://localhost:8000
```

## Publicar pela primeira vez

1. Crie um repositório no GitHub (ex.: `guiolive-spot/SPOTLab_website`) e envie esta pasta.
2. **Settings → Pages → Source: GitHub Actions**.
   Em **Settings → Actions → General**, marque *"Allow GitHub Actions to create and approve pull requests"*
   (necessário para o workflow de publicações).
3. O site fica em `https://guiolive-spot.github.io/SPOTLab_website/`.
4. Domínio próprio (opcional): crie um arquivo `CNAME` contendo `www.spot.ib.unicamp.br` e peça à
   informática do IB um registro DNS `CNAME www.spot.ib.unicamp.br → guiolive-spot.github.io`.
   Depois marque **Enforce HTTPS** em Settings → Pages.
