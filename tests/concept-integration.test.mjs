// Piloto de integração conceitual (Tumores do SNC). Cobre: seleção só-central
// por conceptId, exclusão de secundário/distrator/prerequisito, degradação
// graciosa do carregador seguro, enriquecimento uniforme via toQuizData
// (sessão dinâmica por tema, por conceito, spec curada, cápsula), 1 vínculo
// central por cada uma das 70 questões, e que a suíte existente não regrediu.
import test from "node:test"; import assert from "node:assert/strict";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { resolveDynamicRoute, resolveFilters, selectEligible, selectConceptCentralQIds, serializeDynamicRoute } from "../app/dynamic-session.mjs";
import { toQuizData, selecionarQuestoes } from "../app/data.mjs";
import { buildConceptIntegration, validShape, emptyIntegration, enrichQuestionWithConcepts } from "../app/concept-integration.mjs";
import { normalizeCapsulePayload } from "../app/capsule.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const readJson = p => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));

const banco = readJson("_banco/banco-questoes.json");
const fontes = readJson("_banco/fontes.json");
const conceitosDoc = readJson("_banco/conceitos/conceitos.json");
const vinculosDoc = readJson("_banco/conceitos/vinculos-questoes-conceitos.json");
const materiaisDoc = readJson("_banco/conceitos/materiais-index.json");

const integration = buildConceptIntegration(conceitosDoc, vinculosDoc, materiaisDoc);
const q = params => new URLSearchParams(params);
const TEMA = "Tumores do Sistema Nervoso Central";
const MENINGIOMA = "med.neuroonc.meningioma";

// ---- 70/70 vínculo central ----
test("cada uma das 70 questões de Tumores do SNC tem exatamente 1 vínculo central", () => {
  const doTema = banco.questoes.filter(x => x.classificacao?.tema === TEMA).map(x => x.id);
  assert.equal(doTema.length, 70);
  for (const qId of doTema) {
    const refs = integration.vinculosByQid.get(qId) || [];
    const centrais = refs.filter(r => r.papel === "central");
    assert.equal(centrais.length, 1, `${qId} deveria ter 1 vínculo central, achou ${centrais.length}`);
  }
});

test("conceitos.json não guarda dado derivado (qId, âncora ou URL)", () => {
  for (const c of conceitosDoc.conceitos) {
    assert.ok(!("questoesCentrais" in c));
    assert.ok(!("ancoraPrincipal" in c));
    assert.ok(!("treinarUrl" in c));
  }
});

// ---- seleção por conceptId: só papel central ----
test("selectConceptCentralQIds retorna só qIds com papel central para o conceito", () => {
  const ids = selectConceptCentralQIds(integration, MENINGIOMA);
  assert.equal(ids.size, 6);
  for (const id of ids) {
    const refs = integration.vinculosByQid.get(id);
    assert.ok(refs.some(r => r.conceptId === MENINGIOMA && r.papel === "central"));
  }
});

test("resolveDynamicRoute por conceptId seleciona só as questões centrais daquele conceito", () => {
  const result = resolveDynamicRoute(banco, q({ conceptId: MENINGIOMA, tamanho: "all" }), integration);
  assert.equal(result.includedCount, 6);
  assert.ok(result.included.every(item => {
    const refs = integration.vinculosByQid.get(item.id) || [];
    return refs.some(r => r.conceptId === MENINGIOMA && r.papel === "central");
  }));
  assert.equal(result.session.title, "Meningioma");
});

test("resolveDynamicRoute por conceptId: secundário/distrator/prerequisito nunca entram na seleção padrão", () => {
  // tumores-snc-70 tem meningioma como SECUNDÁRIO (central é integração clínico-radiológica)
  const result = resolveDynamicRoute(banco, q({ conceptId: MENINGIOMA, tamanho: "all" }), integration);
  assert.ok(!result.included.some(item => item.id === "tumores-snc-70"), "tumores-snc-70 é secundário em meningioma, não deveria entrar");
});

test("resolveDynamicRoute: conceptId inexistente lança erro compreensível (nunca sessão vazia)", () => {
  assert.throws(() => resolveDynamicRoute(banco, q({ conceptId: "med.neuroonc.nao-existe" }), integration), /Nenhum conceito encontrado/);
});

test("resolveDynamicRoute: conceptId sem integração disponível lança erro claro com link de volta ao seletor (nunca cai pra taxonomia)", () => {
  assert.throws(() => resolveDynamicRoute(banco, q({ conceptId: MENINGIOMA })), /inválid/i);
});

test("serializeDynamicRoute + resolveDynamicRoute: round-trip preserva a seleção por conceptId, tamanho e highlight", () => {
  const filter = { conceptId: MENINGIOMA };
  const route = serializeDynamicRoute(filter, "all", "tumores-snc-44");
  const query = new URLSearchParams(route.split("?")[1]);
  assert.equal(query.get("conceptId"), MENINGIOMA);
  assert.equal(query.get("highlight"), "tumores-snc-44");
  const result = resolveDynamicRoute(banco, query, integration);
  assert.equal(result.includedCount, 6);
});

