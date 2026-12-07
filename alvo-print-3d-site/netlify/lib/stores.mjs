import { getStore } from "@netlify/blobs";

// Netlify Blobs: armazenamento incluído no Netlify, sem configuração extra.
export function stores() {
  return {
    jobs: getStore({ name: "geracoes", consistency: "strong" }),
    files: getStore({ name: "ficheiros", consistency: "strong" }),
    limits: getStore({ name: "limites", consistency: "strong" }),
  };
}
