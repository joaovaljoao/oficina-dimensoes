// =====================================================================
// Oficina de Dimensões — Worker da avaliação de revistas pela comunidade (v1)
// Cloudflare Worker + D1. Sem dependências externas: só Web Crypto e fetch.
//
// Rotas
//   GET    /login                 -> redireciona ao ORCID (fluxo por código, escopo /authenticate)
//   GET    /callback              -> troca o código pelo ORCID e devolve à página uma sessão cifrada
//   GET    /api/formulario        -> itens do formulário (público)
//   GET    /api/elegibilidade     -> diz se o ORCID tem DOI na base, logo se pode avaliar (precisa de sessão)
//   GET    /api/voto?revista=X    -> o próprio voto, para rever ou refazer (precisa de sessão)
//   POST   /api/voto              -> grava ou substitui o próprio voto (precisa de sessão)
//   DELETE /api/voto?revista=X    -> apaga o próprio voto (precisa de sessão)
//   GET    /api/resultados        -> agregados por revista, só com >= N_MINIMO votos (público)
//
// O que é guardado (D1)
//   elegibilidade(orcid_hmac)            orcid_hmac = HMAC(HMAC_SECRET, "elig|" + ORCID), 32 primeiros hex
//   revistas(revista, nome)              revista = ISSN-L, as revistas da Oficina
//   votos(chave, revista, respostas, mes, versao_form)
//                                        chave = HMAC(HMAC_SECRET, "voto|" + ORCID + "|" + revista)
//   O ORCID em claro nunca é gravado. Nome, IP e horário também não.
//
// Variáveis (wrangler.toml) e segredos (wrangler secret put):
//   ORCID_BASE, ORCID_CLIENT_ID, PAGINA_URL, ORIGEM_PERMITIDA, N_MINIMO
//   ORCID_CLIENT_SECRET, HMAC_SECRET, SESSAO_SECRET   (segredos)
// =====================================================================

import { FORMULARIO, validarRespostas } from "./formulario_v1.js";

const enc = new TextEncoder();
const dec = new TextDecoder();
const SESSAO_MINUTOS = 30;
const STATE_MINUTOS = 10;

// ---------- utilidades de codificação ----------
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64url = (s) => {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
};
const hex = (bytes) => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");

// ---------- HMAC e cifra ----------
async function chaveHmac(segredo) {
  return crypto.subtle.importKey("raw", enc.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function hmacHex(segredo, texto) {
  return hex(await crypto.subtle.sign("HMAC", await chaveHmac(segredo), enc.encode(texto)));
}
// Chave AES-GCM derivada do SESSAO_SECRET (SHA-256 do segredo), para cifrar a sessão
async function chaveAes(segredo) {
  const bruto = await crypto.subtle.digest("SHA-256", enc.encode("sessao|" + segredo));
  return crypto.subtle.importKey("raw", bruto, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function cifrar(segredo, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chaveAes(segredo), enc.encode(JSON.stringify(obj)));
  return b64url(iv) + "." + b64url(ct);
}
async function decifrar(segredo, token) {
  try {
    const [iv, ct] = String(token).split(".");
    const claro = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64url(iv) }, await chaveAes(segredo), deB64url(ct));
    return JSON.parse(dec.decode(claro));
  } catch { return null; }
}

// ---------- respostas HTTP ----------
function cors(env) {
  return {
    "Access-Control-Allow-Origin": env.ORIGEM_PERMITIDA,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin"
  };
}
const json = (env, dados, status = 200, extra = {}) => new Response(JSON.stringify(dados), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors(env), ...extra }
});
const erro = (env, status, mensagem) => json(env, { erro: mensagem }, status);

// ---------- sessão ----------
// A sessão é cifrada (AES-GCM): a página carrega o token, mas não consegue lê-lo nem forjá-lo.
async function lerSessao(req, env) {
  const m = (req.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/);
  if (!m) return null;
  const s = await decifrar(env.SESSAO_SECRET, m[1]);
  if (!s || s.tipo !== "sessao" || !s.orcid || s.exp < Date.now()) return null;
  return s;
}

