import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// Carrega os scripts do navegador num contexto isolado (como no browser)
function load(file) {
  const ctx = { document: { addEventListener() {} }, console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL(`../public/${file}`, import.meta.url), "utf8"), ctx);
  return ctx;
}
const { AlvoWA } = load("whatsapp.js");
const { AlvoBot } = Object.assign(load("whatsapp.js"), load("assistant.js"));

test("link WhatsApp aponta para o número da empresa", () => {
  assert.equal(AlvoWA.waLink(), "https://wa.me/351966381796");
  assert.ok(AlvoWA.waLink("Olá & tudo").endsWith("?text=Ol%C3%A1%20%26%20tudo"));
});

test("mensagem de encomenda leva dados, modelo 3D, STL e fotografia", () => {
  const m = AlvoWA.orderMessage({
    id: "0b7c8e8e-1111-2222-3333-444455556666", name: "Ana", phone: "912345678", description: "Suporte",
    dimensions: "10 cm", material: "PETG", color: "Preto", quantity: "2", production: "Produção individual", notes: "",
    viewUrl: "https://site/modelo.html?id=0b7c", stlUrl: "https://site/api/file/x/modelo.stl?download=1",
    glbUrl: "https://site/api/file/x/modelo.glb?download=1", photoUrl: "https://site/api/file/x/foto.jpg",
  });
  for (const s of ["Ana", "912345678", "PETG", "Preto", "*Quantidade:* 2", "modelo.html?id=", "modelo.stl", "modelo.glb", "foto.jpg", "0B7C8E8E"])
    assert.ok(m.includes(s), "falta " + s);
  assert.ok(!m.includes("Observações"), "campos vazios são omitidos");
  assert.ok(AlvoWA.waLink(m).length < 4000);
});

const cases = [
  ["Olá", "Sou o Filo"], ["Como funciona a impressão 3D?", "camada a camada"], ["Criar peça com IA", "STL"],
  ["A IA acerta sempre?", "não mede"], ["Preços", "não dou preços"], ["Quanto tempo demora?", "confirma-o sempre"],
  ["Fazem entregas para o Porto?", "gratuita"], ["Enviam para os Açores?", "caso a caso"], ["Que materiais?", "PETG"],
  ["Sou uma empresa", "produção em escala"], ["Ajude-me a escolher", "O que tem"], ["Tenho uma fotografia da peça", "exatamente"],
  ["Tenho um ficheiro 3D", "ficheiro"], ["Só tenho uma ideia", "Uma ideia"], ["Quero falar com uma pessoa", "WhatsApp"],
];
for (const [q, exp] of cases)
  test(`assistente: ${q}`, () => {
    const r = AlvoBot.answer(q);
    assert.ok(r.matched && r.text.includes(exp), r.text);
  });

test("assistente não inventa e encaminha para o WhatsApp", () => {
  const r = AlvoBot.answer("qual é a capital da Mongólia");
  assert.equal(r.matched, false);
  assert.ok(r.links.some((l) => l.wa));
  for (const q of ["preço", "quanto custa 100 peças", "valor do envio"]) assert.ok(!/\d+\s?(€|euros)/.test(AlvoBot.answer(q).text));
});

test("nenhum ficheiro público contém a chave da Meshy", () => {
  for (const f of fs.readdirSync(new URL("../public/", import.meta.url))) {
    if (!/\.(html|js|css)$/.test(f)) continue;
    const s = fs.readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8");
    assert.ok(!/msy_[A-Za-z0-9]{10,}/.test(s), `chave exposta em ${f}`);
  }
});