test("conceito existente sem nenhuma questão central lança erro compreensível", () => {
  const fakeDoc = { conceitos: [...conceitosDoc.conceitos, { conceptId: "med.neuroonc.fantasma", titulo: "Fantasma", descricao: "x", hierarquia: ["x"], estadoConceitual: "rascunho" }] };
  const fakeIntegration = buildConceptIntegration(fakeDoc, vinculosDoc, materiaisDoc);
  assert.throws(() => resolveDynamicRoute(banco, q({ conceptId: "med.neuroonc.fantasma" }), fakeIntegration), /Nenhuma questão do banco corresponde ao conceito/);
});

// ---- carregador seguro: degradação graciosa ----
test("validShape detecta conceitos.json malformado", () => {
  assert.match(validShape({ conceitos: "não é array" }, vinculosDoc, materiaisDoc), /conceitos\.json/);
});
test("validShape detecta vinculos malformado", () => {
  assert.match(validShape(conceitosDoc, { vinculos: null }, materiaisDoc), /vinculos/);
});
test("validShape detecta materiais-index.json que não é o artefato derivado esperado", () => {
  assert.match(validShape(conceitosDoc, vinculosDoc, { derived: false, materials: [] }), /materiais-index/);
});
test("validShape aceita os 3 documentos reais do repositório", () => {
  assert.equal(validShape(conceitosDoc, vinculosDoc, materiaisDoc), null);
});

test("emptyIntegration: available false, mapas vazios, nunca lança", () => {
  const empty = emptyIntegration();
  assert.equal(empty.available, false);
  assert.equal(empty.conceitosById.size, 0);
});

test("enrichQuestionWithConcepts com integração indisponível devolve o item sem alteração (sessão comum nunca quebra)", () => {
  const item = { id: "tumores-snc-44", exp: "x" };
  const out = enrichQuestionWithConcepts(item, emptyIntegration());
  assert.deepEqual(out, item);
  assert.ok(!("centralConceptRef" in out));
});

test("enrichQuestionWithConcepts com item sem vínculo (fora do tema-piloto) devolve o item sem alteração", () => {
  const item = { id: "questao-que-nao-existe-no-vinculo", exp: "x" };
  const out = enrichQuestionWithConcepts(item, integration);
  assert.ok(!("centralConceptRef" in out));
});

const URL_PUBLICA_MATERIAL = "https://viniciuskato.github.io/estudo-conceitos/Biblioteca/Medicina/Neurologia/Cl%C3%ADnica/tumores-do-sistema-nervoso-central.html";

test("enrichQuestionWithConcepts: centralConceptRef ausente reviewUrl quando material.urlPublicada não está configurado", () => {
  const materiaisSemUrl = { ...materiaisDoc, materials: materiaisDoc.materials.map(({ urlPublicada, ...rest }) => rest) };
  const semUrlIntegration = buildConceptIntegration(conceitosDoc, vinculosDoc, materiaisSemUrl);
  const item = { id: "tumores-snc-44", exp: "x" };
  const out = enrichQuestionWithConcepts(item, semUrlIntegration);
  assert.ok(out.centralConceptRef);
  assert.equal(out.centralConceptRef.conceptId, MENINGIOMA);
  assert.equal(out.centralConceptRef.reviewUrl, null, "urlPublicada ausente no manifesto sintético — reviewUrl deve ficar ausente, não malformado");
});

test("enrichQuestionWithConcepts: reviewUrl resolvido quando o material declara urlPublicada", () => {
  const materiaisComUrl = { ...materiaisDoc, materials: materiaisDoc.materials.map(m => ({ ...m, urlPublicada: "https://exemplo.github.io/material" })) };
  const withUrl = buildConceptIntegration(conceitosDoc, vinculosDoc, materiaisComUrl);
  const item = { id: "tumores-snc-44", exp: "x" };
  const out = enrichQuestionWithConcepts(item, withUrl);
  assert.equal(out.centralConceptRef.reviewUrl, "https://exemplo.github.io/material#s-meningioma");
});

test("enrichQuestionWithConcepts: reviewUrl real aponta para a URL pública confirmada do material + âncora do conceito central (meningioma)", () => {
  const item = { id: "tumores-snc-44", exp: "x" };
  const out = enrichQuestionWithConcepts(item, integration);
  assert.equal(out.centralConceptRef.reviewUrl, `${URL_PUBLICA_MATERIAL}#s-meningioma`);
});

