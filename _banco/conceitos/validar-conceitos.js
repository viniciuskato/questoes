#!/usr/bin/env node
// Valida a integração conceitual (piloto Tumores do SNC): cruza
// conceitos.json, vinculos-questoes-conceitos.json, materiais-index.json,
// o(s) manifesto(s) de material configurado(s) e o banco central.
// Mesmo estilo de _banco/validar-banco.js: erros/avisos, exit 1 se houver erro.

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const HERE = __dirname;
const banco = require("../banco-questoes.json");
const conceitosDoc = require("./conceitos.json");
const vinculosDoc = require("./vinculos-questoes-conceitos.json");
const LOCAL_SOURCES_PATH = path.join(HERE, "materiais-fontes.local.json");
const LOCAL_OVERRIDE_PATH = path.join(HERE, "materiais-index.local.json");
const INDEX_PATH = path.join(HERE, "materiais-index.json");

const erros = [];
const avisos = [];

const PAPEIS_VALIDOS = new Set(["central", "secundario", "distrator", "prerequisito"]);
const TEMA_PILOTO = "Tumores do Sistema Nervoso Central";

const bancoIds = new Set(banco.questoes.map(q => q.id));
const questoesDoTema = banco.questoes.filter(q => q.classificacao?.tema === TEMA_PILOTO).map(q => q.id);
const conceptIds = new Set((conceitosDoc.conceitos || []).map(c => c.conceptId));

// ---- conceitos.json: forma mínima ----
if (conceitosDoc.schemaVersion !== 1) erros.push("conceitos.json: schemaVersion inválido");
for (const c of conceitosDoc.conceitos || []) {
  if (!c.conceptId || !c.titulo || !c.descricao) erros.push(`conceito incompleto: ${JSON.stringify(c.conceptId || c)}`);
  if (!["rascunho", "revisado"].includes(c.estadoConceitual)) erros.push(`${c.conceptId}: estadoConceitual inválido`);
  for (const rel of [...(c.preRequisitos || []), ...(c.conceitosRelacionados || [])]) {
    if (!conceptIds.has(rel)) erros.push(`${c.conceptId}: referencia conceptId inexistente em preRequisitos/conceitosRelacionados: ${rel}`);
  }
  if ("questoesCentrais" in c || "questoesSecundarias" in c || "ancoraPrincipal" in c || "treinarUrl" in c) {
    erros.push(`${c.conceptId}: conceitos.json não pode conter dados derivados (questoesCentrais/questoesSecundarias/ancoraPrincipal/treinarUrl) — isso pertence a vinculos-questoes-conceitos.json e ao manifesto do material.`);
  }
}

// ---- vinculos: qId existe, conceptId existe, papel válido, duplicidade, 1 central por qId do piloto ----
const centralPorQid = new Map();
const vistos = new Set(); // qId|conceptId|papel
for (const v of vinculosDoc.vinculos || []) {
  if (!bancoIds.has(v.qId)) erros.push(`vínculo aponta para qId inexistente no banco: ${v.qId}`);
  if (!Array.isArray(v.conceptRefs) || !v.conceptRefs.length) erros.push(`${v.qId}: conceptRefs vazio`);
  let centrais = 0;
  for (const ref of v.conceptRefs || []) {
    if (!conceptIds.has(ref.conceptId)) erros.push(`${v.qId}: conceptId inexistente em conceitos.json: ${ref.conceptId}`);
    if (!PAPEIS_VALIDOS.has(ref.papel)) erros.push(`${v.qId}: papel inválido: ${ref.papel}`);
    if (ref.papel === "central") centrais++;
    const chave = `${v.qId}|${ref.conceptId}|${ref.papel}`;
    if (vistos.has(chave)) erros.push(`vínculo duplicado: ${chave}`);
    vistos.add(chave);
  }
  if (centrais !== 1) erros.push(`${v.qId}: deve ter exatamente 1 vínculo central, encontrado ${centrais}`);
  if (centrais === 1) {
    const centralRef = v.conceptRefs.find(r => r.papel === "central");
    centralPorQid.set(v.qId, centralRef.conceptId);
  }
  for (const [idx, conceptId] of Object.entries(v.distractorConceptRefs || {})) {
    if (!/^\d+$/.test(idx)) erros.push(`${v.qId}: índice de distractorConceptRefs inválido: ${idx}`);
    if (!conceptIds.has(conceptId)) erros.push(`${v.qId}: distractorConceptRefs aponta para conceptId inexistente: ${conceptId}`);
  }
}

// ---- cobertura do tema-piloto: toda questão de Tumores do SNC tem vínculo; nenhuma questão de outro tema tem vínculo (fora de escopo) ----
const qIdsComVinculo = new Set((vinculosDoc.vinculos || []).map(v => v.qId));
for (const qId of questoesDoTema) {
  if (!qIdsComVinculo.has(qId)) erros.push(`questão do tema-piloto sem nenhum vínculo: ${qId}`);
}
for (const qId of qIdsComVinculo) {
  if (!questoesDoTema.includes(qId)) avisos.push(`vínculo para questão fora do tema-piloto (Tumores do Sistema Nervoso Central): ${qId} — fora do escopo deste piloto`);
}
if (questoesDoTema.length !== 70) avisos.push(`banco tem ${questoesDoTema.length} questões no tema-piloto, esperado 70 (banco pode ter mudado desde o piloto)`);

