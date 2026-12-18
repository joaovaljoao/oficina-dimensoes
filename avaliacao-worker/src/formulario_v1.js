// =====================================================================
// Formulário de avaliação de revistas pela comunidade — versão v1
// Fonte única: o Worker valida as respostas com esta lista e a página
// monta o formulário a partir dela (GET /api/formulario).
//
// Regra de elegibilidade (João, 18/12/2026): pode avaliar QUALQUER revista
// quem tem um ORCID com pelo menos um DOI na nossa base. Por isso o
// primeiro item pergunta o vínculo com a revista, e os itens seguintes
// só aparecem para os vínculos a que se aplicam (campo "para").
//
// Fundamentação dos itens: documento "Avaliação de revistas pela
// comunidade: formulário e arquitetura" (Huisman e Smits 2017;
// Grudniewicz et al. 2019; Wouters et al. 2019; Wilhite e Fong 2012).
// Tipos: "escala" (1–5, com opção extra opcional) e "opcoes".
// =====================================================================

// Vínculos possíveis com a revista avaliada
export const VINCULOS = {
  aceito:    "Publiquei nela (artigo aceito)",
  rejeitado: "Submeti e fui rejeitado(a)",
  parecer:   "Fui parecerista dela",
  leitor:    "Leio ou cito, sem submeter",
  equipe:    "Faço ou fiz parte da equipe editorial"
};
const AUTORES = ["aceito", "rejeitado"];
const TODOS = ["aceito", "rejeitado", "parecer", "leitor"];

