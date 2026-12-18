# Avaliação de revistas pela comunidade: Worker v2 (elegibilidade no BigQuery)

A v2 tira a elegibilidade do D1. No login, o Worker faz **uma** consulta ao BigQuery numa tabela
ORCID → revista clusterizada pelo HMAC do ORCID. O D1 fica só com revistas e votos.
A página (`../avaliacao/`) é a mesma da v1: a API é compatível.

| Arquivo | O que é |
|---|---|
| `src/worker_v2.js` | Worker v2 (login, elegibilidade via BigQuery, voto, resultados) |
| `src/bigquery_v2.js` | Conta de serviço do Google (JWT RS256) e consulta parametrizada, sem bibliotecas |
| `schema_v2.sql` | Tabelas do D1 (revistas, votos com `autor_verificado`) |
| `wrangler_v2.toml` | Configuração; use `--config wrangler_v2.toml` em todos os comandos |

A consulta que cria a tabela no BigQuery fica fora deste repositório.

## O que muda

- **Sem limite de 500 MB:** a base de ORCIDs fica no BigQuery.
- **Autor verificado:** quando a pessoa se declara autora e a base mostra que ela publicou na revista,
  o voto recebe `autor_verificado = 1`. Os resultados trazem `n_autor_verificado`.
- **Custo:** o BigQuery cobra no mínimo 10 MB por consulta; com o cluster, a busca lê pouco mais.
  O 1 TB gratuito mensal cobre dezenas de milhares de logins. Latência de 1 a 2 segundos no login.

## Privacidade

- O BigQuery recebe só HMAC(ELEG_SECRET, "elig|" + ORCID); o histórico de jobs não mostra ORCIDs.
- `ELEG_SECRET` (elegibilidade) e `HMAC_SECRET` (votos) são chaves diferentes. Quem administra o
  projeto do BigQuery pode ler a tabela do segredo de elegibilidade e saber quem fez login, mas não
  consegue ligar ninguém a um voto.
- A conta de serviço lê só a tabela de elegibilidade, não a do segredo.

## Testado

Teste local com `wrangler dev`, D1 local, ORCID simulado e Google/BigQuery simulados (a tabela simulada
usa a mesma construção de HMAC do SQL): elegível com revistas, elegível sem revista de periódico,
não elegível, selo de autor verificado só na revista certa, resultados com `n_autor_verificado`,
nenhum ORCID em claro nas consultas ao BigQuery. Não testado: Google e BigQuery reais, ORCID real.