// ---------- login com o ORCID ----------
async function login(env) {
  // state cifrado e com validade curta: protege contra respostas forjadas ao /callback
  const state = await cifrar(env.SESSAO_SECRET, { tipo: "state", exp: Date.now() + STATE_MINUTOS * 60e3 });
  const p = new URLSearchParams({
    client_id: env.ORCID_CLIENT_ID,
    response_type: "code",
    scope: "/authenticate",              // só autenticação: nada do registro ORCID é lido
    redirect_uri: urlCallback(env),
    state
  });
  return Response.redirect(`${env.ORCID_BASE}/oauth/authorize?${p}`, 302);
}
const urlCallback = (env) => env.CALLBACK_URL;

async function callback(req, env) {
  const u = new URL(req.url);
  const voltar = (frag) => Response.redirect(`${env.PAGINA_URL}#${new URLSearchParams(frag)}`, 302);
  if (u.searchParams.get("error")) return voltar({ erro: "login_recusado" });
  const st = await decifrar(env.SESSAO_SECRET, u.searchParams.get("state"));
  if (!st || st.tipo !== "state" || st.exp < Date.now()) return voltar({ erro: "state_invalido" });

  // Troca servidor-a-servidor: só o Worker conhece o segredo do cliente
  const r = await fetch(`${env.ORCID_BASE}/oauth/token`, {
    method: "POST",
    headers: { "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.ORCID_CLIENT_ID,
      client_secret: env.ORCID_CLIENT_SECRET,
      grant_type: "authorization_code",
      code: u.searchParams.get("code") || "",
      redirect_uri: urlCallback(env)
    })
  });
  if (!r.ok) return voltar({ erro: "troca_falhou" });
  const tok = await r.json();
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(tok.orcid || "")) return voltar({ erro: "orcid_ausente" });

  // O access_token do ORCID é descartado aqui; nome também. Fica só o ORCID, cifrado, por 30 min.
  const sessao = await cifrar(env.SESSAO_SECRET, { tipo: "sessao", orcid: tok.orcid, exp: Date.now() + SESSAO_MINUTOS * 60e3 });
  return voltar({ sessao });
}

// ---------- elegibilidade e votos ----------
// Regra (João, 18/12/2026): avalia QUALQUER revista quem tem ORCID com pelo menos
// um DOI na nossa base. A tabela guarda só os 32 primeiros caracteres hex do HMAC
// (128 bits), o que basta para evitar colisões e reduz o tamanho do banco.
const chaveElegibilidade = async (env, orcid) => (await hmacHex(env.HMAC_SECRET, `elig|${orcid}`)).slice(0, 32);
const chaveVoto = (env, orcid, revista) => hmacHex(env.HMAC_SECRET, `voto|${orcid}|${revista}`);

async function elegivel(env, orcid) {
  const row = await env.DB.prepare(`SELECT 1 FROM elegibilidade WHERE orcid_hmac = ?`)
    .bind(await chaveElegibilidade(env, orcid)).first();
  return Boolean(row);
}
async function revistaExiste(env, revista) {
  return Boolean(await env.DB.prepare(`SELECT 1 FROM revistas WHERE revista = ?`).bind(revista).first());
}

async function apiElegibilidade(env, s) {
  return json(env, { elegivel: await elegivel(env, s.orcid), expira_em: s.exp });
}

async function apiVotoGet(env, s, revista) {
  const v = await env.DB.prepare(`SELECT respostas, mes, versao_form FROM votos WHERE chave = ?`)
    .bind(await chaveVoto(env, s.orcid, revista)).first();
  return json(env, v ? { respostas: JSON.parse(v.respostas), mes: v.mes, versao_form: v.versao_form } : { respostas: null });
}

async function apiVotoPost(req, env, s) {
  let corpo;
  try { corpo = await req.json(); } catch { return erro(env, 400, "JSON inválido"); }
  const { revista, respostas, consentimento } = corpo || {};
  if (consentimento !== true) return erro(env, 400, "É preciso aceitar o termo antes de votar.");
  if (!(await elegivel(env, s.orcid)))
    return erro(env, 403, "Não encontramos na nossa base trabalhos com DOI associados a este ORCID.");
  if (typeof revista !== "string" || !(await revistaExiste(env, revista)))
    return erro(env, 400, "Revista desconhecida.");
  const erros = validarRespostas(respostas);
  if (erros.length) return json(env, { erro: "respostas inválidas", detalhes: erros }, 400);

  const chave = await chaveVoto(env, s.orcid, revista);
  const mes = new Date().toISOString().slice(0, 7);   // só ano-mês
  // Um voto por pessoa e revista: a mesma chave substitui o voto anterior
  const antes = await env.DB.prepare(`SELECT 1 FROM votos WHERE chave = ?`).bind(chave).first();
  await env.DB.prepare(
    `INSERT INTO votos (chave, revista, respostas, mes, versao_form) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(chave) DO UPDATE SET respostas = excluded.respostas, mes = excluded.mes, versao_form = excluded.versao_form`
  ).bind(chave, revista, JSON.stringify(respostas), mes, FORMULARIO.versao).run();
  return json(env, { ok: true, substituiu: Boolean(antes) });
}

