# questoes — Central de estudo por questões

Banco de questões de medicina (393 questões em 10 temas) com um site de página única para resolver listas curadas e sessões montadas por filtro. Publicado pelo GitHub Pages.

**Site:** https://viniciuskato.github.io/questoes/

## Como usar

- **Online:** abra o site acima.
- **No PC:** dê dois cliques em `Iniciar Site.bat` (sobe `tools/serve.js` na porta 5500) ou rode `node tools/serve.js`.

## Estrutura

| Caminho | Papel |
|---|---|
| `index.html` + `app/` | O site (SPA com rotas por hash: `#/quiz/<lista>` e `#/sessao?tema=...`) |
| `_banco/banco-questoes.json` | Fonte de verdade das questões e da classificação |
| `_banco/fontes.json`, `_banco/correcoes.json` | Referências e correções editoriais |
| `_banco/specs/` | Listas curadas |
| `_banco/*.md` | Política editorial, relatórios de auditoria e dívidas (`DEBT.md`) |
| `_dados/registros/` | Registros de resultados exportados |
| `_shared/` | Motor do quiz |
| `medicina/` | Páginas por tema |
| `tests/` | Testes (`node --test tests/*.mjs tests/*.js`) |
| `index-legado.html` | Versão anterior do site, mantida para comparação |

A arquitetura e os contratos das rotas estão em [`ARQUITETURA-SPA.md`](./ARQUITETURA-SPA.md).
