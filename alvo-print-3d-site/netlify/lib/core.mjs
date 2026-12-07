// =====================================================================
// ALVO PRINT 3D — lógica do servidor (Meshy AI API v2 + armazenamento)
// Documentação oficial: https://docs.meshy.ai/api/v2/image-to-3d
//   POST https://api.meshy.ai/openapi/v2/image-to-3d   → objeto da tarefa (id)
//   GET  https://api.meshy.ai/openapi/v2/tasks/{id}    → estado, progresso, output.model_urls
// A chave API vem SEMPRE da variável de ambiente MESHY_API_KEY (nunca do código).
// Os ficheiros da Meshy expiram (~3 dias), por isso guardamos cópias no
// Netlify Blobs (incluído gratuitamente no Netlify).
// =====================================================================

export const MESHY_BASE = "https://api.meshy.ai/openapi/v2";
const TERMINAL = new Set(["SUCCEEDED", "FAILED", "CANCELED"]);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // após descodificar o base64

/** Os Blobs aceitam ArrayBuffer: converte Buffer/Uint8Array sem dados extra do pool. */
export const toArrayBuffer = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function settings(env) {
  const bool = (v, d) => (v === undefined || v === "" ? d : /^(1|true|sim|yes)$/i.test(String(v)));
  const int = (v, d) => (Number.isFinite(Number(v)) && String(v).trim() !== "" ? Math.round(Number(v)) : d);
  return {
    apiKey: env.MESHY_API_KEY || "",
    aiModel: env.MESHY_MODELO || "latest",
    texture: bool(env.MESHY_COM_TEXTURA, false),
    textureModel: env.MESHY_MODELO_TEXTURA || "meshy-7",
    polycount: Math.min(300000, Math.max(100, int(env.MESHY_POLIGONOS, 100000))),
    perVisitor: Math.max(0, int(env.LIMITE_POR_VISITANTE, 3)),
    perDay: Math.max(0, int(env.LIMITE_DIARIO_TOTAL, 30)),
  };
}

const FRIENDLY = {
  400: "A imagem não pôde ser processada. Experimente outra fotografia (JPG, PNG ou WebP, com a peça bem visível).",
  401: "A ligação à inteligência artificial não está corretamente configurada. Fale connosco pelo WhatsApp.",
  402: "O serviço de criação 3D está temporariamente indisponível. Fale connosco pelo WhatsApp.",
  403: "A imagem foi recusada pelo filtro de conteúdo. Utilize outra fotografia.",
  404: "Tarefa não encontrada.",
  429: "Muitos pedidos neste momento. Aguarde um minuto e tente novamente.",
};

