import fs from "node:fs";

const bankPath = new URL("../_banco/banco-questoes.json", import.meta.url);
const correctionsPath = new URL("../_banco/correcoes.json", import.meta.url);
const bank = JSON.parse(fs.readFileSync(bankPath, "utf8"));
const corrections = JSON.parse(fs.readFileSync(correctionsPath, "utf8"));

const commonMeta = {
  origem: "Fotografia de slide da palestra Tumores do Sistema Nervoso Central, Prof. Dr. Carlos Alexandre Martins Zicarelli, LANCCILO/PUCPR.",
  autorOuInstituicao: "Carlos Alexandre Martins Zicarelli; LANCCILO/PUCPR",
  licenca: null,
  url: null,
  modificacoes: ["Conversão do arquivo HEIC original para JPEG ou recorte do mesmo slide já usado no material didático"],
  privacidadeVerificada: true,
  statusDireitos: "pendente_verificacao",
  observacoes: "Uso educacional interno. A fotografia do slide não contém identificadores de paciente; a autoria/licença da imagem técnica incorporada ao slide não foi confirmada de forma independente."
};

const updates = {
  "tumores-snc-01": {
    pergunta: "O infográfico abaixo resume a incidência média anual de tumores cerebrais primários nos Estados Unidos. Qual alternativa reproduz corretamente a taxa geral e a distribuição entre tumores malignos e não malignos?",
    imagem: "imagens/neurologia/tumores-snc/epidemiologia-incidencia.jpg",
    imagemLegenda: "Infográfico de epidemiologia dos tumores cerebrais primários.",
    tipo: "infografico_de_aula"
  },
  "tumores-snc-22": {
    pergunta: "Observe a ilustração abaixo sobre células e estruturas do sistema nervoso central. Quais são os cinco elementos identificados?",
    imagem: "imagens/neurologia/tumores-snc/histologia-celulas-snc.jpg",
    imagemLegenda: "Ilustração didática das células do sistema nervoso central e de sua relação com um capilar.",
    tipo: "ilustracao_didatica_fotografada"
  },
  "tumores-snc-23": {
    pergunta: "Na ilustração abaixo, qual célula estabelece contato com neurônios e com o capilar, participando da unidade neurovascular?",
    imagem: "imagens/neurologia/tumores-snc/histologia-celulas-snc.jpg",
    imagemLegenda: "Ilustração didática das células do sistema nervoso central e de sua relação com um capilar.",
    tipo: "ilustracao_didatica_fotografada"
  },
  "tumores-snc-31": {
    pergunta: "Um menino de 10 anos apresenta cefaleia progressiva há 2 meses, vômitos matinais, ataxia de tronco e papiledema bilateral. A ressonância magnética abaixo mostra uma lesão cística cerebelar com nódulo mural de realce exuberante. Qual é o diagnóstico mais provável?",
    imagem: "imagens/neurologia/tumores-snc/rm-astrocitoma-pilocitico.jpg",
    imagemLegenda: "Ressonância magnética em cortes axiais e sagitais: lesão cística cerebelar com componente nodular.",
    tipo: "imagem_clinica_real"
  },
  "tumores-snc-43": {
    pergunta: "Na ilustração abaixo, a granulação aracnóidea atravessa a dura-máter e se projeta em um seio venoso. Qual é sua função na circulação do líquido cerebroespinhal?",
    imagem: "imagens/neurologia/tumores-snc/granulacao-aracnoidea.jpg",
    imagemLegenda: "Anatomia da dura-máter, do espaço subaracnóideo e de uma granulação aracnóidea junto ao seio venoso.",
    tipo: "ilustracao_didatica_fotografada"
  },
  "tumores-snc-45": {
    pergunta: "A ressonância magnética abaixo mostra uma lesão extra-axial parassagital. Qual conjunto de características radiológicas é típico de meningioma?",
    imagem: "imagens/neurologia/tumores-snc/rm-meningioma.jpg",
    imagemLegenda: "Ressonância magnética multiplanar de lesão extra-axial parassagital, com seta indicando sua interface com a dura-máter.",
    tipo: "imagem_clinica_real"
  },
  "tumores-snc-48": {
    pergunta: "Uma paciente de 48 anos apresenta sua primeira crise epiléptica tônico-clônica generalizada, sem déficit focal. A ressonância magnética abaixo mostra lesão extra-axial parafalcina, bem delimitada, com base dural larga, realce homogêneo exuberante e discreta cauda dural. Qual é o diagnóstico e a conduta mais adequados?",
    imagem: "imagens/neurologia/tumores-snc/rm-meningioma.jpg",
    imagemLegenda: "Ressonância magnética multiplanar de lesão extra-axial parassagital, com seta indicando sua interface com a dura-máter.",
    tipo: "imagem_clinica_real"
  },
  "tumores-snc-52": {
    pergunta: "A fotomicrografia abaixo mostra os dois padrões histológicos clássicos de um schwannoma vestibular. Como as células de Schwann neoplásicas se organizam nesses padrões?",
    imagem: "imagens/neurologia/tumores-snc/histologia-schwannoma.jpg",
    imagemLegenda: "Fotomicrografia em hematoxilina-eosina com duas áreas de celularidade e organização distintas.",
    tipo: "fotomicrografia_real"
  },
  "tumores-snc-61": {
    pergunta: "A campimetria abaixo mostra perda temporal bilateral, e a ressonância magnética demonstra uma lesão selar próxima ao quiasma óptico. Qual mecanismo fisiopatológico e qual grupo tumoral melhor explicam esse conjunto?",
    imagem: "imagens/neurologia/tumores-snc/campimetria-regiao-selar.jpg",
    imagemLegenda: "Campimetria dos dois olhos, correlação anatômica com o quiasma óptico e ressonância magnética coronal da região selar.",
    tipo: "painel_clinico_misto"
  },
  "tumores-snc-64": {
    pergunta: "A ressonância magnética abaixo mostra uma massa sólida de linha média na fossa posterior, originada no teto do quarto ventrículo, padrão típico do meduloblastoma. A origem no teto ajuda a diferenciá-lo de qual tumor, que costuma surgir do assoalho do quarto ventrículo?",
    imagem: "imagens/neurologia/tumores-snc/rm-meduloblastoma.jpg",
    imagemLegenda: "Ressonância magnética em cortes sagitais e axiais: massa sólida de linha média na fossa posterior.",
    tipo: "imagem_clinica_real"
  },
  "tumores-snc-70": {
    pergunta: "A ressonância magnética abaixo mostra, em um adulto, uma lesão intra-axial infiltrativa com necrose central, realce em anel espesso e edema perilesional importante. Qual é a hipótese diagnóstica mais provável?",
    imagem: "imagens/neurologia/tumores-snc/rm-gliomas-glioblastoma.jpg",
    imagemLegenda: "Ressonâncias magnéticas axiais de gliomas infiltrativos; o painel da direita mostra uma lesão heterogênea com necrose central e edema.",
    tipo: "imagem_clinica_real"
  }
};

