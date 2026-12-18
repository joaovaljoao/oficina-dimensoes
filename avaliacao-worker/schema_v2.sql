-- Esquema do banco D1 da avaliação de revistas (v2)
-- Na v2 a elegibilidade fica no BigQuery; o D1 guarda só revistas e votos.
-- Aplicar num banco novo: wrangler d1 execute oficina-avaliacao --remote --file=schema_v2.sql

-- Revistas que podem ser avaliadas: as da Oficina (dados/revistas.json), pelo ISSN-L
CREATE TABLE IF NOT EXISTS revistas (
  revista TEXT PRIMARY KEY,   -- ISSN-L
  nome    TEXT NOT NULL
) WITHOUT ROWID;

-- Avaliações. chave = HMAC(HMAC_SECRET, "voto|" + ORCID + "|" + revista): uma por pessoa e revista.
-- respostas = JSON (o item V guarda o vínculo). mes = AAAA-MM.
-- autor_verificado = 1 quando a pessoa se declarou autora e a base confirma que publicou na revista.
CREATE TABLE IF NOT EXISTS votos (
  chave            TEXT PRIMARY KEY,
  revista          TEXT NOT NULL,
  respostas        TEXT NOT NULL,
  mes              TEXT NOT NULL,
  versao_form      TEXT NOT NULL,
  autor_verificado INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS votos_revista ON votos (revista);
