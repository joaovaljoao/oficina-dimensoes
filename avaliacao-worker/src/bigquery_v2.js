// =====================================================================
// Acesso mínimo ao BigQuery a partir do Worker (v2), sem bibliotecas.
// Autentica com uma conta de serviço do Google (chave JSON guardada como
// segredo GCP_SA_KEY), troca um JWT assinado (RS256) por um token de acesso
// e roda consultas parametrizadas pela API REST (jobs.query).
//
// Permissões mínimas da conta de serviço:
//   - BigQuery Job User no projeto que paga a consulta (GCP_PROJETO)
//   - BigQuery Data Viewer só na tabela/dataset de elegibilidade
// =====================================================================

const enc = new TextEncoder();
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlTexto = (s) => b64url(enc.encode(s));

// Token em cache enquanto o isolate do Worker estiver vivo (evita um login por requisição)
let cache = { token: null, exp: 0 };

async function tokenDeAcesso(env) {
  if (cache.token && cache.exp > Date.now() + 60e3) return cache.token;
  const sa = JSON.parse(env.GCP_SA_KEY);
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64urlTexto(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const corpo = b64urlTexto(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/bigquery",
    aud: "https://oauth2.googleapis.com/token",
    iat: agora, exp: agora + 3600
  }));
  // chave privada PEM (PKCS#8) -> CryptoKey
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const chave = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const assinatura = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chave, enc.encode(`${cab}.${corpo}`));
  const r = await fetch(env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token", {   // URL trocável só para teste local
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${cab}.${corpo}.${b64url(assinatura)}`
    })
  });
  if (!r.ok) throw new Error(`Google OAuth: ${r.status}`);
  const d = await r.json();
  cache = { token: d.access_token, exp: Date.now() + d.expires_in * 1000 };
  return cache.token;
}

// Roda uma consulta com parâmetros nomeados do tipo STRING. Devolve as linhas como objetos.
// Os valores vão como parâmetros (nunca concatenados ao SQL).
export async function consultar(env, sql, params = {}) {
  const api = env.BQ_API_URL || "https://bigquery.googleapis.com/bigquery/v2";   // trocável só para teste local
  const r = await fetch(`${api}/projects/${env.GCP_PROJETO}/queries`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenDeAcesso(env)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: sql,
      useLegacySql: false,
      parameterMode: "NAMED",
      queryParameters: Object.entries(params).map(([name, value]) => ({
        name, parameterType: { type: "STRING" }, parameterValue: { value }
      })),
      timeoutMs: 15000,
      maxResults: 1000,
      useQueryCache: true
    })
  });
  if (!r.ok) throw new Error(`BigQuery: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  if (!d.jobComplete) throw new Error("BigQuery: consulta não terminou a tempo");
  const nomes = d.schema.fields.map(f => f.name);
  return (d.rows || []).map(row => Object.fromEntries(row.f.map((c, i) => [nomes[i], c.v])));
}
