# Importar do Lattes e do Google Scholar

O ORCID é lido automaticamente toda semana. Lattes e Scholar não têm API aberta, então:

- **Lattes**: em lattes.cnpq.br, abra seu currículo → ícone "Exportar" (XML) → salve o `.zip` aqui
  com o nome `curriculo.zip`.
- **Google Scholar**: no seu perfil, marque a caixa de seleção de todos os artigos → "Exportar" →
  "BibTeX" → salve aqui como `citations.bib`.

Depois, em GitHub → Actions → "Atualizar publicações" → "Run workflow". Ou peça ao agente do SPOT.
