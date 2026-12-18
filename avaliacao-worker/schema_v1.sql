-- Esquema do banco D1 da avaliação de revistas pela comunidade (v1)
-- Aplicar com: wrangler d1 execute oficina-avaliacao --remote --file=schema_v1.sql

-- Quem pode avaliar: todo ORCID com pelo menos um DOI na nossa base.
-- orcid_hmac = 32 primeiros hex de HMAC(HMAC_SECRET, "elig|" + ORCID); o ORCID em claro não fica no banco.
CREATE TABLE IF NOT EXISTS elegibilidade (
  orcid_hmac TEXT PRIMARY KEY
) WITHOUT ROWID;

-- Revistas que podem ser avaliadas: as da Oficina (dados/revistas.json), pelo ISSN-L
CREATE TABLE IF NOT EXISTS revistas (
  revista TEXT PRIMARY KEY,   -- ISSN-L
  nome    TEXT NOT NULL
) WITHOUT ROWID;

-- Avaliações. chave = HMAC(HMAC_SECRET, "voto|" + ORCID + "|" + revista): uma por pessoa e revista.
-- respostas = JSON com os itens (o item V guarda o vínculo com a revista). mes = AAAA-MM.
-- Sem nome, IP, horário ou ORCID.
CREATE TABLE IF NOT EXISTS votos (
  chave       TEXT PRIMARY KEY,
  revista     TEXT NOT NULL,
  respostas   TEXT NOT NULL,
  mes         TEXT NOT NULL,
  versao_form TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS votos_revista ON votos (revista);
