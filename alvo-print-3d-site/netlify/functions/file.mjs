import { FILE_TYPES, json } from "../lib/core.mjs";
import { stores } from "../lib/stores.mjs";

// GET /api/file/<id>/<nome>            → mostra o ficheiro (ex.: no visualizador 3D)
// GET /api/file/<id>/<nome>?download=1 → força o download (ex.: STL para imprimir)
export default async (req, context) => {
  const { id, name } = context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^(foto|preview|modelo)\.(jpg|png|webp|glb|stl)$/.test(name))
    return json({ error: "Ficheiro não encontrado." }, 404);

  const blob = await stores().files.getWithMetadata(`${id}/${name}`, { type: "arrayBuffer" });
  if (!blob) return json({ error: "Ficheiro não encontrado." }, 404);

  const ext = name.split(".").pop();
  const headers = {
    "Content-Type": blob.metadata?.type || FILE_TYPES[ext] || "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Access-Control-Allow-Origin": "*",
  };
  if (new URL(req.url).searchParams.has("download"))
    headers["Content-Disposition"] = `attachment; filename="alvo-print-3d-${id.slice(0, 8)}-${name}"`;
  return new Response(blob.data, { headers });
};

export const config = { path: "/api/file/:id/:name" };