// ---- conceito sem questão central (órfão) / conceito nunca lido (sem entrada em manifesto/índice, checado abaixo) ----
const conceitosComCentral = new Set(centralPorQid.values());
for (const c of conceitosDoc.conceitos || []) {
  if (!conceitosComCentral.has(c.conceptId)) erros.push(`conceito sem nenhuma questão central: ${c.conceptId}`);
}

// ---- materiais-index.json (derivado): forma + nenhuma URL local vazada ----
const LOCAL_URL_PATTERNS = [/^file:\/\//i, /localhost/i, /127\.0\.0\.1/, /:\d{2,5}\//, /^[a-zA-Z]:[\\/]/];
let indexDoc = null;
if (!fs.existsSync(INDEX_PATH)) {
  erros.push("materiais-index.json não existe — rode gerar-materiais-index.js.");
} else {
  try { indexDoc = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8")); }
  catch (e) { erros.push(`materiais-index.json inválido: ${e.message}`); }
}
const conceitosCobertosPorMaterial = new Set();
if (indexDoc) {
  if (indexDoc.derived !== true) erros.push("materiais-index.json: derived deve ser true (artefato gerado, não editar à mão)");
  for (const m of indexDoc.materials || []) {
    if (!m.materialId || !m.tema || !m.sourceManifest || !m.concepts) erros.push(`materiais-index.json: material incompleto: ${JSON.stringify(m)}`);
    if (m.urlPublicada && LOCAL_URL_PATTERNS.some(re => re.test(m.urlPublicada))) {
      erros.push(`materiais-index.json: urlPublicada com aparência de endereço local em ${m.materialId}: ${m.urlPublicada}`);
    }
    if (m.urlPublicada && !/^https:\/\//.test(m.urlPublicada)) {
      erros.push(`materiais-index.json: urlPublicada malformada em ${m.materialId}: ${m.urlPublicada}`);
    }
    for (const [conceptId, anchor] of Object.entries(m.concepts || {})) {
      if (!conceptIds.has(conceptId)) erros.push(`materiais-index.json (${m.materialId}): conceptId inexistente: ${conceptId}`);
      if (!anchor || typeof anchor !== "string") erros.push(`materiais-index.json (${m.materialId}): âncora inválida para ${conceptId}`);
      conceitosCobertosPorMaterial.add(conceptId);
    }
  }
}
for (const c of conceitosDoc.conceitos || []) {
  if (!conceitosCobertosPorMaterial.has(c.conceptId)) avisos.push(`conceito sem leitura em nenhum material indexado: ${c.conceptId}`);
}

// ---- checagem independente de âncora contra o HTML real, se um manifesto local estiver configurado ----
if (fs.existsSync(LOCAL_SOURCES_PATH)) {
  const cfg = JSON.parse(fs.readFileSync(LOCAL_SOURCES_PATH, "utf8"));
  for (const manifestPath of cfg.materiais || []) {
    if (!fs.existsSync(manifestPath)) { erros.push(`manifesto configurado em materiais-fontes.local.json não existe: ${manifestPath}`); continue; }
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const htmlPath = path.resolve(path.dirname(manifestPath), path.basename(manifest.caminhoLocal));
    if (!fs.existsSync(htmlPath)) { erros.push(`HTML do material não encontrado: ${htmlPath}`); continue; }
    const html = fs.readFileSync(htmlPath, "utf8");
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    for (const ref of manifest.conceptRefs || []) {
      if (!ids.has(ref.anchor)) erros.push(`âncora inexistente no HTML real: ${ref.anchor} (${ref.conceptId})`);
      if (!conceptIds.has(ref.conceptId)) erros.push(`manifesto referencia conceptId inexistente: ${ref.conceptId}`);
    }
  }
} else {
  avisos.push("materiais-fontes.local.json não configurado — checagem de âncora contra o HTML real foi pulada nesta máquina.");
}

// ---- override local nunca deve estar rastreado pelo git ----
try {
  if (fs.existsSync(LOCAL_OVERRIDE_PATH)) {
    execSync(`git check-ignore "${LOCAL_OVERRIDE_PATH}"`, { cwd: path.join(HERE, "..", ".."), stdio: "pipe" });
  }
} catch (e) {
  erros.push("materiais-index.local.json existe mas NÃO está ignorado pelo git — não pode ser versionado.");
}

if (erros.length) {
  console.error(erros.join("\n"));
  process.exit(1);
}
console.log(`Integração conceitual válida: ${conceitosDoc.conceitos.length} conceitos, ${vinculosDoc.vinculos.length} vínculos, ${questoesDoTema.length}/70 questões do tema com exatamente 1 vínculo central.`);
console.log(`${avisos.length} pendências informativas.`);
if (process.argv.includes("--verbose") && avisos.length) console.warn(avisos.join("\n"));
