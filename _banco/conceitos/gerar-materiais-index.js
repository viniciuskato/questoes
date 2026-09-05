#!/usr/bin/env node
// Gera _banco/conceitos/materiais-index.json (DERIVADO — nunca editar à mão)
// a partir do manifesto canônico do material (que vive no repositório do
// material, fora deste repositório). Escrita atômica: .tmp -> validação ->
// rename. Falha em qualquer etapa preserva o índice anterior no disco.
//
// Uso:
//   node gerar-materiais-index.js --manifest="<caminho absoluto do .meta.json>"
// Alternativa sem digitar o caminho toda vez: crie um arquivo local (não
// versionado — já listado em .gitignore) `materiais-fontes.local.json` na
// mesma pasta, no formato:
//   { "materiais": ["<caminho absoluto de um .meta.json>", ...] }
// e rode sem --manifest; o script lê todos os caminhos listados ali.
//
// Este script SEMPRE gera um índice "publicável": só grava `urlPublicada`
// quando o manifesto já declara uma URL https válida. Nunca resolve nem
// grava `localhost`/`127.0.0.1`/porta de dev/`file://`/caminho absoluto
// pessoal. Para testar "Revisar este conceito" localmente, use o arquivo
// separado e não versionado `materiais-index.local.json` (documentado em
// PILOTO-TUMORES-SNC.md) — ele nunca é escrito por este script.

const fs = require("fs");
const path = require("path");

const HERE = __dirname;
const CONCEITOS_PATH = path.join(HERE, "conceitos.json");
const OUT_PATH = path.join(HERE, "materiais-index.json");
const TMP_PATH = path.join(HERE, "materiais-index.json.tmp");
const LOCAL_SOURCES_PATH = path.join(HERE, "materiais-fontes.local.json");

const LOCAL_URL_PATTERNS = [
  /^file:\/\//i,
  /localhost/i,
  /127\.0\.0\.1/,
  /:\d{2,5}\//, // porta explícita — sinal forte de dev server
  /^[a-zA-Z]:[\\/]/, // letra de unidade Windows
];

function fail(msg) {
  console.error("ERRO: " + msg);
  process.exit(1);
}

function readJson(p, label) {
  if (!fs.existsSync(p)) fail(`${label} não encontrado: ${p}`);
  let raw;
  try { raw = fs.readFileSync(p, "utf8"); } catch (e) { fail(`não foi possível ler ${label} (${p}): ${e.message}`); }
  try { return JSON.parse(raw); } catch (e) { fail(`${label} não é JSON válido (${p}): ${e.message}`); }
}

function resolveManifestPaths() {
  const argManifest = process.argv.find(a => a.startsWith("--manifest="));
  if (argManifest) return [argManifest.slice("--manifest=".length)];
  if (fs.existsSync(LOCAL_SOURCES_PATH)) {
    const cfg = readJson(LOCAL_SOURCES_PATH, "materiais-fontes.local.json");
    if (!Array.isArray(cfg.materiais) || !cfg.materiais.length) {
      fail("materiais-fontes.local.json existe mas não tem 'materiais' (array de caminhos absolutos).");
    }
    return cfg.materiais;
  }
  fail("informe --manifest=\"<caminho absoluto do .meta.json>\" ou crie materiais-fontes.local.json (não versionado) com {\"materiais\": [...]}.");
  return [];
}

function validateManifestShape(manifest, manifestPath) {
  const required = ["schemaVersion", "materialId", "titulo", "tipo", "area", "disciplina", "tema", "idioma", "estadoEditorial", "ultimaRevisao", "caminhoLocal", "conceptRefs"];
  for (const campo of required) {
    if (manifest[campo] === undefined || manifest[campo] === null || manifest[campo] === "") {
      fail(`manifesto (${manifestPath}) sem campo obrigatório: ${campo}`);
    }
  }
  if (manifest.schemaVersion !== 1) fail(`manifesto (${manifestPath}): schemaVersion deve ser 1`);
  if (!/^mat-[a-z0-9-]+$/.test(manifest.materialId)) fail(`manifesto (${manifestPath}): materialId com formato inválido`);
  if (!Array.isArray(manifest.conceptRefs) || !manifest.conceptRefs.length) {
    fail(`manifesto (${manifestPath}): conceptRefs vazio ou ausente`);
  }
  for (const ref of manifest.conceptRefs) {
    if (!ref.conceptId || !ref.anchor || !ref.role) {
      fail(`manifesto (${manifestPath}): conceptRefs com entrada incompleta (conceptId/anchor/role): ${JSON.stringify(ref)}`);
    }
    if (!["leitura_principal", "leitura_complementar", "ilustracao"].includes(ref.role)) {
      fail(`manifesto (${manifestPath}): role inválido em conceptRefs: ${ref.role}`);
    }
  }
  if (manifest.urlPublicada) {
    if (!/^https:\/\//.test(manifest.urlPublicada)) {
      fail(`manifesto (${manifestPath}): urlPublicada presente mas não começa com https://`);
    }
    if (LOCAL_URL_PATTERNS.some(re => re.test(manifest.urlPublicada))) {
      fail(`manifesto (${manifestPath}): urlPublicada parece um endereço local (${manifest.urlPublicada}) — não pode entrar no índice publicável.`);
    }
  }
}