for (const [id, update] of Object.entries(updates)) {
  const question = bank.questoes.find(item => item.id === id);
  if (!question) throw new Error(`Questão ausente: ${id}`);
  const { tipo, ...fields } = update;
  Object.assign(question, fields, {
    imagemMeta: { ...commonMeta, tipo },
    versaoEditorial: (question.versaoEditorial || 1) + 1,
    estadoEditorial: "em_revisao"
  });
  question.proveniencia = {
    ...(question.proveniencia || {}),
    usoDeIA: "curadoria_editorial_e_integracao_de_imagem",
    finalidadesDaIA: Array.from(new Set([...(question.proveniencia?.finalidadesDaIA || []), "integracao_de_imagem", "autossuficiencia_do_enunciado"])),
    validacaoHumanaDocumentada: false
  };
  corrections.corrections.push({
    data: "2026-09-01",
    tipo: "melhoria_item",
    camposAlterados: ["pergunta", "imagem", "imagemLegenda", "imagemMeta", "versaoEditorial", "estadoEditorial"],
    motivo: "Inclusão da imagem necessária à compreensão do item e reescrita do enunciado para torná-lo autossuficiente, sem depender de referência externa ao 'material'. Imagem proveniente da palestra-fonte; direitos autorais permanecem pendentes de verificação.",
    referencias: question.referencias || [],
    usoDeIA: "curadoria_editorial_e_integracao_de_imagem_sem_validacao_humana",
    questaoId: id
  });
}

fs.writeFileSync(bankPath, `${JSON.stringify(bank, null, 2)}\n`);
fs.writeFileSync(correctionsPath, `${JSON.stringify(corrections, null, 2)}\n`);
