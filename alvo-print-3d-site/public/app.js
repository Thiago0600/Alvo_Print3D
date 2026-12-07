/* =========================================================
   ALVO PRINT 3D — comportamento do site
   A chave da Meshy NUNCA está aqui: o navegador só fala com
   /api/generate, /api/status e /api/file (funções seguras).
   ========================================================= */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var WA = window.AlvoWA;
  var MODEL_VIEWER = "https://ajax.googleapis.com/ajax/libs/model-viewer/4.1.0/model-viewer.min.js";

  /* ---------- Geral ---------- */
  $("year").textContent = new Date().getFullYear();
  document.querySelectorAll("[data-wa]").forEach(function (a) { a.href = WA.waLink(a.getAttribute("data-wa")); a.target = "_blank"; a.rel = "noopener"; });

  var burger = $("burger"), nav = $("nav");
  burger.addEventListener("click", function () {
    var open = !nav.classList.contains("open");
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
  });
  nav.addEventListener("click", function (e) { if (e.target.tagName === "A") { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); } });

  /* ---------- Animação de impressão (camadas a crescer) ---------- */
  (function printLoop() {
    var part = $("part");
    if (!part || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var N = 38, i = 0;
    function width(k) { var y = k / N; return 70 + 60 * Math.sin(y * Math.PI * 1.15 + 0.35) + 18 * Math.sin(y * 9) * 0.3; }
    function step() {
      if (i >= N) { setTimeout(function () { part.innerHTML = ""; i = 0; step(); }, 1800); return; }
      var prev = part.querySelector(".hot"); if (prev) prev.classList.remove("hot");
      var l = document.createElement("i");
      l.style.width = width(i).toFixed(0) + "px";
      l.className = "hot";
      part.appendChild(l);
      i++;
      setTimeout(step, 210);
    }
    step();
  })();

  /* ---------- Orçamento (sem IA) ---------- */
  document.querySelector("[data-empresa]").addEventListener("click", function () { $("q-prod-big").checked = true; });
  $("quote-form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!$("q-name").value.trim() || !$("q-type").value.trim()) { alertField($("q-name").value.trim() ? $("q-type") : $("q-name")); return; }
    var text = WA.quoteMessage({
      name: $("q-name").value, company: $("q-company").value, pieceType: $("q-type").value, dimensions: $("q-dim").value,
      material: $("q-mat").value, color: $("q-color").value, quantity: $("q-qty").value, deadline: $("q-deadline").value,
      production: document.querySelector("input[name=q-prod]:checked").value, description: $("q-desc").value,
    });
    window.open(WA.waLink(text), "_blank", "noopener");
  });
  function alertField(f) { f.focus(); f.style.borderColor = "#ef4444"; setTimeout(function () { f.style.borderColor = ""; }, 2500); }

  /* =========================================================
     CRIADOR 3D COM IA
     ========================================================= */
  var steps = ["step-form", "step-progress", "step-result", "step-failed", "unavailable"];
  function show(id) { steps.forEach(function (s) { $(s).hidden = s !== id; }); }
  var state = { file: null, dataUrl: null, gen: null, timer: null, fails: 0 };

  /* Passo 1: escolher fotografia */
  var drop = $("drop"), input = $("photo");
  input.addEventListener("change", function () { pick(input.files && input.files[0]); });
  ["dragover", "dragenter"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
  ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove("over"); }); });
  drop.addEventListener("drop", function (e) { e.preventDefault(); pick(e.dataTransfer.files && e.dataTransfer.files[0]); });

  function formError(msg) { var p = $("form-error"); p.textContent = msg || ""; p.hidden = !msg; }

  function pick(f) {
    formError("");
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return formError("Use uma imagem JPG, PNG ou WebP.");
    if (f.size > 25 * 1024 * 1024) return formError("A imagem é demasiado grande (máx. 25 MB).");
    state.file = f;
    var img = $("preview");
    img.src = URL.createObjectURL(f);
    img.hidden = false;
    $("drop-empty").hidden = true;
  }

  /** Reduz a fotografia (máx. 1600 px, JPEG) — envio rápido e dentro dos limites. */
  function compress(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var max = 1600, s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        var ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        var q = 0.88, url = c.toDataURL("image/jpeg", q);
        while (url.length > 3.5 * 1024 * 1024 && q > 0.5) { q -= 0.1; url = c.toDataURL("image/jpeg", q); }
        resolve(url);
      };
      img.onerror = function () { reject(new Error("Não foi possível ler a imagem. Experimente outra fotografia.")); };
      img.src = URL.createObjectURL(file);
    });
  }

  function api(path, opts) {
    return fetch(path, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.status === 404 && !data.error) throw Object.assign(new Error("offline"), { offline: true });
        if (!res.ok) throw new Error(data.error || "Erro " + res.status);
        return data;
      });
    });
  }

  $("step-form").addEventListener("submit", function (e) {
    e.preventDefault();
    formError("");
    if (!state.file) return formError("Carregue uma fotografia da peça.");
    if (!$("f-name").value.trim()) return formError("Indique o seu nome.");
    if (!$("f-consent").checked) return formError("Aceite a política de privacidade para continuar.");
    try { localStorage.setItem("alvo-cliente", JSON.stringify({ name: $("f-name").value, phone: $("f-phone").value })); } catch (_) {}

    $("btn-generate").disabled = true;
    progress(0, "A enviar a fotografia…");
    show("step-progress");
    compress(state.file)
      .then(function (dataUrl) {
        state.dataUrl = dataUrl;
        $("progress-photo").src = dataUrl; $("progress-photo").hidden = false;
        return api("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: dataUrl, name: $("f-name").value, phone: $("f-phone").value, description: $("f-desc").value }),
        });
      })
      .then(function (r) { start(r.id); })
      .catch(function (err) {
        $("btn-generate").disabled = false;
        if (err.offline) return show("unavailable");
        show("step-form"); formError(err.message);
      });
  });

  function start(id) {
    var u = new URL(location.href); u.searchParams.set("g", id); u.hash = "criar";
    history.replaceState(null, "", u);
    state.fails = 0;
    progress(0, "Na fila de criação…");
    show("step-progress");
    poll(id);
  }

  var TITLES = { PENDING: "Na fila de criação…", IN_PROGRESS: "A inteligência artificial está a criar o seu modelo 3D…", SUCCEEDED: "A preparar os ficheiros (STL)…" };
  function progress(p, title) {
    $("pct").textContent = p + "%";
    $("ring").style.strokeDashoffset = String(276.5 * (1 - p / 100));
    if (title) $("progress-title").textContent = title;
  }

  function poll(id) {
    clearTimeout(state.timer);
    api("/api/status/" + id)
      .then(function (g) {
        state.fails = 0;
        state.gen = g;
        if (g.status === "FAILED" || g.status === "CANCELED") return fail(g.error || "A criação não foi concluída. Experimente outra fotografia.");
        if (g.files.foto && $("progress-photo").hidden) { $("progress-photo").src = g.files.foto; $("progress-photo").hidden = false; }
        if (g.status === "SUCCEEDED" && g.files.glb) showResult(g);
        else progress(g.progress || 0, TITLES[g.status] || "A processar…");
        if (!(g.status === "SUCCEEDED" && g.archived)) state.timer = setTimeout(function () { poll(id); }, g.status === "SUCCEEDED" ? 1500 : 4000);
      })
      .catch(function (err) {
        if (err.offline) return show("unavailable");
        if (/não encontrada/i.test(err.message)) return fail(err.message);
        if (++state.fails <= 6) state.timer = setTimeout(function () { poll(id); }, 5000);
        else fail(err.message);
      });
  }

  function fail(msg) { $("failed-msg").textContent = msg; show("step-failed"); }

  /* Passo 3: visualizador 3D e downloads */
  var mvLoading;
  function loadModelViewer() {
    if (window.customElements && customElements.get("model-viewer")) return Promise.resolve();
    if (!mvLoading) mvLoading = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.type = "module"; s.src = MODEL_VIEWER;
      s.onload = function () { customElements.whenDefined("model-viewer").then(res); };
      s.onerror = function () { mvLoading = null; rej(); };
      document.head.appendChild(s);
    });
    return mvLoading;
  }

  var shownFor = null;
  function showResult(g) {
    show("step-result");
    renderDownloads(g);
    if (shownFor === g.id) return;
    shownFor = g.id;
    $("order-form").hidden = true;
    $("approve-box").hidden = false;
    $("result-error").hidden = true;
    var v = $("viewer");
    v.innerHTML = '<div class="loading">A carregar o visualizador 3D…</div>';
    loadModelViewer().then(function () {
      v.innerHTML = "";
      var mv = document.createElement("model-viewer");
      mv.setAttribute("src", g.files.glb);
      if (g.files.preview) mv.setAttribute("poster", g.files.preview);
      mv.setAttribute("alt", "Modelo 3D criado a partir da sua fotografia");
      ["camera-controls", "auto-rotate", "ar"].forEach(function (a) { mv.setAttribute(a, ""); });
      mv.setAttribute("ar-modes", "webxr scene-viewer quick-look");
      mv.setAttribute("touch-action", "pan-y");
      mv.setAttribute("shadow-intensity", "1");
      mv.setAttribute("exposure", "1.1");
      v.appendChild(mv);
      var hint = document.createElement("span"); hint.className = "hint"; hint.textContent = "ARRASTE PARA RODAR · PINÇA PARA AMPLIAR";
      v.appendChild(hint);
    }).catch(function () {
      v.innerHTML = g.files.preview ? '<img src="' + g.files.preview + '" alt="Pré-visualização do modelo" style="width:100%;height:100%;object-fit:contain">' : '<div class="loading">Não foi possível carregar o visualizador. Atualize a página.</div>';
    });
  }

  function renderDownloads(g) {
    var d = $("downloads");
    d.innerHTML = '<span class="muted">Descarregar:</span>';
    [["stl", "STL (impressão)"], ["glb", "GLB (3D)"]].forEach(function (f) {
      if (!g.files[f[0]]) return;
      var a = document.createElement("a"); a.href = g.files[f[0]] + "?download=1"; a.textContent = f[1]; d.appendChild(a);
    });
    if (!g.archived) { var s = document.createElement("span"); s.className = "muted small"; s.textContent = "· a preparar o STL…"; d.appendChild(s); }
  }

  $("btn-approve").addEventListener("click", function () {
    $("approve-box").hidden = true;
    $("order-form").hidden = false;
    $("order-form").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("btn-regen").addEventListener("click", function () {
    if (!state.gen) return;
    var btn = this; btn.disabled = true;
    api("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ regenerateFrom: state.gen.id }) })
      .then(function (r) { shownFor = null; start(r.id); })
      .catch(function (err) { var p = $("result-error"); p.textContent = err.message; p.hidden = false; })
      .then(function () { btn.disabled = false; });
  });

  document.querySelectorAll('[data-action="restart"]').forEach(function (b) {
    b.addEventListener("click", function () {
      clearTimeout(state.timer);
      var u = new URL(location.href); u.searchParams.delete("g"); history.replaceState(null, "", u);
      state.gen = null; state.file = null; shownFor = null;
      $("preview").hidden = true; $("drop-empty").hidden = false; input.value = "";
      $("btn-generate").disabled = false;
      show("step-form");
      $("criar").scrollIntoView({ behavior: "smooth" });
    });
  });

  /* Pedido final → WhatsApp com tudo (dados + links do modelo e do STL) */
  $("order-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var g = state.gen; if (!g) return;
    var origin = location.origin;
    var text = WA.orderMessage({
      id: g.id,
      name: $("f-name").value || (saved().name || ""),
      phone: $("f-phone").value || (saved().phone || ""),
      description: $("f-desc").value,
      dimensions: $("o-dim").value, material: $("o-mat").value, color: $("o-color").value, quantity: $("o-qty").value,
      production: document.querySelector("input[name=o-prod]:checked").value, notes: $("o-notes").value,
      viewUrl: origin + "/modelo.html?id=" + g.id,
      stlUrl: g.files.stl ? origin + g.files.stl + "?download=1" : "",
      glbUrl: g.files.glb ? origin + g.files.glb + "?download=1" : "",
      photoUrl: g.files.foto ? origin + g.files.foto : "",
    });
    var url = WA.waLink(text);
    $("order-fallback").href = url;
    $("order-note").hidden = false;
    window.open(url, "_blank", "noopener");
  });

  function saved() { try { return JSON.parse(localStorage.getItem("alvo-cliente") || "{}"); } catch (_) { return {}; } }

  /* Retomar uma criação em curso (página recarregada) */
  (function init() {
    var s = saved();
    if (s.name) $("f-name").value = s.name;
    if (s.phone) $("f-phone").value = s.phone;
    var id = new URLSearchParams(location.search).get("g");
    if (id) start(id);
  })();
})();
