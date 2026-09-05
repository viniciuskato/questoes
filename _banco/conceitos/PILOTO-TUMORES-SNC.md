# Piloto de integração conceitual — Tumores do Sistema Nervoso Central

**Escopo:** só o tema "Tumores do Sistema Nervoso Central" (70 questões,
`tumores-snc-01`..`70`) e o compêndio HTML irmão
`PublicacaoTumoresSNC/Biblioteca/Medicina/Neurologia/Clínica/tumores-do-sistema-nervoso-central.html`.
Nenhum outro tema, nenhuma refatoração geral da SPA, nenhuma migração de
Compêndios. Este é o piloto arquitetural — decisão de estender para outros
temas é do usuário, não automática.

## Objetivo

`leitura → conceito → questão → erro/insegurança → trecho específico → novo treino`

O material continua sendo a fonte canônica de explicação; o banco de
questões continua sendo a fonte canônica de avaliação. A integração
conceitual é uma **camada fina por cima dos dois**, não uma fusão.

## Arquitetura: três fontes de verdade, sem sobreposição

| Arquivo | Dono de | Nunca contém |
|---|---|---|
| `conceitos.json` | Identidade semântica do conceito (título, descrição, hierarquia, aliases, pré-requisitos, relacionados, estado conceitual) | qId, âncora, URL, listas derivadas |
| Manifesto do material (`.meta.json`, canônico ao lado do HTML) | `materialId ↔ conceptId ↔ anchor` via `conceptRefs[]` | qId, listas de questões |
| `vinculos-questoes-conceitos.json` | `qId ↔ conceptId` (+ `papel`) via `conceptRefs[]` por questão | âncora, URL, materialId |
| `materiais-index.json` | **Derivado** — gerado de manifesto(s) para a SPA ler same-origin | Nada escrito à mão — gerado por `gerar-materiais-index.js` |

Cada relação vive em exatamente um lugar. Um relatório (`relatorio-conceitos.js`
→ `RELATORIO-CONCEITOS.md`) cruza tudo para leitura humana, mas nunca é
fonte de verdade — descartável, reproduzível a qualquer momento.

## Seleção ≠ enriquecimento

Dois mecanismos independentes, fáceis de confundir:

- **Seleção** (`#/sessao?conceptId=<conceptId>&tamanho=all`): monta uma
  sessão só com as questões cujo vínculo **central** aponta para aquele
  conceito. Extensão do contrato já existente de `#/sessao`
  (`app/dynamic-session.mjs`) — mesmo motor de quiz, nenhuma rota nova,
  nenhuma cápsula. `secundario`/`distrator`/`prerequisito` nunca entram na
  seleção padrão. Exige a integração conceitual disponível — se os arquivos
  estiverem ausentes/inválidos, a rota lança erro claro e nunca cai para
  filtro por taxonomia como fallback silencioso, nunca produz sessão vazia.
- **Enriquecimento**: anexa `centralConceptRef`/`conceptRefs` a uma questão
  **já selecionada por qualquer outro caminho** (sessão por tema, spec
  curada, cápsula) — puramente aditivo, nunca decide quais questões entram
  na sessão. Roda dentro de `toQuizData()` (`app/data.mjs`), que continua
  pura e síncrona: recebe a integração já carregada como parâmetro,
  delega a `enrichQuestionWithConcepts()` (`app/concept-integration.mjs`).
  As três views (`quiz.mjs`, `sessao.mjs`, `lista.mjs`) chamam a mesma
  função do mesmo jeito — nenhuma reconstrói a relação por conta própria.

## Contratos por questão

```js
item.centralConceptRef = { conceptId, titulo, materialId, reviewUrl } // reviewUrl pode ser null
item.conceptRefs = [{ conceptId, papel }, ...] // todos os vínculos, incl. o central
```

`reviewUrl` só existe quando o material tem `urlPublicada` configurada
(diretamente ou via override local de desenvolvimento) **e** o conceito
tem âncora resolvida no índice derivado. Ausente ≠ malformado — é o estado
esperado enquanto o material não tem URL pública confirmada.

