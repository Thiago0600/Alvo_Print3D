/* Mensagens para o WhatsApp Click to Chat (gratuito): https://wa.me/<número>?text=<texto> */
(function (root) {
  var WHATSAPP = "351966381796"; // ← número da Alvo Print 3D (só dígitos, com indicativo)

  function waLink(text, number) {
    var n = String(number || WHATSAPP).replace(/\D/g, "");
    return "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "");
  }

  function lines(pairs) {
    return pairs
      .filter(function (p) { return p[1] !== undefined && p[1] !== null && String(p[1]).trim() !== ""; })
      .map(function (p) { return "*" + p[0] + ":* " + String(p[1]).trim(); })
      .join("\n");
  }

  /** Encomenda de uma peça criada com IA — inclui os links do modelo e do STL. */
  function orderMessage(o) {
    var out = [
      "Olá Alvo Print 3D! Quero encomendar esta peça criada com IA no vosso site.",
      "",
      lines([
        ["Nome", o.name],
        ["Contacto", o.phone],
        ["Descrição da peça", o.description],
        ["Dimensões pretendidas", o.dimensions],
        ["Material", o.material],
        ["Cor", o.color],
        ["Quantidade", o.quantity],
        ["Tipo de produção", o.production],
        ["Observações", o.notes],
      ]),
      "",
      "*Ver o modelo 3D (360°):* " + o.viewUrl,
    ];
    if (o.stlUrl) out.push("*Ficheiro STL para impressão:* " + o.stlUrl);
    if (o.glbUrl) out.push("*Ficheiro GLB:* " + o.glbUrl);
    if (o.photoUrl) out.push("*Fotografia original:* " + o.photoUrl);
    out.push("*Referência:* " + String(o.id).slice(0, 8).toUpperCase());
    return out.join("\n");
  }

  function quoteMessage(q) {
    return [
      q.company ? "Olá Alvo Print 3D! Gostaria de pedir um orçamento empresarial." : "Olá Alvo Print 3D! Gostaria de pedir um orçamento.",
      "",
      lines([
        ["Nome", q.name],
        ["Empresa", q.company],
        ["Tipo de peça", q.pieceType],
        ["Dimensões aproximadas", q.dimensions],
        ["Material", q.material],
        ["Cor", q.color],
        ["Quantidade", q.quantity],
        ["Prazo pretendido", q.deadline],
        ["Tipo de produção", q.production],
        ["Descrição", q.description],
      ]),
      "",
      "(Posso enviar fotografias ou ficheiros a seguir nesta conversa.)",
    ].join("\n");
  }

  var api = { WHATSAPP: WHATSAPP, waLink: waLink, orderMessage: orderMessage, quoteMessage: quoteMessage };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AlvoWA = api;
})(this);