async function apiVotoDelete(env, s, revista) {
  const r = await env.DB.prepare(`DELETE FROM votos WHERE chave = ?`).bind(await chaveVoto(env, s.orcid, revista)).run();
  return json(env, { ok: true, apagados: r.meta?.changes ?? 0 });
}

// ---------- resultados públicos ----------
async function apiResultados(env) {
  const N = Number(env.N_MINIMO || 5);
  // só revistas com N ou mais votos entram; abaixo disso nem a contagem é mostrada
  // Respostas da equipe editorial (conflito de interesse) ficam fora; o vínculo está no JSON (item V)
  const fora = FORMULARIO.vinculos_fora_resultado;
  const filtro = fora.map(() => "json_extract(v.respostas, '$.V') <> ?").join(" AND ") || "1";
  const { results: revs } = await env.DB.prepare(
    `SELECT v.revista, COALESCE(r.nome, v.revista) AS nome, COUNT(*) AS n
       FROM votos v LEFT JOIN revistas r ON r.revista = v.revista
      WHERE ${filtro}
      GROUP BY v.revista HAVING COUNT(*) >= ? ORDER BY nome`
  ).bind(...fora, N).all();
  const saida = [];
  for (const rv of revs) {
    const { results } = await env.DB.prepare(`SELECT respostas FROM votos v WHERE revista = ? AND ${filtro}`)
      .bind(rv.revista, ...fora).all();
    const resp = results.map(x => JSON.parse(x.respostas));
    const itens = {};
    for (const it of FORMULARIO.itens) {
      // cada item é resumido só entre quem o respondeu; abaixo de N respostas fica oculto
      const vals = resp.map(x => x[it.id]).filter(v => v !== undefined);
      if (vals.length < N) { itens[it.id] = { n: vals.length, oculto: true }; continue; }
      if (it.tipo === "escala") {
        const nums = vals.filter(Number.isInteger);
        itens[it.id] = { n: vals.length, n_nota: nums.length,
          media: nums.length >= N ? +(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2) : null };
      } else {
        const cont = Object.fromEntries(it.opcoes.map(o => [o, 0]));
        vals.forEach(v => { if (v in cont) cont[v]++; });
        itens[it.id] = { n: vals.length, proporcoes: Object.fromEntries(Object.entries(cont).map(([k, c]) => [k, +(c / vals.length).toFixed(3)])) };
      }
    }
    saida.push({ revista: rv.revista, nome: rv.nome, n: rv.n, itens });
  }
  return json(env, { n_minimo: N, versao_form: FORMULARIO.versao, revistas: saida }, 200, { "Cache-Control": "public, max-age=60" });
}

// ---------- roteador ----------
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(env) });
    try {
      if (u.pathname === "/login" && req.method === "GET") return login(env);
      if (u.pathname === "/callback" && req.method === "GET") return callback(req, env);
      if (u.pathname === "/api/formulario") return json(env, FORMULARIO, 200, { "Cache-Control": "public, max-age=300" });
      if (u.pathname === "/api/resultados") return apiResultados(env);

      const s = await lerSessao(req, env);
      if (u.pathname.startsWith("/api/") && !s) return erro(env, 401, "Sessão ausente ou expirada. Entre de novo com o ORCID.");
      const revista = u.searchParams.get("revista") || "";
      if (u.pathname === "/api/elegibilidade" && req.method === "GET") return apiElegibilidade(env, s);
      if (u.pathname === "/api/voto" && req.method === "GET") return apiVotoGet(env, s, revista);
      if (u.pathname === "/api/voto" && req.method === "POST") return apiVotoPost(req, env, s);
      if (u.pathname === "/api/voto" && req.method === "DELETE") return apiVotoDelete(env, s, revista);
      return erro(env, 404, "rota inexistente");
    } catch (e) {
      // Não devolve detalhes internos; o log do Worker (wrangler tail) mostra o erro
      console.error(e);
      return erro(env, 500, "erro interno");
    }
  }
};
