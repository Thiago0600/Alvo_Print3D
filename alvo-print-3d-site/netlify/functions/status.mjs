import { refreshGeneration, publicView, errorResponse, json } from "../lib/core.mjs";
import { stores } from "../lib/stores.mjs";

// GET /api/status/<id> → estado, progresso e links dos ficheiros
export default async (req, context) => {
  try {
    const job = await refreshGeneration({ id: context.params.id, env: process.env, stores: stores() });
    return json(publicView(job));
  } catch (e) {
    return errorResponse(e);
  }
};

export const config = { path: "/api/status/:id" };
