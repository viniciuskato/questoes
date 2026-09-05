#!/usr/bin/env node
/**
 * Relatório descartável/reprodutível da integração conceitual (piloto
 * Tumores do SNC): questões centrais/secundárias por conceito, cobertura,
 * conceitos órfãos, questões órfãs, materiais associados. Nunca é fonte de
 * verdade — regenere com `node relatorio-conceitos.js` sempre que
 * conceitos.json ou vinculos-questoes-conceitos.json mudarem.
 */
const fs = require("fs");
const path = require("path");

const dir = __dirname;
const conceitosDoc = JSON.parse(fs.readFileSync(path.join(dir, "conceitos.json"), "utf8"));
const vinculosDoc = JSON.parse(fs.readFileSync(path.join(dir, "vinculos-questoes-conceitos.json"), "utf8"));
const indexPath = path.join(dir, "materiais-index.json");
const indexDoc = fs.existsSync(indexPath) ? JSON.parse(fs.readFileSync(indexPath, "utf8")) : null;

const porConceito = new Map();
for (const c of conceitosDoc.conceitos) porConceito.set(c.conceptId, { titulo: c.titulo, central: [], secundario: [], distrator: [], prerequisito: [] });

for (const v of vinculosDoc.vinculos) {
  for (const ref of v.conceptRefs) {
    const entry = porConceito.get(ref.conceptId);
    if (entry) entry[ref.papel].push(v.qId);
  }
}

const materiaisPorConceito = new Map();
if (indexDoc) {
  for (const m of indexDoc.materials) {
    for (const conceptId of Object.keys(m.concepts)) {
      if (!materiaisPorConceito.has(conceptId)) materiaisPorConceito.set(conceptId, []);
      materiaisPorConceito.get(conceptId).push(m.materialId);
    }
  }
}

const linhas = [
  "# Relatório de conceitos — piloto Tumores do SNC",
  "",
  "Gerado por `node relatorio-conceitos.js`. Não editar manualmente — descartável, reproduza a qualquer momento.",
  "",
  `- Conceitos: **${conceitosDoc.conceitos.length}**`,
  `- Vínculos (registros qId): **${vinculosDoc.vinculos.length}**`,
  `- Materiais indexados: **${indexDoc ? indexDoc.materials.length : 0}**${indexDoc ? "" : " (materiais-index.json não encontrado — rode gerar-materiais-index.js)"}`,
  ""
];

const orfaosConceito = [...porConceito.entries()].filter(([, v]) => v.central.length === 0);
const semMaterial = [...porConceito.keys()].filter(id => !materiaisPorConceito.has(id));

linhas.push("## Conceitos órfãos (sem questão central)");
linhas.push(orfaosConceito.length ? orfaosConceito.map(([id]) => `- ${id}`).join("\n") : "_nenhum_");
linhas.push("");
linhas.push("## Conceitos sem material associado");
linhas.push(semMaterial.length ? semMaterial.map(id => `- ${id}`).join("\n") : "_nenhum_");
linhas.push("");
linhas.push("## Por conceito");
linhas.push("");
linhas.push("| conceptId | título | central | secundário | distrator | pré-requisito | materiais |");
linhas.push("|---|---|---|---|---|---|---|");
for (const [id, v] of porConceito) {
  const mats = (materiaisPorConceito.get(id) || []).join(", ") || "—";
  linhas.push(`| ${id} | ${v.titulo} | ${v.central.length} | ${v.secundario.length} | ${v.distrator.length} | ${v.prerequisito.length} | ${mats} |`);
}
linhas.push("");

const totalDistractorRefs = vinculosDoc.vinculos.reduce((n, v) => n + Object.keys(v.distractorConceptRefs || {}).length, 0);
linhas.push(`## Fundação da Etapa 7 (distractorConceptRefs)`);
linhas.push(`- Questões com \`distractorConceptRefs\` preenchido: **${vinculosDoc.vinculos.filter(v => v.distractorConceptRefs).length}**`);
linhas.push(`- Total de alternativas anotadas: **${totalDistractorRefs}**`);
linhas.push(`- Cobertura: parcial e deliberada (fundação, não cobertura completa das 70 questões).`);
linhas.push("");

fs.writeFileSync(path.join(dir, "RELATORIO-CONCEITOS.md"), linhas.join("\n") + "\n", "utf8");
console.log(`RELATORIO-CONCEITOS.md gerado: ${conceitosDoc.conceitos.length} conceitos, ${orfaosConceito.length} órfãos, ${semMaterial.length} sem material.`);