function checkAnchorsExistInHtml(manifest, manifestPath) {
  const htmlPath = path.resolve(path.dirname(manifestPath), path.basename(manifest.caminhoLocal));
  if (!fs.existsSync(htmlPath)) fail(`HTML do material não encontrado: ${htmlPath} (a partir de caminhoLocal="${manifest.caminhoLocal}")`);
  const html = fs.readFileSync(htmlPath, "utf8");
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  for (const ref of manifest.conceptRefs) {
    if (!ids.has(ref.anchor)) fail(`âncora inexistente no HTML real: "${ref.anchor}" (conceito ${ref.conceptId}, manifesto ${manifestPath})`);
    for (const sec of ref.secondaryAnchors || []) {
      if (!ids.has(sec)) fail(`âncora secundária inexistente no HTML real: "${sec}" (conceito ${ref.conceptId}, manifesto ${manifestPath})`);
    }
  }
}

function checkConceptIdsExist(manifest, manifestPath, conceitosById) {
  for (const ref of manifest.conceptRefs) {
    if (!conceitosById.has(ref.conceptId)) {
      fail(`conceptId referenciado no manifesto (${manifestPath}) não existe em conceitos.json: ${ref.conceptId}`);
    }
  }
}

function buildMaterialEntry(manifest) {
  const concepts = {};
  for (const ref of manifest.conceptRefs) concepts[ref.conceptId] = ref.anchor;
  const entry = {
    materialId: manifest.materialId,
    tema: manifest.tema,
    sourceManifest: manifest.materialId,
    concepts,
  };
  if (manifest.urlPublicada) entry.urlPublicada = manifest.urlPublicada;
  return entry;
}

function validateOutputShape(out) {
  if (out.schemaVersion !== 1) fail("índice gerado: schemaVersion inválido");
  if (out.derived !== true) fail("índice gerado: derived deve ser true");
  if (!out.generatedAt) fail("índice gerado: generatedAt ausente");
  if (!Array.isArray(out.materials)) fail("índice gerado: materials deve ser array");
  for (const m of out.materials) {
    if (!m.materialId || !m.tema || !m.sourceManifest || !m.concepts) fail(`índice gerado: material incompleto: ${JSON.stringify(m)}`);
    if (m.urlPublicada && LOCAL_URL_PATTERNS.some(re => re.test(m.urlPublicada))) {
      fail(`índice gerado: urlPublicada local vazou para o artefato publicável (${m.materialId}): ${m.urlPublicada}`);
    }
  }
}

function main() {
  const conceitosDoc = readJson(CONCEITOS_PATH, "conceitos.json");
  const conceitosById = new Set((conceitosDoc.conceitos || []).map(c => c.conceptId));

  const manifestPaths = resolveManifestPaths().map(p => path.resolve(p));
  const materials = [];

  for (const manifestPath of manifestPaths) {
    const manifest = readJson(manifestPath, "manifesto do material");
    validateManifestShape(manifest, manifestPath);
    checkConceptIdsExist(manifest, manifestPath, conceitosById);
    checkAnchorsExistInHtml(manifest, manifestPath);
    materials.push(buildMaterialEntry(manifest));
  }

  const out = {
    schemaVersion: 1,
    derived: true,
    generatedAt: new Date().toISOString(),
    materials,
  };
  validateOutputShape(out);

  fs.writeFileSync(TMP_PATH, JSON.stringify(out, null, 2) + "\n", "utf8");
  // revalida o próprio arquivo .tmp escrito em disco antes do rename atômico
  const reread = readJson(TMP_PATH, "materiais-index.json.tmp (pós-escrita)");
  validateOutputShape(reread);
  fs.renameSync(TMP_PATH, OUT_PATH);

  console.log(`materiais-index.json gerado: ${materials.length} material(is), ${materials.reduce((n, m) => n + Object.keys(m.concepts).length, 0)} vínculos de âncora.`);
  const semUrl = materials.filter(m => !m.urlPublicada).map(m => m.materialId);
  if (semUrl.length) console.log(`Sem urlPublicada (não configurada — "Revisar este conceito" não aparecerá até publicação): ${semUrl.join(", ")}`);
}

main();
