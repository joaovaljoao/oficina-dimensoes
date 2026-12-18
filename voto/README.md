# Protótipo: login ORCID e voto anônimo de revistas (v1)

Prova de conceito para a Oficina de Dimensões (18/12/2026). Mostra que dá para fazer
os três passos da ideia sem servidor nenhum, numa página estática que cabe no GitHub Pages.
**Não é produção**: os dados de elegibilidade são fictícios e os votos ficam no navegador.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | A página: login, elegibilidade, voto, resultados e a "urna" visível |
| `config_v1.js` | Client ID do ORCID, sandbox ou produção, N mínimo, dimensões avaliadas |
| `elegibilidade_demo_v1.js` | Extrato fictício ORCID → revistas (substituível pelo extrato real) |

## Como abrir

1. **Só simulação** (funciona já): na raiz do repositório, rode `python3 -m http.server 8000` e acesse
   `http://localhost:8000/voto/` (ou abra `voto/index.html` direto no navegador). Use o "modo simulação"
   com os ORCIDs de exemplo listados na página.
2. **Login ORCID de verdade**:
   - Crie as credenciais da API pública em <https://orcid.org/developer-tools>
     (para testes, no sandbox: <https://sandbox.orcid.org/developer-tools>, com uma conta de sandbox).
   - Cadastre como Redirect URI o endereço exato da página (por exemplo, a pasta no GitHub Pages).
   - Cole o Client ID em `config_v1.js` e escolha `sandbox` ou `producao`.
   - Para testar com o seu ORCID real, coloque-o em `ORCIDS_EXTRA_DEMO`.

## Como funciona

1. **Login**: OpenID Connect no fluxo implícito (`response_type=token`, `scope=openid`). O ORCID
   permite esse fluxo só para autenticação, que é o que precisamos, e ele roda inteiro no navegador,
   sem segredo de cliente. A página confere `state`, `nonce`, `aud`, `iss` e `exp` do `id_token` e tenta
   verificar a assinatura com a chave pública do ORCID (`/oauth/jwks`). Guarda só o ORCID; nome e token
   são descartados. Fonte: [documentação OpenID Connect do ORCID](https://github.com/ORCID/ORCID-Source/blob/main/orcid-web/ORCID_AUTH_WITH_OPENID_CONNECT.md).
2. **Elegibilidade**: ORCID → revistas com work com DOI **na base da Oficina** (OpenAlex), não no registro do ORCID. O extrato real é gerado fora deste repositório.
3. **Voto**: guardado sob `HMAC-SHA256(segredo, ORCID|revista)`. Mesma pessoa e mesma revista geram
   a mesma chave, então há um voto por pessoa e revista (votar de novo substitui). Data só como dia.
   Resultado só aparece com ≥ N votos (N = 3 na demo).

Testado em Chrome headless: simulação com 4 ORCIDs, voto repetido substituído, limiar N, ORCID não
elegível, dígito verificador inválido, URL de autorização do ORCID, retorno com token, `state` errado
e login recusado. O login real contra o ORCID **não** foi testado (precisa do Client ID).

## O que fica de fora (e por que a demo não é segura)

| Ponto | Na demo | Na produção |
|---|---|---|
| Verificação do token | No navegador; qualquer pessoa pode forjar um login editando a página | Servidor verifica a assinatura do `id_token` (obrigatório) |
| Segredo do HMAC | No `localStorage`, legível | Só no servidor (variável secreta) |
| Urna | No `localStorage` de cada navegador | Banco no servidor (ex.: Cloudflare Worker + D1, ou Supabase) |
| Extrato de elegibilidade | Arquivo público fictício | Tabela no servidor; a página não precisa ver a lista inteira |
| Abuso | Nenhum controle | Limite de taxa, registro de tentativas sem ORCID |

**Anonimato real é limitado.** O HMAC com segredo é **pseudonimização**, não anonimização: quem tem o
segredo (a equipe da plataforma) consegue recalcular a chave de cada ORCID elegível e saber quem votou
o quê. A revista não consegue. Pela LGPD (ver art. 5º, III, art. 12 e art. 13, §4º), dado pseudonimizado continua
sendo dado pessoal. Formas de reduzir isso, todas mais complexas:
- descartar o segredo ao fim de cada rodada de avaliação (os votos antigos ficam sem vínculo, mas não dá mais para impedir voto duplo entre rodadas);
- assinaturas cegas ou tokens tipo Privacy Pass, em que o servidor atesta a elegibilidade sem ver o voto.

**Outros riscos de reidentificação**: revistas pequenas (com poucos autores elegíveis, até N votos
identificam), horário do voto (por isso só o dia), e texto livre (ficou de fora de propósito).

**LGPD, para a versão real**: base legal (provavelmente consentimento ou legítimo interesse para pesquisa),
aviso de privacidade, finalidade, prazo de retenção, canal para o titular, e o projeto pode precisar
passar pelo comitê de ética, já que é coleta de opinião de pesquisadores. Isso não foi verificado.

## Caminho mínimo para produção

Uma função serverless (Cloudflare Worker, plano gratuito) com três rotas: recebe o `id_token`, verifica
a assinatura com o JWKS do ORCID, consulta a elegibilidade numa tabela (D1 ou KV, carregada do extrato
do BigQuery), calcula o HMAC com o segredo e grava o voto; e uma rota pública que devolve só os agregados
com ≥ N votos. A página continua estática no GitHub Pages.

## Decisões registradas

- Elegibilidade pela nossa base (OpenAlex/multiobs), não pelo ORCID (João, 18/12/2026).
- Anonimato via HMAC(ORCID + revista) com segredo no servidor (João, 18/12/2026).
- Protótipo sem servidor, só para mostrar que é possível (João, 18/12/2026).
- Escolhas desta v1, a revisar: 4 dimensões em escala 1–5 (rótulos provisórios), N = 3, voto repetido
  substitui o anterior, sem campo de texto livre, data guardada só como dia.
