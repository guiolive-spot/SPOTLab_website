# FlyLab · SPOT — simulador de genética de *Drosophila*

Jogo educativo do laboratório **SPOT – Sinalização Parácrina na Organização Tecidual** (IB/UNICAMP),
em português, inglês e espanhol, com nível **básico** (ensino médio, museu, início da graduação) e
**avançado** (graduação).

## O que o jogador faz

1. **Missões** — campanha de experimentos clássicos com objetivos verificados automaticamente e até 3 estrelas
   (conclusão · triagem ≥ 95% correta · bom protocolo):
   - Básico: monoibridismo (vg), experimento de Morgan (w), diibridismo (vg; e), letal Curly (2:1), mosca misteriosa.
   - Avançado: epistasia w/se (4:3:1), machos não recombinam (b vg), mapa de três pontos b–cn–vg,
     ligação no X (y–w–sn), misteriosa cis/trans.
   - Laboratório livre, sem objetivos.
2. **Bancada** — até 8 tubos em paralelo, relógio do jogo (1 h/s, 6 h/s, 1 dia/s, "próximo evento"),
   ciclo de vida desenhado no tubo (ovos → larvas → errantes → pupas → eclosão), 25 °C ou 18 °C,
   **retirada dos pais** antes da eclosão, **virgens** (avançado: só até 8 h após esvaziar o tubo), **mofo** após ~30 dias,
   reserva de moscas coletadas para a geração seguinte, estoques (Canton-S, w, y, sn, y w sn, vg, dp, b, cn, b vg,
   b cn vg, e, se, vg; e, CyO, TM3 Sb).
3. **Lupa** — o próprio aluno classifica cada mosca (pincel, seleção múltipla por arraste); no avançado o CO₂ acaba
   e as moscas acordam e fogem; reanestesiar demais mata algumas. A contagem que vai para o caderno é a do aluno,
   com o placar de acerto.
4. **Caderno** — agrupar classes, escolher a hipótese (pesos ou proporções prontas), χ² com p-valor exato, o aluno
   decide aceitar/rejeitar H0 e recebe retorno; frequência de recombinação (cM) marcando as classes recombinantes;
   quadro de Punnett para prever proporções (com recombinação, letais e ligação ao X); resposta da mosca misteriosa.
5. **Guia** — ciclo de vida, sexagem, atlas de mutantes, protocolos de bancada, χ², ligação e mapa genético.

## Genética implementada (`src/genetics/`)

- Loci com posição no mapa clássico (cM); dominância, ligação ao X (hemizigose), letais recessivos (Cy, Sb),
  epistasia (white > sepia/cinnabar; vestigial > Curly/dumpy; ebony > yellow/black).
- **Crossing-over só em fêmeas**, chance d/100 por intervalo (sem interferência); balanceadores suprimem recombinação.
- Distribuições esperadas exatas (enumeração de gametas) e amostragem individual da prole.
- Simplificação documentada: o duplo cn; se aparece como sepia (combinação não usada nas missões).
- Testes: `npm test` (3:1, 9:3:3:1, Morgan, letal 2:1, epistasia, mapas b–cn–vg e y–w, machos sem recombinação, balanceador, χ²).

## Rodar e publicar

```bash
npm install --legacy-peer-deps
npm run dev        # http://localhost:3000
npm test
npm run build      # gera dist/ (caminhos relativos: funciona em qualquer subpasta)
```

**GitHub Pages:** envie este repositório, em *Settings → Pages* escolha *GitHub Actions*; o workflow
`.github/workflows/deploy.yml` testa, compila e publica a cada push. **Outro servidor:** copie o conteúdo de `dist/`.

O progresso fica salvo no navegador do jogador (localStorage). "Recomeçar do zero" no rodapé apaga.

## Onde mexer

| Para… | Arquivo |
|---|---|
| novo estoque | `src/genetics/strains.ts` |
| novo gene / mapa | `src/genetics/model.ts` (+ desenho em `src/components/Fly.tsx`, nomes em `src/i18n/labels.ts`) |
| nova missão | `src/game/missions.ts` (objetivos são funções sobre o estado do jogo) |
| tempos do ciclo, virgens, mofo | `src/game/lab.ts` |
| cores e tipografia | `src/styles.css` (preto #111, vermelho SPOT #D50000, Archivo) |