export const FORMULARIO = {
  versao: "v1",
  consentimento: [
    "Esta avaliação faz parte da pesquisa de doutorado \"Avaliação multidimensional de periódicos científicos\" (PPGCInf/UnB).",
    "Você entrou com o ORCID apenas para conferirmos que tem ao menos um trabalho com DOI na nossa base. O ORCID não é gravado: o voto fica guardado sob um código (HMAC) calculado a partir do ORCID e da revista.",
    "Atenção: quem administra a plataforma tem a chave desse código e conseguiria, em tese, recalculá-lo. A revista não tem essa chave. Por isso o dado é pseudonimizado, não anônimo.",
    "Guardamos só as respostas e o mês do voto. Não guardamos nome, IP nem horário. Resultados só aparecem para revistas com pelo menos 5 avaliações, e só como médias e proporções.",
    "Avaliações de quem faz ou fez parte da equipe editorial são guardadas à parte e não entram nos resultados.",
    "Você pode ver, refazer ou apagar a sua avaliação a qualquer momento, entrando de novo com o ORCID."
  ],
  vinculos: VINCULOS,
  // vínculos cujas respostas não entram nos resultados públicos (conflito de interesse)
  vinculos_fora_resultado: ["equipe"],
  blocos: [
    { id: "A", titulo: "Seu vínculo com a revista" },
    { id: "B", titulo: "Processo editorial", nota: "Pense na sua submissão mais recente a esta revista." },
    { id: "C", titulo: "Transparência e práticas" },
    { id: "D", titulo: "Avaliação geral" }
  ],
  itens: [
    { id: "V",  bloco: "A", tipo: "opcoes", pergunta: "Qual é o seu vínculo com esta revista?",
      opcoes: Object.keys(VINCULOS), rotulos: VINCULOS, para: "todos" },
    { id: "A1", bloco: "A", tipo: "opcoes", pergunta: "Ano do contato mais recente com a revista (submissão ou parecer)",
      opcoes: ["até 2021", "2022–2023", "2024–2025", "2026"], para: [...AUTORES, "parecer"] },
    { id: "B1", bloco: "B", tipo: "opcoes", pergunta: "Tempo até a primeira decisão",
      opcoes: ["menos de 1 mês", "1 a 3 meses", "3 a 6 meses", "mais de 6 meses"], para: AUTORES },
    { id: "B2", bloco: "B", tipo: "opcoes", pergunta: "Número de pareceres recebidos",
      opcoes: ["0", "1", "2", "3 ou mais"], para: AUTORES },
    { id: "B3", bloco: "B", tipo: "escala", pergunta: "Qualidade técnica dos pareceres",
      extra: "não se aplica", para: AUTORES },
    { id: "B4", bloco: "B", tipo: "escala", pergunta: "Os pareceres ajudaram a melhorar o texto",
      extra: "não se aplica", para: AUTORES },
    { id: "B5", bloco: "B", tipo: "escala", pergunta: "Clareza e cordialidade da comunicação com editor(a) e secretaria",
      para: [...AUTORES, "parecer"] },
    { id: "B6", bloco: "B", tipo: "opcoes", pergunta: "Modalidade de revisão",
      opcoes: ["simples-anônima", "duplo-anônima", "aberta", "não sei"], para: [...AUTORES, "parecer"] },
    { id: "C1", bloco: "C", tipo: "opcoes", pergunta: "As taxas cobradas foram as informadas no site da revista?",
      opcoes: ["sim", "não", "não houve taxa", "não sei"], para: ["aceito"] },
    { id: "C2", bloco: "C", tipo: "opcoes", pergunta: "Você recebeu da revista convites insistentes e não solicitados para submeter?",
      opcoes: ["sim", "não"], para: TODOS },
    { id: "C3", bloco: "C", tipo: "opcoes", pergunta: "Houve pedido para citar a revista ou trabalhos dos editores sem relação com o texto?",
      opcoes: ["sim", "não", "não sei"], para: [...AUTORES, "parecer"] },
    { id: "C4", bloco: "C", tipo: "escala", pergunta: "Prazos e critérios divulgados no site foram cumpridos",
      extra: "não sei", para: [...AUTORES, "parecer"] },
    { id: "C5", bloco: "C", tipo: "escala", pergunta: "O manuscrito foi tratado com equidade, independentemente de país, instituição ou idioma",
      extra: "prefiro não responder", para: AUTORES, provisorio: true },
    { id: "D1", bloco: "D", tipo: "escala", pergunta: "Nota geral para a revista, pela sua experiência", para: "todos" },
    { id: "D2", bloco: "D", tipo: "opcoes", pergunta: "Você recomendaria esta revista a um(a) colega da área?",
      opcoes: ["sim", "talvez", "não"], para: "todos", provisorio: true }
  ],
  escala: { min: 1, max: 5, rotulos: { 1: "muito ruim", 5: "muito bom" } }
};

// O item se aplica a quem tem este vínculo?
export const aplica = (it, vinculo) => it.para === "todos" || it.para.includes(vinculo);

// Confere as respostas. Devolve a lista de erros (vazia = ok).
// Itens que se aplicam ao vínculo são obrigatórios; os que não se aplicam devem vir ausentes.
export function validarRespostas(r) {
  const erros = [];
  if (!r || typeof r !== "object" || Array.isArray(r)) return ["respostas ausentes"];
  const vinculo = r.V;
  if (!(vinculo in VINCULOS)) return ["V: vínculo inválido"];
  const ids = new Set(FORMULARIO.itens.map(i => i.id));
  for (const k of Object.keys(r)) if (!ids.has(k)) erros.push(`item desconhecido: ${k}`);
  for (const it of FORMULARIO.itens) {
    const v = r[it.id];
    if (!aplica(it, vinculo)) {
      if (v !== undefined) erros.push(`${it.id}: não se aplica a este vínculo`);
      continue;
    }
    if (it.tipo === "escala") {
      const ok = (Number.isInteger(v) && v >= FORMULARIO.escala.min && v <= FORMULARIO.escala.max)
              || (it.extra && v === it.extra);
      if (!ok) erros.push(`${it.id}: valor inválido`);
    } else if (!it.opcoes.includes(v)) {
      erros.push(`${it.id}: valor inválido`);
    }
  }
  return erros;
}