## Ações na correção da questão (`_shared/app.js`)

Quando `item.centralConceptRef` existe:
- **"Treinar este conceito →"** — sempre visível. Link local
  `#/sessao?conceptId=...&tamanho=all`, nunca depende de `reviewUrl`.
- **"Revisar este conceito →"** — só visível quando `reviewUrl` está
  resolvido. Abre o material na âncora do conceito central daquela questão.

## Carregador seguro (`loadConceptIntegrationSafe`)

Busca `conceitos.json` + `vinculos-questoes-conceitos.json` +
`materiais-index.json` (+ override local opcional). Qualquer arquivo
ausente, inacessível ou malformado (`validShape`) derruba `available` para
`false` e registra diagnóstico em `console.warn` — **nunca lança** para uma
sessão comum. `enrichQuestionWithConcepts` com `available:false` devolve o
item sem alteração. Só a seleção explícita por `conceptId` trata
indisponibilidade como erro (ver acima).

## Política de URL

`materiais-index.json` (versionado) só pode conter `urlPublicada` https
válida ou nenhuma (não configurada — não é erro). Nunca `file://`,
`localhost`, `127.0.0.1`, porta de dev ou caminho absoluto pessoal —
`gerar-materiais-index.js` valida isso na geração e `validar-conceitos.js`
valida de novo no artefato final.

**Caminho local do repositório do material** entra no gerador só por
`--manifest="<caminho>"` ou por `materiais-fontes.local.json`
(não versionado, listado em `.gitignore`) — nunca gravado no índice.

**Testar "Revisar este conceito" localmente:** crie/edite
`_banco/conceitos/materiais-index.local.json` (não versionado):

```json
{ "overrides": { "mat-med-neuroonc-tumores-snc": "http://localhost:8899/Biblioteca/Medicina/Neurologia/Cl%C3%ADnica/tumores-do-sistema-nervoso-central.html" } }
```

Precedência em desenvolvimento: override local → `urlPublicada` do índice
versionado → `reviewUrl` ausente. O override só substitui URL — nunca
conceitos, vínculos, âncoras ou `materialId`. Ausência do arquivo é normal
(sem diagnóstico); ele nunca é necessário para a aplicação publicada
funcionar.

## Geração do índice derivado

```
node gerar-materiais-index.js --manifest="<caminho absoluto do .meta.json>"
```

ou, com `materiais-fontes.local.json` configurado, sem argumentos.
Pipeline: localizar manifesto → validar forma → checar `conceptId`s contra
`conceitos.json` → checar âncoras contra o HTML real → resolver só URL
publicável → escrever `.tmp` → validar `.tmp` → rename atômico. Falha em
qualquer etapa preserva o `materiais-index.json` anterior no disco.

## Schemas

`schemas/conceitos.schema.json`, `schemas/vinculos.schema.json`,
`schemas/material-manifest.schema.json`, `schemas/materiais-index.schema.json`
— documentam a forma esperada de cada um dos 4 contratos. Validação em
código é hand-rolled em `validar-conceitos.js`/`gerar-materiais-index.js`
(mesmo estilo de `_banco/validar-banco.js`, sem dependência de biblioteca
JSON Schema).

## Validação

```
node _banco/conceitos/validar-conceitos.js --verbose
node _banco/conceitos/relatorio-conceitos.js
node _banco/validar-banco.js
node --test tests/
```

`validar-conceitos.js` checa: qId inexistente, conceptId inexistente,
âncora ausente no HTML real (quando `materiais-fontes.local.json` está
configurado nesta máquina), conceito sem leitura em nenhum material,
conceito sem questão central, vínculo duplicado, papel inválido,
`materialId`/URL malformados, override local não rastreado pelo git, e a
regra do piloto — **exatamente 1 vínculo central por cada uma das 70
questões**.

## Testes automatizados

