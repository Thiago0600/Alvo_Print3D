import { createGeneration, regenerate, errorResponse, json } from "../lib/core.mjs";
import { stores } from "../lib/stores.mjs";

// POST /api/generate  { image: "data:image/jpeg;base64,...", name, phone, description }
// POST /api/generate  { regenerateFrom: "<id>" }   → nova tentativa com a mesma foto
export default async (req, context) => {
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const args = { body, ip: context.ip, env: process.env, stores: stores() };
    const result = body.regenerateFrom
      ? await regenerate({ ...args, id: String(body.regenerateFrom) })
      : await createGeneration(args);
    return json(result);
  } catch (e) {
    return errorResponse(e);
  }
};

export const config = { path: "/api/generate" };
