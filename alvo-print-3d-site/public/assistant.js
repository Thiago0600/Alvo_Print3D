/* Assistente "Filo" — robô feito de filamento. Respostas e fluxos predefinidos
   (gratuito, sem API). Nunca inventa preços, prazos nem características:
   nesses casos encaminha para o WhatsApp. */
(function (root) {
  function normalize(s) {
    return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  }
  var WA = function (label) { return { label: label || "Falar com a equipa", wa: true }; };
  var GO = function (label, href) { return { label: label, href: href }; };

  var INTENTS = [
    { keys: ["ola", "bom dia", "boa tarde", "boa noite", "oi", "hello", "viva"], text: "Olá! Sou o Filo, o robô da Alvo Print 3D. Fui impresso camada a camada, por isso tenho paciência para todas as perguntas. Em que posso ajudar?", chips: ["Como funciona a impressão 3D?", "Criar peça com IA", "Preços", "Entrega"] },
    { keys: ["como funciona", "impressao 3d", "imprimir", "camada", "impressora", "fabricar"], text: "A impressão 3D constrói a peça camada a camada, a partir de um modelo digital. Connosco: 1) recebemos a sua ideia (fotografia, desenho, ficheiro ou amostra); 2) preparamos o modelo 3D; 3) escolhemos o material adequado; 4) imprimimos e enviamos.", chips: ["Criar peça com IA", "Que materiais?", "Pedir orçamento"] },
    { keys: ["ia", "inteligencia artificial", "meshy", "fotografia", "foto", "imagem", "modelo 3d", "criar peca", "criar modelo", "gerar", "stl"], text: "Na secção «Criar com IA» carrega uma fotografia e a inteligência artificial cria o modelo 3D em poucos minutos. Pode rodá-lo em 360°, gerar novamente se não gostar e, com um botão, enviar-nos o pedido pelo WhatsApp com o ficheiro STL incluído.\n\nDica: foto bem iluminada, peça centrada e fundo liso.", links: [GO("Criar a minha peça", "#criar")], chips: ["A IA acerta sempre?", "Pedir orçamento"] },
    { keys: ["acerta", "rigor", "exato", "precisao", "medidas exatas"], text: "A IA dá uma excelente primeira versão, mas não mede a peça real. Antes de imprimir, a nossa equipa revê o modelo e ajusta medidas e encaixes consigo pelo WhatsApp. Para peças técnicas, diga-nos as dimensões.", links: [WA()] },
    { keys: ["preco", "precos", "quanto custa", "custo", "valor", "orcamento", "barato", "caro", "euros", "pagar", "pagamento"], text: "Cada peça é diferente — o valor depende do tamanho, do material, do acabamento e da quantidade. Por isso não dou preços de cabeça: a equipa faz-lhe um orçamento certo, rápido e sem compromisso.", links: [GO("Solicitar orçamento", "#orcamento"), WA("Perguntar no WhatsApp")] },
    { keys: ["prazo", "quanto tempo", "demora", "quando fica", "rapido", "urgente", "dias"], text: "O prazo depende da peça, da quantidade e do material, por isso a equipa confirma-o sempre antes de avançar. Se tiver urgência, diga-o no pedido!", links: [WA("Confirmar prazo")] },
    { keys: ["entrega", "envio", "enviar", "portes", "transporte", "correio", "receber", "continente"], text: "Estamos em Évora e a entrega é gratuita para todo o Portugal continental. Para os Açores e a Madeira, as condições são confirmadas caso a caso.", chips: ["Açores e Madeira", "Pedir orçamento"] },
    { keys: ["acores", "madeira", "ilhas", "ilha", "funchal", "ponta delgada"], text: "Enviamos também para os Açores e a Madeira, mas as condições de envio são confirmadas caso a caso. Fale connosco e dizemos-lhe tudo.", links: [WA("Perguntar envio para as ilhas")] },
    { keys: ["material", "materiais", "pla", "petg", "abs", "asa", "tpu", "nylon", "resina", "resistente", "flexivel", "calor", "exterior"], text: "Escolhemos o material consoante o uso da peça. Em termos gerais: o PLA é ótimo para peças decorativas; o PETG e o ABS/ASA são mais resistentes (o ASA aguenta melhor o sol); o TPU é flexível. Diga-nos onde a peça vai ser usada e a equipa confirma o material indicado.", links: [WA("Pedir conselho")] },
    { keys: ["empresa", "empresas", "industrial", "industria", "grandes quantidades", "quantidade", "serie", "lote", "revenda", "fabrica", "parceria"], text: "Trabalhamos com empresas: produção em escala, prototipagem, desenvolvimento de peças e peças de substituição para manutenção industrial.", links: [GO("Orçamento empresarial", "#orcamento")] },
    { keys: ["carro", "automovel", "mota", "suporte", "clip", "viatura"], text: "Fazemos peças para automóveis: suportes, clips, tampas, acessórios e reproduções de peças difíceis de encontrar. O ideal é enviar fotografias e, se possível, medidas.", links: [GO("Criar a peça com IA", "#criar")] },
    { keys: ["encomendar", "encomenda", "comprar", "pedido", "como peco", "quero uma peca"], text: "Dois caminhos: 1) «Criar com IA» a partir de uma fotografia e carregar em «Solicitar esta peça»; 2) preencher o pedido de orçamento. Em ambos, a mensagem segue pronta para o nosso WhatsApp.", chips: ["Criar peça com IA", "Pedir orçamento"] },
    { keys: ["ajuda", "ajudar", "escolher", "nao sei", "qual servico", "duvida"], text: "Vamos lá! O que tem neste momento?", chips: ["Tenho uma fotografia da peça", "Tenho um ficheiro 3D", "Só tenho uma ideia", "Sou uma empresa"] },
    { keys: ["tenho uma fotografia", "tenho foto", "tenho uma foto"], text: "Perfeito — é exatamente para isso que serve a nossa IA. Carregue a fotografia e veja o modelo 3D em minutos.", links: [GO("Criar com IA", "#criar")] },
    { keys: ["ficheiro 3d", "3mf", "obj", "step", "tenho um ficheiro", "desenho"], text: "Ótimo! Preencha o pedido de orçamento e envie o ficheiro a seguir na conversa do WhatsApp — a equipa analisa.", links: [GO("Pedido de orçamento", "#orcamento")] },
    { keys: ["so tenho uma ideia", "ideia", "nao tenho foto"], text: "Uma ideia é um ótimo começo. Descreva-a no pedido de orçamento — tamanho aproximado, para que serve, cor — e a equipa ajuda a transformá-la numa peça.", links: [GO("Descrever a minha ideia", "#orcamento")] },
    { keys: ["onde", "localizacao", "morada", "evora", "visitar", "levantar"], text: "Estamos em Évora. Para combinar levantamentos ou visitas, fale com a equipa pelo WhatsApp.", links: [WA()] },
    { keys: ["humano", "pessoa", "falar com alguem", "atendimento", "whatsapp", "contacto", "telefone", "ligar"], text: "Claro! A equipa responde pelo WhatsApp: +351 966 381 796.", links: [WA("Abrir WhatsApp")] },
    { keys: ["obrigado", "obrigada", "obg", "valeu", "adeus", "tchau", "ate logo"], text: "Foi um prazer! Se precisar, estou aqui no canto — sempre na camada certa. 🧡" },
  ];

  function answer(input) {
    var n = " " + normalize(input) + " ";
    var words = n.trim().split(" ");
    function hit(k) {
      if (n.indexOf(" " + k + " ") >= 0) return true;
      if (k.indexOf(" ") < 0 && k.length >= 4) {
        var stem = k.slice(0, Math.max(4, k.length - 1));
        return words.some(function (w) { return w.indexOf(stem) === 0; });
      }
      return false;
    }
    var best = null;
    INTENTS.forEach(function (it) {
      var score = 0;
      it.keys.forEach(function (k) { if (hit(k)) score += k.split(" ").length * 2 + k.length / 10; });
      if (score > 0 && (!best || score > best.score)) best = { it: it, score: score };
    });
    if (best) return { text: best.it.text, chips: best.it.chips, links: best.it.links, matched: true };
    return { text: "Essa pergunta merece uma resposta certa, e não quero inventar. A equipa da Alvo Print 3D responde-lhe pelo WhatsApp.", links: [WA("Perguntar à equipa")], chips: ["Como funciona a impressão 3D?", "Criar peça com IA", "Preços"], matched: false };
  }

  var GREETING = { text: "Olá! Sou o Filo 🤖 Posso explicar como funciona a impressão 3D, ajudar a criar a sua peça com IA ou encaminhá-lo para a equipa.", chips: ["Ajude-me a escolher", "Criar peça com IA", "Preços", "Entrega"] };

  var ROBOT_SVG =
    '<svg viewBox="0 0 80 80"><defs><linearGradient id="fb" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2a2e35"/><stop offset="1" stop-color="#14161a"/></linearGradient><radialGradient id="fe"><stop offset="0" stop-color="#ffd2a8"/><stop offset="1" stop-color="#ff6b0b"/></radialGradient></defs>' +
    '<line x1="40" y1="6" x2="40" y2="15" stroke="#8b919c" stroke-width="2"/><circle cx="40" cy="6" r="3.5" fill="#ff6b0b"><animate attributeName="opacity" values="1;.35;1" dur="1.6s" repeatCount="indefinite"/></circle>' +
    '<rect x="14" y="15" width="52" height="38" rx="12" fill="url(#fb)" stroke="#3a3f47" stroke-width="1.5"/><rect x="20" y="22" width="40" height="22" rx="8" fill="#0b0c0e"/>' +
    '<g class="eye"><rect x="27" y="28" width="8" height="10" rx="4" fill="url(#fe)"/><rect x="45" y="28" width="8" height="10" rx="4" fill="url(#fe)"/></g>' +
    '<rect x="34" y="40" width="12" height="2" rx="1" fill="#ff6b0b" opacity=".8"/>' +
    '<path d="M30 53 L50 53 L46 63 L34 63 Z" fill="#b8bcc4"/><path d="M36 63 L44 63 L40 70 Z" fill="#d7a65a"/><circle cx="40" cy="72" r="2" fill="#ff8a2a"><animate attributeName="r" values="1.5;2.6;1.5" dur="1.2s" repeatCount="indefinite"/></circle>' +
    '<rect x="9" y="27" width="5" height="14" rx="2" fill="#ff6b0b"/><rect x="66" y="27" width="5" height="14" rx="2" fill="#ff6b0b"/></svg>';

  function mount() {
    var $ = function (id) { return document.getElementById(id); };
    var panel = $("bot-panel"), btn = $("bot-btn"), bubble = $("bot-bubble"), msgs = $("bot-msgs"), chips = $("bot-chips"), form = $("bot-form"), text = $("bot-text"), status = $("bot-status");
    if (!panel) return;
    document.querySelectorAll(".bot-face").forEach(function (el) { el.innerHTML = ROBOT_SVG; });

    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
    function scroll() { msgs.scrollTop = msgs.scrollHeight; }
    function addBot(r) {
      msgs.appendChild(el("div", "msg bot-m", r.text));
      if (r.links && r.links.length) {
        var box = el("div", "msg-links");
        r.links.forEach(function (l) {
          var a = el("a", "btn " + (l.wa ? "btn-wa" : "btn-primary"), l.label);
          if (l.wa) { a.href = root.AlvoWA.waLink("Olá Alvo Print 3D! Vim do assistente do site."); a.target = "_blank"; a.rel = "noopener"; }
          else { a.href = l.href; a.addEventListener("click", function () { toggle(false); }); }
          box.appendChild(a);
        });
        msgs.appendChild(box);
      }
      chips.innerHTML = "";
      (r.chips || []).forEach(function (c) {
        var b = el("button", "", c); b.type = "button";
        b.addEventListener("click", function () { send(c); });
        chips.appendChild(b);
      });
      scroll();
    }
    function send(q) {
      q = String(q || "").trim();
      if (!q) return;
      msgs.appendChild(el("div", "msg user", q));
      chips.innerHTML = "";
      var t = el("div", "typing"); t.innerHTML = "<i></i><i></i><i></i>"; msgs.appendChild(t); scroll();
      status.textContent = "Assistente da Alvo Print 3D · a escrever…";
      var r = answer(q);
      setTimeout(function () { t.remove(); status.textContent = "Assistente da Alvo Print 3D · online"; addBot(r); }, 450 + Math.min(900, r.text.length * 5));
    }
    var started = false;
    function toggle(open) {
      panel.hidden = !open; bubble.hidden = true;
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Fechar assistente virtual" : "Abrir assistente virtual");
      if (open && !started) { started = true; addBot(GREETING); }
      if (open) setTimeout(function () { text.focus(); }, 50);
    }
    btn.addEventListener("click", function () { toggle(panel.hidden); });
    bubble.addEventListener("click", function () { toggle(true); });
    $("bot-close").addEventListener("click", function () { toggle(false); });
    form.addEventListener("submit", function (e) { e.preventDefault(); var v = text.value; text.value = ""; send(v); });
    setTimeout(function () { if (panel.hidden) bubble.hidden = false; }, 7000);
  }

  var api = { answer: answer, normalize: normalize };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.AlvoBot = api; document.addEventListener("DOMContentLoaded", mount); }
})(this);