`tests/concept-integration.test.mjs` (28 testes) cobre: seleção só-central
por `conceptId`; exclusão de secundário/distrator/prerequisito da seleção
padrão; `conceptId` inexistente e conceito sem questão central; degradação
graciosa do carregador (cada arquivo malformado isoladamente, via
`validShape`/`emptyIntegration`); enriquecimento idêntico em sessão por
tema, sessão por conceito, spec curada e cápsula; override local de URL
(aplica, não quebra na ausência, só altera URL); ausência de `reviewUrl`
quando não há URL pública; preservação de `qId`/`itemVersion`/estado
editorial; 70/70 vínculos centrais; e uma amostra de regressão confirmando
que sessões comuns nunca dependem da integração conceitual. Toda a suíte
pré-existente (144 testes) continua passando — 172 no total.

## Achados editoriais (não corrigidos neste piloto)

Dois conceitos (`med.neuroonc.histologia-snc`, `med.neuroonc.meninges-lce`)
não têm seção de corpo dedicada no material — previstos no "Mapa da
palestra" (slides 14-16 e 25-28) mas nunca desenvolvidos em prosa; a única
cobertura real é a seção de autoavaliação (imagem + gabarito). As âncoras
desses dois conceitos apontam para `s-autoavaliacao`, documentado no
manifesto (`observacoes` de cada `conceptRef`) e em `conceitos.json`
(`observacoesEditoriais`). Corrigir isso é trabalho de conteúdo médico,
fora do escopo deste piloto arquitetural.

## Limitações deliberadas

- Só Tumores do SNC tem conceitos — os outros 9 temas do banco não têm
  `vinculos-questoes-conceitos.json` (o arquivo é único e cobre só este
  tema por enquanto); estender para outro tema exige decisão explícita do
  usuário e reaproveita a mesma arquitetura sem mudança de contrato.
  Ampliar o mesmo `vinculos-questoes-conceitos.json` para múltiplos temas
  é um passo de dado, não de arquitetura.
  - `distractorConceptRefs` é fundação (schema + 2 questões de exemplo:
  `tumores-snc-54`, `tumores-snc-66`; `tumores-snc-70` com os 4
  distratores anotados), não cobertura completa das 70 questões.
- Um conceito hoje só pode ter um material "leitura_principal" real neste
  piloto (só existe 1 material); o schema já suporta `conceptRefs`
  múltiplos por conceito em manifestos futuros (mecanismo, caso clínico
  etc. sobre o mesmo conceito).
- URLs confirmadas pelo usuário em 2026-09-01 (ambas HTTP 200):
  `QUESTOES_BASE_URL` = `https://viniciuskato.github.io/questoes/` (usada
  pelo material para formar "Treinar este conceito", igual a
  `PUBLIC_APP_URL` em `app/config.mjs`) e `urlPublicada` do material =
  `https://viniciuskato.github.io/estudo-conceitos/Biblioteca/Medicina/Neurologia/Cl%C3%ADnica/tumores-do-sistema-nervoso-central.html`
  (usada por Questões para formar `reviewUrl`). São duas configurações
  independentes — nunca uma única pendência. Com `urlPublicada` registrada
  no manifesto e `materiais-index.json` regenerado, `reviewUrl` já resolve
  para as 20 âncoras; a rota pública de treino em si só refletirá a versão
  publicada deste material depois de commit + publicação (ver seção
  "Estado do worktree" desta sessão de fechamento).

## Expansão futura (fora deste piloto)

- Repetir o mesmo padrão (conceitos.json ampliado + vinculos + manifesto
  por material) para outro tema, um de cada vez.
- Preencher `distractorConceptRefs` para as 70 questões inteiras.
- Múltiplos materiais por conceito (ex.: compêndio + mecanismo aprofundado
  no mesmo `conceptId`) — o schema do manifesto já comporta isso.
- Promover `estadoConceitual` de `rascunho` para `revisado` conceito a
  conceito, após revisão humana (nunca em lote automático).
