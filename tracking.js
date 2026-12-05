/* Atribución first-touch + tags de publicidad de la landing.

   1) Atribución: guarda UTMs / click ids / landing / referrer en la cookie `lim_attr`
      (.limonada.online, 90 días, SameSite=Lax, Secure) para que la app (app.limonada.online) la
      lea al crear el negocio. MISMA lógica y MISMAS claves que `src/lib/attribution.ts` del repo
      limonada-app: si cambia una, cambia la otra. Es first-touch: no pisa una cookie que ya trae
      campaña paga; una visita directa sin señal no escribe nada.
   2) Tags: Google tag (GA4 + Ads) y Meta Pixel, solo con IDs en tracking-config.js.
   3) Evento `cta_click` al tocar un botón hacia la app (micro-conversión).

   `data-capture-only` en el <script>: solo atribución, sin tags (páginas que redirigen). */
(function () {
  "use strict";
  var COOKIE = "lim_attr";
  var MAX_AGE = 60 * 60 * 24 * 90;
  var MAX_ENCODED = 3500;
  var ROOT = "limonada.online";

  var CONTROL = /[\u0000-\u001f\u007f]/;
  var CLICK_ID = /^[A-Za-z0-9_\-.]+$/;
  function free(max) { return { max: max, ok: function (v) { return !CONTROL.test(v); } }; }
  function id(max) { return { max: max, ok: function (v) { return CLICK_ID.test(v); } }; }
  var RULES = {
    utm_source: free(100), utm_medium: free(100), utm_campaign: free(150),
    utm_term: free(150), utm_content: free(150),
    gclid: id(200), gbraid: id(200), wbraid: id(200), fbclid: id(200),
    fbc: { max: 150, ok: function (v) { return /^fb\.\d\.\d+\.[A-Za-z0-9_\-.]+$/.test(v); } },
    fbp: { max: 100, ok: function (v) { return /^fb\.\d\.\d+\.\d+$/.test(v); } },
    landing: free(200), referrer: free(200)
  };

  function clean(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (typeof raw.ts !== "string" || raw.ts.length > 40 || isNaN(Date.parse(raw.ts))) return null;
    var out = { ts: raw.ts };
    Object.keys(RULES).forEach(function (k) {
      var v = raw[k];
      if (typeof v !== "string") return;
      v = v.trim();
      if (v && v.length <= RULES[k].max && RULES[k].ok(v)) out[k] = v;
    });
    return out;
  }

  function hasPaid(a) {
    return !!(a && (a.utm_source || a.gclid || a.gbraid || a.wbraid || a.fbclid));
  }

  function getCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? m[1] : null;
  }

  function readExisting() {
    var raw = getCookie(COOKIE);
    if (!raw || raw.length > MAX_ENCODED) return null;
    try { return clean(JSON.parse(decodeURIComponent(raw))); } catch (e) { return null; }
  }

  function externalReferrer() {
    if (!document.referrer) return null;
    try {
      var r = new URL(document.referrer);
      if (r.protocol !== "http:" && r.protocol !== "https:") return null;
      var h = r.hostname.toLowerCase();
      if (h === ROOT || h.slice(-(ROOT.length + 1)) === "." + ROOT) return null;
      return r.origin + r.pathname;
    } catch (e) { return null; }
  }

  function capture() {
    var p = new URLSearchParams(location.search);
    var now = new Date();
    var fbclid = p.get("fbclid");
    var referrer = externalReferrer();
    var cand = clean({
      ts: now.toISOString(),
      utm_source: p.get("utm_source"), utm_medium: p.get("utm_medium"),
      utm_campaign: p.get("utm_campaign"), utm_term: p.get("utm_term"),
      utm_content: p.get("utm_content"),
      gclid: p.get("gclid"), gbraid: p.get("gbraid"), wbraid: p.get("wbraid"), fbclid: fbclid,
      fbp: getCookie("_fbp"),
      fbc: getCookie("_fbc") || (fbclid ? "fb.1." + now.getTime() + "." + fbclid : null),
      landing: location.host + location.pathname,
      referrer: referrer
    });
    if (!cand || (!hasPaid(cand) && !referrer)) return; // directa: nada que atribuir
    var existing = readExisting();
    if (existing && (hasPaid(existing) || !hasPaid(cand))) return; // first-touch
    var value = encodeURIComponent(JSON.stringify(cand));
    if (value.length > MAX_ENCODED) return;
    var onRoot = location.hostname === ROOT || location.hostname.slice(-(ROOT.length + 1)) === "." + ROOT;
    document.cookie = COOKIE + "=" + value + "; Max-Age=" + MAX_AGE + "; Path=/; SameSite=Lax" +
      (onRoot ? "; Domain=." + ROOT : "") + (location.protocol === "https:" ? "; Secure" : "");
  }

  try { capture(); } catch (e) { /* medir no puede romper la página */ }

  var script = document.currentScript;
  if (script && script.hasAttribute("data-capture-only")) return;

  var cfg = window.LIMONADA_TRACKING || {};
  // Formato estricto: los IDs terminan en una URL y en el código de los tags.
  var gaId = /^G-[A-Z0-9]{4,15}$/.test(cfg.gaId || "") ? cfg.gaId : "";
  var adsId = /^AW-\d{6,15}$/.test(cfg.adsId || "") ? cfg.adsId : "";
  var pixelId = /^\d{8,20}$/.test(cfg.metaPixelId || "") ? cfg.metaPixelId : "";

  function addScript(src) {
    var s = document.createElement("script");
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  if (gaId || adsId) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    if (gaId) window.gtag("config", gaId);
    if (adsId) window.gtag("config", adsId);
    addScript("https://www.googletagmanager.com/gtag/js?id=" + (gaId || adsId));
  }

  if (pixelId) {
    /* Snippet estándar de Meta. */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("set", "autoConfig", false, pixelId); // sin captura automática de botones/campos
    window.fbq("init", pixelId);
    window.fbq("track", "PageView");
  }

  if (gaId || adsId || pixelId) {
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest && ev.target.closest('a[href^="https://app.limonada.online"]');
      if (!a) return;
      var plan = (a.href.match(/[?&]plan=(\w+)/) || [])[1] || "none";
      if (window.gtag) window.gtag("event", "cta_click", { plan: plan, transport_type: "beacon" });
      if (window.fbq) window.fbq("trackCustom", "CtaClick", { plan: plan });
    });
  }
})();
