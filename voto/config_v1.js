// =====================================================================
// Configuração do protótipo de voto anônimo com login ORCID (v1)
// Oficina de Dimensões — prova de conceito, NÃO é produção.
// =====================================================================
// Para usar o login ORCID de verdade:
//   1. Registre um cliente da API pública do ORCID (gratuito) em
//      https://orcid.org/developer-tools  (ou no sandbox:
//      https://sandbox.orcid.org/developer-tools, com conta de sandbox).
//   2. Cadastre como "Redirect URI" o endereço exato onde esta página
//      fica publicada (ex.: https://SEU-USUARIO.github.io/oficina-dimensoes/voto/).
//   3. Cole o Client ID abaixo (ele é público por natureza; não há segredo aqui).
// Sem Client ID, a página funciona só em "modo simulação" (digita-se um ORCID).
// =====================================================================

window.CONFIG_VOTO = {
  // Client ID do ORCID, no formato "APP-XXXXXXXXXXXXXXXX". Vazio = só simulação.
  ORCID_CLIENT_ID: "",

  // "sandbox" (testes, contas fictícias) ou "producao" (orcid.org real).
  ORCID_AMBIENTE: "sandbox",

  // Mínimo de votos para exibir o resultado de uma revista (proteção contra
  // reidentificação em revistas com poucos avaliadores). Na demo, 3.
  N_MINIMO: 3,

  // Permite testar com o SEU ORCID real: liste aqui ORCIDs extras e os ids das
  // revistas do extrato de demonstração em que eles "seriam" elegíveis.
  // Ex.: { "0000-0001-2345-6789": ["R1", "R3"] }
  ORCIDS_EXTRA_DEMO: {},

  // Dimensões avaliadas (escala 1 a 5). Rótulos provisórios, a discutir.
  DIMENSOES: [
    { id: "revisao",      rotulo: "Qualidade da revisão por pares" },
    { id: "prazo",        rotulo: "Cumprimento de prazos (submissão → decisão)" },
    { id: "transparencia",rotulo: "Transparência das políticas editoriais" },
    { id: "comunicacao",  rotulo: "Comunicação com autores(as)" }
  ]
};
