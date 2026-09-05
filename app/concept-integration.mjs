// Integração conceitual (piloto Tumores do SNC) — camada opcional e
// isolada. Duas responsabilidades bem separadas:
//
// 1. `loadConceptIntegrationSafe()` — único ponto de carregamento. Busca
//    conceitos.json + vinculos-questoes-conceitos.json + materiais-index.json
//    (+ override local opcional, não versionado). Nunca lança: qualquer
//    arquivo ausente/malformado só derruba `available` para `false` e
//    registra diagnóstico em console.warn — uma sessão comum (tema, spec
//    curada, cápsula) nunca quebra por causa disso.
//
// 2. `enrichQuestionWithConcepts(item, integration)` — função pura e
//    síncrona, chamada de dentro de `toQuizData` (app/data.mjs) para os
//    TRÊS tipos de sessão (curada, dinâmica, cápsula) do mesmo jeito.
//    Nenhuma view reconstrói a relação por conta própria.
//
// Seleção por `conceptId` (`#/sessao?conceptId=...`) é um mecanismo
// diferente — vive em app/dynamic-session.mjs — e exige `available:true`,
// nunca cai silenciosamente para taxonomia.
import { fetchJson } from "./data.mjs";

const FILES = {
  conceitos: "_banco/conceitos/conceitos.json",
  vinculos: "_banco/conceitos/vinculos-questoes-conceitos.json",
  materiais: "_banco/conceitos/materiais-index.json",
};
const LOCAL_OVERRIDE_FILE = "_banco/conceitos/materiais-index.local.json";

export function emptyIntegration() {
  return { available: false, conceitosById: new Map(), vinculosByQid: new Map(), materiaisByConceptId: new Map() };
}

export function validShape(conceitosDoc, vinculosDoc, materiaisDoc) {
  if (!conceitosDoc || !Array.isArray(conceitosDoc.conceitos)) return "conceitos.json com forma inválida";
  if (!vinculosDoc || !Array.isArray(vinculosDoc.vinculos)) return "vinculos-questoes-conceitos.json com forma inválida";
  if (!materiaisDoc || materiaisDoc.derived !== true || !Array.isArray(materiaisDoc.materials)) return "materiais-index.json com forma inválida (ou não é o artefato derivado esperado)";
  return null;
}

// Pura — monta a integração a partir dos 3 documentos já parseados (+
// overrides locais opcionais, já resolvidos). Extraída à parte para que
// testes (Node, sem `fetch`/DOM) possam montar a mesma estrutura a partir
// de `fs.readFileSync`, sem duplicar esta lógica.
export function buildConceptIntegration(conceitosDoc, vinculosDoc, materiaisDoc, localOverrides = {}) {
  const conceitosById = new Map(conceitosDoc.conceitos.map(c => [c.conceptId, c]));
  const vinculosByQid = new Map();
  for (const v of vinculosDoc.vinculos) {
    if (Array.isArray(v.conceptRefs)) vinculosByQid.set(v.qId, v.conceptRefs);
  }
  const materiaisByConceptId = new Map();
  for (const m of materiaisDoc.materials) {
    const urlPublicada = localOverrides[m.materialId] || m.urlPublicada || null;
    for (const [conceptId, anchor] of Object.entries(m.concepts || {})) {
      materiaisByConceptId.set(conceptId, { materialId: m.materialId, anchor, urlPublicada });
    }
  }
  return { available: true, conceitosById, vinculosByQid, materiaisByConceptId };
}

export async function loadConceptIntegrationSafe({ signal } = {}) {
  let conceitosDoc, vinculosDoc, materiaisDoc;
  try {
    [conceitosDoc, vinculosDoc, materiaisDoc] = await Promise.all([
      fetchJson(FILES.conceitos, { signal }),
      fetchJson(FILES.vinculos, { signal }),
      fetchJson(FILES.materiais, { signal }),
    ]);
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    console.warn(`[concept-integration] integração conceitual indisponível: ${error.message}`);
    return emptyIntegration();
  }

  const shapeError = validShape(conceitosDoc, vinculosDoc, materiaisDoc);
  if (shapeError) {
    console.warn(`[concept-integration] integração conceitual indisponível: ${shapeError}`);
    return emptyIntegration();
  }

  let localOverrides = {};
  try {
    const local = await fetchJson(LOCAL_OVERRIDE_FILE, { signal });
    if (local && typeof local.overrides === "object" && local.overrides) localOverrides = local.overrides;
  } catch (_) {
    // arquivo opcional, só para desenvolvimento local — ausência é normal, sem diagnóstico.
  }

  return buildConceptIntegration(conceitosDoc, vinculosDoc, materiaisDoc, localOverrides);
}

// Pura e síncrona — nenhum fetch, nenhum I/O. `item` já é o objeto mapeado
// (id/tema/cat/.../exp/ref/itemVersion) que toQuizData produz para cada
// questão; retorna o mesmo item, com `centralConceptRef`/`conceptRefs`
// anexados só quando a integração está disponível e a questão tem vínculo.
export function enrichQuestionWithConcepts(item, integration) {
  if (!integration?.available) return item;
  const refs = integration.vinculosByQid.get(item.id);
  if (!refs || !refs.length) return item;

  const out = { ...item, conceptRefs: refs };
  const centralRef = refs.find(r => r.papel === "central");
  if (centralRef) {
    const concept = integration.conceitosById.get(centralRef.conceptId);
    const material = integration.materiaisByConceptId.get(centralRef.conceptId);
    if (concept) {
      out.centralConceptRef = {
        conceptId: centralRef.conceptId,
        titulo: concept.titulo,
        materialId: material?.materialId || null,
        reviewUrl: material?.urlPublicada && material?.anchor ? `${material.urlPublicada}#${material.anchor}` : null,
      };
    }
  }
  return out;
}
