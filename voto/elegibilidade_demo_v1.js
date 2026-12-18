// =====================================================================
// Extrato de elegibilidade — DADOS FICTÍCIOS para a demonstração (v1)
// =====================================================================
// Na versão real, este mapa sai da nossa base (OpenAlex no multiobs/BigQuery),
// por uma consulta mantida fora deste repositório: para cada ORCID, as revistas
// (sources) em que há pelo menos um work com DOI de autoria vinculada a ele.
// A regra de elegibilidade é decidida pela NOSSA base, não pelo registro do
// ORCID (decisão de João, 18/12/2026).
//
// ORCIDs usados aqui:
//   - 0000-0002-1825-0097 = Josiah Carberry, pessoa fictícia oficial do ORCID
//     para testes (existe no orcid.org e no sandbox).
//   - 0000-0000-0000-00xx = números fora das faixas atribuídas pelo ORCID,
//     com dígito verificador válido; servem só para o modo simulação.
// Revistas: nomes genéricos inventados (R1..R4), sem relação com revistas reais.
// =====================================================================

window.ELEGIBILIDADE_DEMO = {
  fonte: "fictícia (demonstração)",
  gerado_em: "2026-12-18",
  revistas: {
    R1: { nome: "Revista Exemplo de Ciência da Informação" },
    R2: { nome: "Journal of Example Metrics" },
    R3: { nome: "Cadernos Fictícios de Comunicação Científica" },
    R4: { nome: "Revista Demonstrativa de Avaliação" }
  },
  // ORCID -> lista de revistas em que a pessoa publicou (com DOI) na base
  orcid_revistas: {
    "0000-0002-1825-0097": ["R1", "R2"],
    "0000-0000-0000-001X": ["R1", "R3"],
    "0000-0000-0000-0028": ["R1"],
    "0000-0000-0000-0036": ["R1", "R2", "R4"],
    "0000-0000-0000-0044": []          // tem ORCID mas não publicou: não elegível
  }
};