test("override local só altera a URL — nunca conceitos/vínculos/âncoras/materialId", () => {
  const semOverride = buildConceptIntegration(conceitosDoc, vinculosDoc, materiaisDoc, {});
  const comOverride = buildConceptIntegration(conceitosDoc, vinculosDoc, materiaisDoc, { "mat-med-neuroonc-tumores-snc": "http://localhost:8899" });
  const a = semOverride.materiaisByConceptId.get(MENINGIOMA);
  const b = comOverride.materiaisByConceptId.get(MENINGIOMA);
  assert.equal(a.anchor, b.anchor);
  assert.equal(a.materialId, b.materialId);
  assert.equal(a.urlPublicada, URL_PUBLICA_MATERIAL);
  assert.equal(b.urlPublicada, "http://localhost:8899");
});

test("ausência do override local não quebra nada (comportamento idêntico a overrides:{})", () => {
  const a = buildConceptIntegration(conceitosDoc, vinculosDoc, materiaisDoc);
  const b = buildConceptIntegration(conceitosDoc, vinculosDoc, materiaisDoc, {});
  assert.deepEqual([...a.materiaisByConceptId.entries()], [...b.materiaisByConceptId.entries()]);
});

// ---- enriquecimento uniforme nas 4 origens de sessão ----
test("enriquecimento em sessão dinâmica por TEMA (não por conceptId)", () => {
  const result = resolveDynamicRoute(banco, q({ tema: TEMA, subtema: "Meningioma", tamanho: "all" }));
  const quizData = toQuizData(result.spec, result.included, fontes, null, integration);
  assert.ok(quizData.questions.every(item => item.centralConceptRef));
  assert.ok(quizData.questions.every(item => item.centralConceptRef.conceptId === MENINGIOMA));
});

test("enriquecimento em sessão dinâmica por CONCEPTID", () => {
  const result = resolveDynamicRoute(banco, q({ conceptId: MENINGIOMA, tamanho: "all" }), integration);
  const quizData = toQuizData(result.spec, result.included, fontes, null, integration);
  assert.ok(quizData.questions.every(item => item.centralConceptRef?.conceptId === MENINGIOMA));
});

test("enriquecimento em spec curada (toQuizData chamado do mesmo jeito que quiz.mjs)", () => {
  const spec = { quizId: "x", title: "X", ids: ["tumores-snc-44", "tumores-snc-01"] };
  const selected = selecionarQuestoes(banco, spec);
  const quizData = toQuizData(spec, selected, fontes, { type: "curated" }, integration);
  const meningiomaItem = quizData.questions.find(i => i.id === "tumores-snc-44");
  assert.equal(meningiomaItem.centralConceptRef.conceptId, MENINGIOMA);
});

test("enriquecimento em cápsula (toQuizData chamado do mesmo jeito que lista.mjs)", () => {
  const payload = normalizeCapsulePayload({ v: 1, questionIds: ["tumores-snc-44"], title: "T", description: "D" });
  const questions = payload.questionIds.map(id => banco.questoes.find(x => x.id === id));
  const spec = { quizId: "capsula-teste", title: payload.title, description: payload.description };
  const quizData = toQuizData(spec, questions, fontes, { type: "capsule" }, integration);
  assert.equal(quizData.questions[0].centralConceptRef.conceptId, MENINGIOMA);
});

test("questão de outro tema (fora do piloto) nunca ganha centralConceptRef", () => {
  const outroTema = banco.questoes.find(x => x.classificacao?.tema !== TEMA);
  const quizData = toQuizData({ quizId: "x", title: "X" }, [outroTema], fontes, null, integration);
  assert.ok(!("centralConceptRef" in quizData.questions[0]));
});

test("toQuizData sem conceptIntegration continua funcionando exatamente como antes (compatibilidade)", () => {
  const quizData = toQuizData({ quizId: "x", title: "X" }, banco.questoes.slice(0, 1), fontes);
  assert.ok(!("centralConceptRef" in quizData.questions[0]));
});

// ---- preservação de identidade/estado ----
test("preservação de qId, itemVersion e estadoEditorial ao passar pela integração conceitual", () => {
  const original = banco.questoes.find(x => x.id === "tumores-snc-44");
  const quizData = toQuizData({ quizId: "x", title: "X" }, [original], fontes, null, integration);
  const item = quizData.questions[0];
  assert.equal(item.id, original.id);
  assert.equal(item.itemVersion, original.versaoEditorial || 1);
  assert.equal(item.editorialState, original.estadoEditorial || null);
});

// ---- suíte existente não regrediu (amostra de invariantes já cobertas em dynamic-session.test.mjs) ----
test("regressão: filtro por tema sozinho continua funcionando sem conceptIntegration", () => {
  const filter = resolveFilters(banco.questoes, q({ tema: "Endocardite Infecciosa" }));
  assert.equal(selectEligible(banco.questoes, filter).length, 52);
});
test("regressão: resolveDynamicRoute sem conceptId nunca exige conceptIntegration", () => {
  assert.doesNotThrow(() => resolveDynamicRoute(banco, q({ tema: "Endocardite Infecciosa", tamanho: "10" })));
});