async function meshy(fetchFn, apiKey, path, init = {}) {
  const res = await fetchFn(`${MESHY_BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    console.error(`[meshy] ${init.method || "GET"} ${path} -> ${res.status} ${txt.slice(0, 300)}`);
    throw new HttpError(res.status === 429 ? 429 : 502, FRIENDLY[res.status] || "Erro no serviço de criação 3D. Tente novamente.");
  }
  return res.json();
}

const clean = (v, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function hashIp(ip, salt = "alvo") {
  const data = new TextEncoder().encode(`${ip}|${salt}`);
  const d = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(d)).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function decodeDataUri(uri) {
  const m = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(uri || "");
  if (!m) throw new HttpError(400, "Formato de imagem inválido. Use JPG, PNG ou WebP.");
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > MAX_IMAGE_BYTES) throw new HttpError(413, "A imagem é demasiado grande.");
  if (bytes.length < 1000) throw new HttpError(400, "A imagem está vazia ou danificada.");
  const ext = m[1] === "jpeg" ? "jpg" : m[1];
  return { bytes, ext, type: m[1] === "jpg" ? "image/jpeg" : `image/${m[1]}` };
}

/** Cria uma nova geração 3D a partir da fotografia do cliente. */
export async function createGeneration({ body, ip, env, stores, fetchFn = fetch, now = new Date() }) {
  const s = settings(env);
  if (!s.apiKey) throw new HttpError(503, "A criação 3D com IA ainda não está ativa. Fale connosco pelo WhatsApp.");

  const name = clean(body?.name, 120);
  if (!name) throw new HttpError(400, "Indique o seu nome.");
  const photo = decodeDataUri(body?.image);

  // Limites anti-abuso (protegem os seus créditos Meshy)
  const day = now.toISOString().slice(0, 10);
  const who = await hashIp(ip || "0.0.0.0", s.apiKey.slice(-6));
  const visitorKey = `${day}/${who}`;
  const totalKey = `${day}/total`;
  const [visitorCount, totalCount] = await Promise.all([
    stores.limits.get(visitorKey, { type: "json" }),
    stores.limits.get(totalKey, { type: "json" }),
  ]);
  if ((visitorCount || 0) >= s.perVisitor)
    throw new HttpError(429, "Atingiu o limite diário de criações. Envie-nos a fotografia pelo WhatsApp e tratamos do modelo por si.");
  if ((totalCount || 0) >= s.perDay)
    throw new HttpError(429, "Hoje já recebemos muitos pedidos. Envie-nos a fotografia pelo WhatsApp e tratamos do modelo por si.");

  const request = {
    image_url: body.image, // data URI aceite pela Meshy (JPG/PNG/WebP)
    ai_model: s.aiModel,
    should_texture: s.texture,
    should_remesh: true,
    target_polycount: s.polycount,
    target_formats: ["glb", "stl"],
    moderation: true,
  };
  if (s.texture) request.texture_model = s.textureModel;

  const task = await meshy(fetchFn, s.apiKey, "/image-to-3d", { method: "POST", body: JSON.stringify(request) });
  const taskId = task?.id || task?.result;
  if (!taskId) throw new HttpError(502, "Resposta inesperada do serviço de criação 3D.");

  const id = crypto.randomUUID();
  await stores.files.set(`${id}/foto.${photo.ext}`, toArrayBuffer(photo.bytes), { metadata: { type: photo.type } });
  const job = {
    id,
    taskId,
    createdAt: now.toISOString(),
    status: task.status || "PENDING",
    progress: 0,
    error: null,
    meshy: null,
    files: { foto: `foto.${photo.ext}` },
    archived: false,
    customer: {
      name,
      phone: clean(body.phone, 40),
      description: clean(body.description, 1500),
    },
    parentId: clean(body.parentId, 40) || null,
  };
  await stores.jobs.setJSON(id, job);
  await Promise.all([
    stores.limits.setJSON(visitorKey, (visitorCount || 0) + 1),
    stores.limits.setJSON(totalKey, (totalCount || 0) + 1),
  ]);
  return { id };
}

/** Gera novamente a partir da mesma fotografia (conta para os limites). */
export async function regenerate({ id, body, ip, env, stores, fetchFn = fetch, now }) {
  const old = await loadJob(stores, id);
  const fotoName = old.files.foto;
  const blob = await stores.files.getWithMetadata(`${id}/${fotoName}`, { type: "arrayBuffer" });
  if (!blob) throw new HttpError(404, "Fotografia original não encontrada.");
  const type = blob.metadata?.type || "image/jpeg";
  const image = `data:${type};base64,${Buffer.from(blob.data).toString("base64")}`;
  return createGeneration({
    body: { ...old.customer, ...(body || {}), image, parentId: id },
    ip,
    env,
    stores,
    fetchFn,
    now,
  });
}

export async function loadJob(stores, id) {
  if (!/^[0-9a-f-]{36}$/i.test(id || "")) throw new HttpError(404, "Criação não encontrada.");
  const job = await stores.jobs.get(id, { type: "json" });
  if (!job) throw new HttpError(404, "Criação não encontrada.");
  return job;
}

const ARCHIVE = [
  { key: "preview", name: "preview.png", src: (o) => o?.thumbnail_url, type: "image/png" },
  { key: "glb", name: "modelo.glb", src: (o) => o?.model_urls?.glb, type: "model/gltf-binary" },
  { key: "stl", name: "modelo.stl", src: (o) => o?.model_urls?.stl, type: "model/stl" },
];

/**
 * Atualiza o estado a partir da Meshy e, quando concluído, copia os ficheiros
 * (um por chamada, para respeitar o limite de tempo das funções).
 */
export async function refreshGeneration({ id, env, stores, fetchFn = fetch }) {
  const s = settings(env);
  const job = await loadJob(stores, id);
  let changed = false;

  if (!TERMINAL.has(job.status)) {
    const t = await meshy(fetchFn, s.apiKey, `/tasks/${encodeURIComponent(job.taskId)}`);
    job.status = t.status;
    job.progress = Math.max(0, Math.min(100, Number(t.progress) || 0));
    if (t.status === "SUCCEEDED") {
      job.progress = 100;
      job.meshy = { output: { model_urls: t.output?.model_urls || {}, thumbnail_url: t.output?.thumbnail_url || null }, expiresAt: t.expires_at, credits: t.consumed_credits };
    }
    if (t.status === "FAILED" || t.status === "CANCELED") {
      job.error = t.task_error?.message || "A criação não foi concluída. Experimente outra fotografia.";
    }
    changed = true;
  }

  if (job.status === "SUCCEEDED" && !job.archived) {
    const out = job.meshy?.output;
    const pending = ARCHIVE.filter((a) => !job.files[a.key] && a.src(out));
    const next = pending[0];
    if (next) {
      try {
        const res = await fetchFn(next.src(out));
        if (!res.ok) throw new Error(`download ${res.status}`);
        const buf = await res.arrayBuffer();
        await stores.files.set(`${id}/${next.name}`, buf, { metadata: { type: next.type } });
        job.files[next.key] = next.name;
      } catch (e) {
        console.error("[arquivo]", next.key, e);
      }
    }
    job.archived = ARCHIVE.every((a) => job.files[a.key] || !a.src(out));
    changed = true;
  }

  if (changed) await stores.jobs.setJSON(id, job);
  return job;
}

/** Dados públicos (sem nome nem telefone do cliente). */
export function publicView(job) {
  const files = {};
  for (const [k, name] of Object.entries(job.files || {})) files[k] = `/api/file/${job.id}/${name}`;
  return {
    id: job.id,
    status: job.status,
    progress: job.progress,
    error: job.error,
    files,
    archived: job.archived,
    createdAt: job.createdAt,
  };
}

export const FILE_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  glb: "model/gltf-binary",
  stl: "model/stl",
};

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function errorResponse(e) {
  if (e instanceof HttpError) return json({ error: e.message }, e.status);
  console.error(e);
  return json({ error: "Ocorreu um erro inesperado. Tente novamente." }, 500);
}
