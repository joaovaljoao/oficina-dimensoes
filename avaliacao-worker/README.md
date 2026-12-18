# Avaliação de revistas pela comunidade: Worker (v1)

Servidor mínimo da avaliação de revistas: um Cloudflare Worker com banco D1, no plano gratuito.
A página fica em `../avaliacao/` e continua estática no GitHub Pages.

**Regra de elegibilidade:** pode avaliar qualquer revista da Oficina quem tem ORCID com pelo menos
um trabalho com DOI na nossa base. O vínculo com a revista (autor aceito, autor rejeitado,
parecerista, leitor, equipe editorial) é a primeira pergunta e decide quais itens aparecem.
Avaliações da equipe editorial não entram nos resultados.

## Arquivos

| Arquivo | O que é |
|---|---|
| `src/worker_v1.js` | Rotas de login ORCID, elegibilidade, voto e resultados |
| `src/formulario_v1.js` | Itens do formulário e validação (fonte única para Worker e página) |
| `schema_v1.sql` | Tabelas do D1 |
| `gerar_revistas_v1.py` | Gera o SQL das revistas a partir de `dados/revistas.json` |
| `wrangler.toml` | Configuração (preencher Client ID, URLs e id do banco) |

A carga de elegibilidade (ORCIDs com DOI) é gerada fora deste repositório.

## O que é guardado

- `elegibilidade`: só os 32 primeiros hex de HMAC(segredo, "elig|" + ORCID).
- `votos`: chave HMAC(segredo, "voto|" + ORCID + "|" + revista), ISSN-L, respostas em JSON, mês.
- Nada de ORCID em claro, nome, IP ou horário. O token do ORCID é descartado no login.
- A sessão é cifrada (AES-GCM) e vale 30 minutos.

Quem tem o segredo do HMAC consegue recalcular a chave de um ORCID conhecido: o dado é
pseudonimizado, não anônimo. A revista não tem o segredo.

## Publicar (uma vez)

```bash
cd avaliacao-worker
npx wrangler login
npx wrangler d1 create oficina-avaliacao          # copie o database_id para o wrangler.toml
npx wrangler d1 execute oficina-avaliacao --remote --file=schema_v1.sql
python3 gerar_revistas_v1.py ../dados/revistas.json revistas_carga.sql
npx wrangler d1 execute oficina-avaliacao --remote --file=revistas_carga.sql
# segredos: gere valores longos e aleatórios e guarde-os num gerenciador de senhas
openssl rand -hex 32   # use um valor diferente para HMAC_SECRET e SESSAO_SECRET
npx wrangler secret put HMAC_SECRET
npx wrangler secret put SESSAO_SECRET
npx wrangler secret put ORCID_CLIENT_SECRET
npx wrangler deploy                                # mostra o endereço do Worker
```

Depois do deploy: cadastre `https://<endereço do Worker>/callback` como Redirect URI no ORCID,
confira `CALLBACK_URL` no `wrangler.toml` e `WORKER_URL` em `../avaliacao/config_avaliacao_v1.js`.

Atenção: se o `HMAC_SECRET` mudar, todas as chaves mudam, e a elegibilidade precisa ser recarregada.

## Testado

Teste local de ponta a ponta (`wrangler dev`, D1 local, ORCID simulado, Chrome): login, sessão cifrada,
elegibilidade sim e não, itens por vínculo, voto, revoto (substitui), apagar, limiar N, exclusão da
equipe editorial dos resultados, validação no servidor (item fora do vínculo, nota fora da escala,
revista desconhecida, sem consentimento, sem sessão, sessão forjada). O login contra o ORCID real
ainda não foi testado.

## Fora desta versão

Limite de requisições por IP, proteção contra contas ORCID criadas só para votar (a exigência de DOI
na base reduz isso), anonimização forte (assinaturas cegas) e auditoria externa.
