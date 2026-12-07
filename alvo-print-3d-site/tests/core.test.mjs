import { test } from "node:test";
import assert from "node:assert/strict";
import { createGeneration, refreshGeneration, regenerate, publicView, MESHY_BASE } from "../netlify/lib/core.mjs";

// --- Armazenamento falso com a mesma interface do Netlify Blobs ---
function fakeStore() {
  const m = new Map();
  return {
    m,
    async get(k, o) { const v = m.get(k); if (v === undefined) return null; return o?.type === "json" ? JSON.parse(v.data) : v.data; },
    async getWithMetadata(k) { const v = m.get(k); return v ? { data: v.data, metadata: v.metadata } : null; },
    async set(k, data, o) { assert.ok(data instanceof ArrayBuffer || typeof data === "string", "Blobs recebe ArrayBuffer"); m.set(k, { data, metadata: o?.metadata }); },
    async setJSON(k, v) { m.set(k, { data: JSON.stringify(v) }); },
  };
}
const stores = () => ({ jobs: fakeStore(), files: fakeStore(), limits: fakeStore() });

// --- Meshy falsa ---
function fakeMeshy(script) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url, init });
    const r = script(url, init, calls.length);
    return new Response(typeof r.body === "string" || r.body instanceof ArrayBuffer ? r.body : JSON.stringify(r.body), { status: r.status || 200 });
  };
  fn.calls = calls;
  return fn;
}

const IMG = "data:image/jpeg;base64," + Buffer.alloc(5000, 7).toString("base64");
const ENV = { MESHY_API_KEY: "msy_teste" };

test("cria tarefa na Meshy v2 com os parâmetros certos e guarda a fotografia", async () => {
  const st = stores();
  const f = fakeMeshy(() => ({ status: 202, body: { id: "task-1", status: "PENDING" } }));
  const { id } = await createGeneration({ body: { image: IMG, name: "Ana", phone: "912", description: "suporte" }, ip: "1.2.3.4", env: ENV, stores: st, fetchFn: f });
  assert.equal(f.calls[0].url, `${MESHY_BASE}/image-to-3d`);
  assert.equal(f.calls[0].init.headers.Authorization, "Bearer msy_teste");
  const req = JSON.parse(f.calls[0].init.body);
  assert.deepEqual(req.target_formats, ["glb", "stl"]);
  assert.equal(req.image_url, IMG);
  assert.equal(req.moderation, true);
  assert.equal(req.should_texture, false);
  assert.equal(req.texture_model, undefined);
  const job = await st.jobs.get(id, { type: "json" });
  assert.equal(job.taskId, "task-1");
  assert.ok(st.files.m.has(`${id}/foto.jpg`));
});

test("com textura ativa envia texture_model (obrigatório na v2)", async () => {
  const f = fakeMeshy(() => ({ status: 202, body: { id: "t" } }));
  await createGeneration({ body: { image: IMG, name: "A" }, ip: "x", env: { ...ENV, MESHY_COM_TEXTURA: "sim" }, stores: stores(), fetchFn: f });
  const req = JSON.parse(f.calls[0].init.body);
  assert.equal(req.should_texture, true);
  assert.equal(req.texture_model, "meshy-7");
});

test("acompanha o progresso e arquiva pré-visualização, GLB e STL um de cada vez", async () => {
  const st = stores();
  let phase = "IN_PROGRESS";
  const f = fakeMeshy((url) => {
    if (url.endsWith("/image-to-3d")) return { status: 202, body: { id: "task-9" } };
    if (url.includes("/tasks/task-9"))
      return phase === "IN_PROGRESS"
        ? { body: { status: "IN_PROGRESS", progress: 42, output: null } }
        : { body: { status: "SUCCEEDED", progress: 100, expires_at: 1, consumed_credits: 20, output: { model_urls: { glb: "https://assets/m.glb", stl: "https://assets/m.stl" }, thumbnail_url: "https://assets/t.png" } } };
    if (url.startsWith("https://assets/")) return { body: new TextEncoder().encode("dados " + url).buffer };
    return { status: 500, body: {} };
  });
  const { id } = await createGeneration({ body: { image: IMG, name: "Rui" }, ip: "9", env: ENV, stores: st, fetchFn: f });

  let job = await refreshGeneration({ id, env: ENV, stores: st, fetchFn: f });
  assert.equal(job.status, "IN_PROGRESS");
  assert.equal(job.progress, 42);

  phase = "DONE";
  job = await refreshGeneration({ id, env: ENV, stores: st, fetchFn: f });
  assert.equal(job.status, "SUCCEEDED");
  assert.ok(job.files.preview && !job.files.glb && !job.archived);
  job = await refreshGeneration({ id, env: ENV, stores: st, fetchFn: f });
  assert.ok(job.files.glb && !job.archived);
  job = await refreshGeneration({ id, env: ENV, stores: st, fetchFn: f });
  assert.ok(job.files.stl && job.archived);
  assert.ok(st.files.m.has(`${id}/modelo.stl`));

  const n = f.calls.length;
  await refreshGeneration({ id, env: ENV, stores: st, fetchFn: f });
  assert.equal(f.calls.length, n, "depois de arquivado não volta a chamar a Meshy");

  const pub = publicView(job);
  assert.equal(pub.files.stl, `/api/file/${id}/modelo.stl`);
  assert.ok(!JSON.stringify(pub).includes("Rui"), "a vista pública não expõe dados pessoais");
});

test("falha da Meshy fica registada com mensagem", async () => {
  const st = stores();
  const f = fakeMeshy((url) => (url.endsWith("/image-to-3d") ? { status: 202, body: { id: "t2" } } : { body: { status: "FAILED", progress: 10, task_error: { message: "Imagem pouco nítida" } } }));
  const { id } = await createGeneration({ body: { image: IMG, name: "A" }, ip: "1", env: ENV, stores: st, fetchFn: f });
  const job = await refreshGeneration({ id, env: ENV, stores: st, fetchFn: f });
  assert.equal(job.status, "FAILED");
  assert.equal(job.error, "Imagem pouco nítida");
});

test("limite por visitante protege os créditos", async () => {
  const st = stores();
  const f = fakeMeshy(() => ({ status: 202, body: { id: "t" } }));
  const env = { ...ENV, LIMITE_POR_VISITANTE: "2" };
  await createGeneration({ body: { image: IMG, name: "A" }, ip: "5.5.5.5", env, stores: st, fetchFn: f });
  await createGeneration({ body: { image: IMG, name: "A" }, ip: "5.5.5.5", env, stores: st, fetchFn: f });
  await assert.rejects(createGeneration({ body: { image: IMG, name: "A" }, ip: "5.5.5.5", env, stores: st, fetchFn: f }), (e) => e.status === 429);
  await createGeneration({ body: { image: IMG, name: "B" }, ip: "6.6.6.6", env, stores: st, fetchFn: f }); // outro visitante passa
  assert.equal(f.calls.length, 3);
});

test("erros da Meshy viram mensagens claras e não gastam limite", async () => {
  const st = stores();
  const f = fakeMeshy(() => ({ status: 402, body: { message: "no credits" } }));
  await assert.rejects(createGeneration({ body: { image: IMG, name: "A" }, ip: "1", env: ENV, stores: st, fetchFn: f }), (e) => e.status === 502 && /indisponível/.test(e.message));
  assert.equal(st.limits.m.size, 0);
});

test("sem chave configurada não chama a Meshy (não simula)", async () => {
  const f = fakeMeshy(() => ({ body: {} }));
  await assert.rejects(createGeneration({ body: { image: IMG, name: "A" }, ip: "1", env: {}, stores: stores(), fetchFn: f }), (e) => e.status === 503);
  assert.equal(f.calls.length, 0);
});

test("valida imagem e nome", async () => {
  const f = fakeMeshy(() => ({ body: {} }));
  await assert.rejects(createGeneration({ body: { image: "data:text/html;base64,AAAA", name: "A" }, ip: "1", env: ENV, stores: stores(), fetchFn: f }), (e) => e.status === 400);
  await assert.rejects(createGeneration({ body: { image: IMG, name: "" }, ip: "1", env: ENV, stores: stores(), fetchFn: f }), (e) => e.status === 400);
});

test("gerar novamente reutiliza a fotografia guardada", async () => {
  const st = stores();
  const f = fakeMeshy(() => ({ status: 202, body: { id: "t" + Math.random() } }));
  const { id } = await createGeneration({ body: { image: IMG, name: "Ana", phone: "9" }, ip: "1", env: ENV, stores: st, fetchFn: f });
  const r = await regenerate({ id, body: {}, ip: "1", env: ENV, stores: st, fetchFn: f });
  const req = JSON.parse(f.calls[1].init.body);
  assert.equal(req.image_url, IMG);
  const job = await st.jobs.get(r.id, { type: "json" });
  assert.equal(job.parentId, id);
  assert.equal(job.customer.name, "Ana");
});
