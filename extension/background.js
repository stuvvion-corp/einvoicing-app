/* eslint-disable */
var background = (function () {
  "use strict";
  function Bt(e) {
    return e == null || typeof e == "function" ? { main: e } : e;
  }
  const st = "apiExtractionApiKey",
    it = "stuvvionOrganizations",
    ct = "stuvvionSelectedOrgId",
    Re = "stuvvionSyncHistory",
    lt = "stuvvionOverlayDisabled",
    _e = "stuvvionSettings",
    Ht = 200,
    ut = 2,
    Oe = {
      webhookUrl: "",
      browserNotificationsEnabled: !0,
      downloadZipLocally: !0,
    };
  function jt() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : `org-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  async function Be() {
    try {
      const e = await chrome.storage.local.get([it, ct, st]),
        t = e[it] || [],
        o = e[ct];
      if (t.length > 0 && o) {
        const n = t.find((a) => a.id === o);
        return n ? n.apiKey : null;
      }
      return e[st] || null;
    } catch {
      return null;
    }
  }
  async function Wt() {
    try {
      return (await chrome.storage.local.get([Re]))[Re] || [];
    } catch {
      return [];
    }
  }
  async function Vt(e) {
    try {
      const t = await Wt(),
        o = [e, ...t].slice(0, Ht);
      await chrome.storage.local.set({ [Re]: o });
    } catch {}
  }
  function Yt(e) {
    return (
      {
        1: "PURCHASE.BILL",
        2: "PURCHASE.LIQUIDATION",
        3: "PURCHASE.CREDIT_NOTE",
        4: "PURCHASE.DEBIT_NOTE",
        6: "PURCHASE.RETENTION",
      }[e] || "PURCHASE.BILL"
    );
  }
  async function ft() {
    try {
      return !!(await chrome.storage.local.get([lt]))[lt];
    } catch {
      return !1;
    }
  }
  async function Ne() {
    try {
      const t = (await chrome.storage.local.get([_e]))[_e] || {},
        o = { ...Oe, ...t };
      if ((t.settingsSchemaVersion ?? 0) < ut) {
        const n = {
          ...o,
          browserNotificationsEnabled: Oe.browserNotificationsEnabled,
          settingsSchemaVersion: ut,
        };
        return (await chrome.storage.local.set({ [_e]: n }), n);
      }
      return o;
    } catch {
      return { ...Oe };
    }
  }
  const oe = {
      BASE: "https://srienlinea.sri.gob.ec",
      LOGIN: "https://srienlinea.sri.gob.ec/sri-en-linea/contribuyente/perfil",
      POST_LOGIN:
        "https://srienlinea.sri.gob.ec/tuportal-internet/accederAplicacion.jspa?redireccion=57&idGrupo=55",
      LOGOUT: "https://srienlinea.sri.gob.ec/tuportal-internet/salir.jspa",
    },
    Ee = {
      BEFORE_LOGIN: 5e3,
      AUTH_MAX_ATTEMPTS: 30,
      AUTH_ELEMENT_MAX_ATTEMPTS: 20,
      BEFORE_FORM_FILL: 2e3,
      AFTER_MONTH_SELECT: 1e3,
      BETWEEN_DOWNLOADS: 500,
      FORM_FILL_MAX_ATTEMPTS: 15,
      TABLE_WAIT_MAX_ATTEMPTS: 30,
      HUMAN_MIN: 50,
      HUMAN_MAX: 150,
    };
  function fe(e) {
    return new Promise((t) => setTimeout(t, e));
  }
  function eo(e) {
    return new Promise((t) => {
      const o = (n, a) => {
        n === e &&
          a.status === "complete" &&
          (chrome.tabs.onUpdated.removeListener(o), t());
      };
      (chrome.tabs.onUpdated.addListener(o),
        setTimeout(() => {
          (chrome.tabs.onUpdated.removeListener(o), t());
        }, 1e4));
    });
  }
  async function Se(e, t, o = []) {
    return (
      await chrome.scripting.executeScript({
        target: { tabId: e },
        function: t,
        args: o,
      })
    )[0]?.result;
  }
  function to(e, t, o) {
    return new Promise(async (n) => {
      const a = async (l, i) => {
          (l.focus(), (l.value = ""));
          for (let f = 0; f < i.length; f++)
            ((l.value += i[f]),
              l.dispatchEvent(new Event("input", { bubbles: !0 })),
              await new Promise((E) =>
                setTimeout(E, Math.random() * 100 + 50),
              ));
          l.dispatchEvent(new Event("change", { bubbles: !0 }));
        },
        r = async () => {
          const l = document.getElementById("usuario"),
            i = document.getElementById("password"),
            f = document.getElementById("ciAdicional"),
            E = document.getElementById("kc-login");
          if (l && i) {
            if (
              (await a(l, e),
              await new Promise((u) =>
                setTimeout(u, Math.random() * 300 + 300),
              ),
              o)
            ) {
              let u = f,
                g = 0;
              const h = 10;
              for (; !u && g < h;)
                (await new Promise((b) => setTimeout(b, 200)),
                  (u = document.getElementById("ciAdicional")),
                  g++);
              u &&
                (await a(u, o),
                await new Promise((b) =>
                  setTimeout(b, Math.random() * 300 + 300),
                ));
            }
            (await a(i, t),
              await new Promise((u) =>
                setTimeout(u, Math.random() * 500 + 500),
              ),
              E && E.click(),
              n());
          } else setTimeout(r, 500);
        };
      document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", r)
        : r();
    });
  }
  function oo() {
    const e = document.querySelector(".alert.alert-error");
    if (!e) return "";
    const t = e.querySelector(".kc-feedback-text");
    return t ? t.textContent.trim() : (e.textContent || "").trim();
  }
  function no() {
    const e = document.querySelector("sri-datos-contribuyente");
    if (e) {
      const t = e.querySelector(".titulo-perfil"),
        o = e.querySelector(".nombre-contribuyente");
      return {
        autenticado: !0,
        ruc: t ? t.textContent.trim() : "",
        nombre: o ? o.textContent.trim() : "",
      };
    }
    return { autenticado: !1 };
  }
  async function ao(e) {
    let t = 0;
    const o = Ee.AUTH_MAX_ATTEMPTS;
    for (; t < o;)
      try {
        const a = (await chrome.tabs.get(e)).url;
        if (
          (a &&
            !a.includes("/contribuyente/perfil") &&
            !a.includes("/login") &&
            a.includes(oe.BASE)) ||
          (await Se(
            e,
            () =>
              document.querySelector("sri-datos-contribuyente") !== null ||
              document.querySelector('[id="avatar"]') !== null ||
              document.querySelector(".nombre-contribuyente") !== null,
          ))
        )
          return !0;
        (await fe(1e3), t++);
      } catch {
        (await fe(1e3), t++);
      }
    return !1;
  }
  async function ro(e) {
    let t = 0;
    const o = Ee.AUTH_ELEMENT_MAX_ATTEMPTS;
    for (; t < o;)
      try {
        const n = await Se(e, no);
        if (n && n.autenticado) return !0;
        (await fe(500), t++);
      } catch {
        (await fe(500), t++);
      }
    return !1;
  }
  async function so(e, t, o = "", n = {}) {
    const a = n.active !== !1,
      r = n.tabId,
      l = n.windowId,
      i = 3,
      f = 2e3,
      E = (g) =>
        typeof g == "string" &&
        (g.includes("Clave inválida / inactiva.") ||
          g.includes("Clave bloqueada"));
    let u = null;
    for (let g = 1; g <= i; g++)
      try {
        let h;
        if (r) {
          h = await chrome.tabs.get(r);
          const A = h.url || "";
          g > 1 || !A.includes("srienlinea.sri.gob.ec")
            ? await chrome.tabs.update(h.id, { active: a, url: oe.LOGIN })
            : await chrome.tabs.update(h.id, { active: a });
        } else if (l)
          h = await chrome.tabs.create({
            url: oe.LOGIN,
            active: !1,
            windowId: l,
          });
        else {
          const A = await chrome.tabs.query({
            url: "https://srienlinea.sri.gob.ec/*",
          });
          A.length > 0
            ? ((h = A[0]),
              await chrome.tabs.update(h.id, { active: a, url: oe.LOGIN }))
            : (h = await chrome.tabs.create({ url: oe.LOGIN, active: a }));
        }
        if (
          (await eo(h.id),
          await fe(Ee.BEFORE_LOGIN),
          await Se(h.id, to, [e, t, o]),
          await ao(h.id),
          !(await ro(h.id)))
        ) {
          const A = await Se(h.id, oo),
            c =
              A && typeof A == "string" && A.trim()
                ? A.trim()
                : "No se pudo verificar la autenticación";
          throw new Error(c);
        }
        return { success: !0, tabId: h.id, autenticado: !0 };
      } catch (h) {
        if (((u = h), E(h.message))) break;
        g < i && (await fe(f));
      }
    return {
      success: !1,
      error: u?.message ?? "Error en login",
      autenticado: !1,
    };
  }
  const H = {
      DOCS_URL:
        "https://srienlinea.sri.gob.ec/comprobantes-electronicos-internet/pages/consultas/recibidos/comprobantesRecibidos.jsf",
      PAGE_SIZE: 300,
      DELAY_BETWEEN_PAGES_MS: 50,
      DELAY_BETWEEN_DOWNLOADS_MS: 50,
      DELAY_ON_429_MS: 1e3,
      DELAY_ON_ERROR_MS: 2e3,
      MAX_RETRIES_429: 3,
      MAX_RETRIES_HTML: 2,
      MAX_RETRIES_NETWORK: 3,
      BACKOFF_MULTIPLIER: 1.5,
    },
    io = [
      "viewexpiredexception",
      "sesión ha expirado",
      "ha ocurrido un error",
      "session has expired",
      "kc-login",
      'id="login"',
      "/sri-en-linea/contribuyente/perfil",
    ],
    co = 15e3;
  function Te(e) {
    return new Promise((t) => setTimeout(t, e));
  }
  function lo(e) {
    const t = e.toLowerCase();
    return io.some((o) => t.includes(o.toLowerCase()));
  }
  function uo(e) {
    return e.includes("text/html") || e.includes("text/xhtml");
  }
  async function fo(e, t, o = co) {
    const n = new AbortController(),
      a = setTimeout(() => n.abort(), o);
    try {
      const r = await fetch(e, { ...t, signal: n.signal });
      return (clearTimeout(a), r);
    } catch (r) {
      throw (
        clearTimeout(a),
        r.name === "AbortError"
          ? new Error(`[SRIClient] Timeout después de ${o}ms`)
          : r
      );
    }
  }
  function go(e) {
    const t = {
      Cookie: e,
      "Content-Type": "application/x-www-form-urlencoded",
      Connection: "keep-alive",
    };
    async function o(n, a, r = {}) {
      const {
        maxRetries429: l = H.MAX_RETRIES_429,
        maxRetriesHtml: i = H.MAX_RETRIES_HTML,
        maxRetriesNetwork: f = H.MAX_RETRIES_NETWORK,
        expectXml: E = !1,
      } = r;
      let u = 0,
        g = 0,
        h = 0;
      for (;;) {
        let b;
        try {
          b = await fo(n, {
            method: "POST",
            credentials: "include",
            headers: t,
            body: new URLSearchParams(a),
          });
        } catch (s) {
          if ((h++, h > f))
            throw new Error(
              `[SRIClient] Error de red después de ${f} reintentos: ${s.message}`,
            );
          const m = 2e3 * Math.pow(H.BACKOFF_MULTIPLIER, h - 1);
          await Te(m);
          continue;
        }
        if (b.status === 429) {
          if ((u++, u > l))
            throw new Error(
              `[SRIClient] Rate limited (429) después de ${l} reintentos`,
            );
          const s = H.DELAY_ON_429_MS * Math.pow(H.BACKOFF_MULTIPLIER, u - 1);
          await Te(s);
          continue;
        }
        if (b.status >= 500) {
          if ((h++, h > f))
            throw new Error(
              `[SRIClient] Error del servidor ${b.status} después de ${f} reintentos`,
            );
          const s = H.DELAY_ON_ERROR_MS * Math.pow(H.BACKOFF_MULTIPLIER, h - 1);
          await Te(s);
          continue;
        }
        const A = b.headers.get("content-type") || "",
          c = await b.text();
        if (lo(c)) throw new Error("[SRIClient] SESSION_EXPIRED");
        if (E && uo(A)) {
          if ((g++, g > i))
            throw new Error(
              `[SRIClient] SRI devolvió HTML en vez de XML después de ${i} reintentos`,
            );
          const s = H.DELAY_ON_429_MS * Math.pow(H.BACKOFF_MULTIPLIER, g - 1);
          await Te(s);
          continue;
        }
        return { text: c, contentType: A, status: b.status };
      }
    }
    return { post: o };
  }
  async function mo(e, t) {
    const o = [],
      n = [];
    for (const r of e) {
      if (await t.isAborted?.()) throw new Error("SYNC_ABORTED");
      if (r.shouldSkip?.(t)) {
        n.push(r.name);
        continue;
      }
      (await r.execute(t), o.push(r.name));
    }
    return {
      totalDescargados: t.exitosos.size,
      totalFallidos: t.documentos.length - t.exitosos.size,
      exito: t.documentos.length <= t.exitosos.size,
      stepsExecuted: o,
      stepsSkipped: n,
    };
  }
  function po(e) {
    const t = [],
      o = /<update\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/update>/gi;
    let n;
    for (; (n = o.exec(e)) !== null;) {
      let a = n[2];
      const r = a.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
      (r && (a = r[1]), t.push({ id: n[1], content: a }));
    }
    return t;
  }
  function ho(e) {
    if (!e || typeof e != "string")
      throw new Error("[SRIParser] Respuesta vacía o inválida");
    if (!e.includes("partial-response") && !e.includes("<?xml"))
      return { tablaHtml: null, nuevoViewState: null };
    const t = [
      "ViewExpiredException",
      "sesión ha expirado",
      "Ha ocurrido un error",
    ];
    for (const r of t)
      if (e.includes(r)) throw new Error(`[SRIParser] SESSION_EXPIRED: ${r}`);
    let o = null,
      n = null;
    const a = po(e);
    for (const r of a) {
      if (r.id.includes("javax.faces.ViewState")) {
        o = r.content.trim();
        continue;
      }
      !n &&
        r.content.includes("<tr") &&
        (r.content.includes("tablaCompRecibidos") ||
          r.content.includes("<tbody")) &&
        (n = r.content);
    }
    if (!n) {
      for (const r of a)
        if (
          !r.id.includes("javax.faces.ViewState") &&
          (r.content.includes("<tbody") || r.content.includes("<tr"))
        ) {
          n = r.content;
          break;
        }
    }
    return { tablaHtml: n, nuevoViewState: o };
  }
  function wo(e) {
    if (!e) return { RUC_EMISOR: null, RAZON_SOCIAL_EMISOR: "" };
    const t = e.match(/^\d+/),
      o = t ? t[0] : null,
      n = e.replace(/^\d+/, "").trim();
    return { RUC_EMISOR: o, RAZON_SOCIAL_EMISOR: n };
  }
  function yo(e) {
    if (!e || e.trim() === "")
      return { COMPROBANTE: "FACTURA", SERIE_COMPROBANTE: null };
    const t = e.match(/[A-Za-záéíóúÁÉÍÓÚñÑüÜ]+/g),
      o = t ? t.join(" ") : "FACTURA",
      n = e.match(/\b\d{3}-\d{3}-\d{9}\b/);
    return { COMPROBANTE: o, SERIE_COMPROBANTE: n ? n[0] : null };
  }
  function bo(e) {
    return e.replace(/<[^>]*>/g, "").trim();
  }
  function Eo(e) {
    const t = [],
      o = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    let n;
    for (; (n = o.exec(e)) !== null;) t.push(bo(n[1]));
    return t;
  }
  function So(e) {
    if (!e) return [];
    const t = [],
      o = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let n,
      a = 0;
    for (; (n = o.exec(e)) !== null;) {
      if (!n[1].includes("<td") || n[0].includes("ui-datatable-empty-message"))
        continue;
      const l = Eo(n[0]);
      if (l.length < 6) {
        a++;
        continue;
      }
      const i = (l[3] || "").trim();
      if (!i || i.length !== 49) {
        a++;
        continue;
      }
      const { RUC_EMISOR: f, RAZON_SOCIAL_EMISOR: E } = wo(l[1]),
        { COMPROBANTE: u, SERIE_COMPROBANTE: g } = yo(l[2]);
      (t.push({
        CLAVE_ACCESO: i,
        RUC_EMISOR: f,
        RAZON_SOCIAL_EMISOR: E,
        COMPROBANTE: u,
        SERIE_COMPROBANTE: g,
        FECHA_AUTORIZACION: (l[4] || "").trim(),
        FECHA_EMISION: (l[5] || "").trim(),
        IMPORTE_TOTAL: (l[8] || "0.00").trim(),
        NUMERO_AUTORIZACION: i,
        _rowIndex: a,
      }),
        a++);
    }
    return t;
  }
  const To =
    "https://cel.sri.gob.ec/comprobantes-electronicos-ws/AutorizacionComprobantesOffline?WSDL";
  function vo(e) {
    return `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ec="http://ec.gob.sri.ws.autorizacion">
    <soapenv:Header/>
    <soapenv:Body>
        <ec:autorizacionComprobante>
            <claveAccesoComprobante>${e}</claveAccesoComprobante>
        </ec:autorizacionComprobante>
    </soapenv:Body>
</soapenv:Envelope>`;
  }
  function Ao(e) {
    const o = /<autorizacion>([\s\S]*?)<\/autorizacion>/.exec(e);
    if (!o || !o[1]) return null;
    let n = o[1];
    return (
      (n = n.replace(/<comprobante>([\s\S]*?)<\/comprobante>/g, (a, r) => {
        let l = r
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&amp;/g, "&")
          .replace(/&apos;/g, "'")
          .replace(/&quot;/g, '"')
          .replace(/&#xd;/g, "");
        return (
          (l = l.replace(/]]>/g, "]]]]><![CDATA[>")),
          `<comprobante><![CDATA[${l}]]></comprobante>`
        );
      })),
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><autorizacion>${n}</autorizacion>`
    );
  }
  function ko(e) {
    const t = e.match(/<numeroComprobantes>\s*(\d+)\s*<\/numeroComprobantes>/);
    if (!t || t[1] === "0") return !1;
    const o = e.match(/<estado>\s*([^<]+)\s*<\/estado>/);
    return !(!o || o[1].trim() !== "AUTORIZADO");
  }
  async function Co(e, t = 5e3) {
    try {
      const o = new AbortController(),
        n = setTimeout(() => o.abort(), t),
        a = await fetch(To, {
          method: "POST",
          headers: {
            Accept: "application/xml",
            "Content-Type": "application/xml",
          },
          body: vo(e),
          signal: o.signal,
        });
      if ((clearTimeout(n), !a.ok))
        return {
          claveAcceso: e,
          ok: !1,
          content: null,
          error: `HTTP ${a.status}`,
        };
      const r = await a.text();
      if (!ko(r)) {
        const i = r.match(
            /<numeroComprobantes>\s*(\d+)\s*<\/numeroComprobantes>/,
          ),
          f = r.match(/<estado>\s*([^<]+)\s*<\/estado>/),
          E =
            i?.[1] === "0"
              ? "not-found"
              : `estado=${f?.[1]?.trim() || "unknown"}`;
        return { claveAcceso: e, ok: !1, content: null, error: `SOAP:${E}` };
      }
      const l = Ao(r);
      return l
        ? { claveAcceso: e, ok: !0, content: l }
        : {
            claveAcceso: e,
            ok: !1,
            content: null,
            error: "No se pudo extraer XML de respuesta SOAP",
          };
    } catch (o) {
      return {
        claveAcceso: e,
        ok: !1,
        content: null,
        error: o.message || String(o),
      };
    }
  }
  async function Po(e, t = 10, o) {
    const n = new Map(),
      a = [];
    let r = 0;
    const l = Math.min(12e4, Math.max(15e3, e.length * 500)),
      i = 0.1,
      f = Date.now();
    for (let E = 0; E < e.length; E += t) {
      if (Date.now() - f > l) {
        for (let h = E; h < e.length; h++) a.push(e[h]);
        break;
      }
      const u = e.slice(E, E + t),
        g = await Promise.all(u.map((h) => Co(h)));
      for (const h of g)
        (r++,
          h.ok && h.content
            ? n.set(h.claveAcceso, h.content)
            : a.push(h.claveAcceso));
      if ((o?.(n.size, e.length), r >= t)) {
        const h = n.size / r,
          A = r === u.length ? 0.01 : i;
        if (h < A) {
          for (let c = E + t; c < e.length; c++) a.push(e[c]);
          break;
        }
      }
    }
    return (((Date.now() - f) / 1e3).toFixed(1), { exitosos: n, fallidos: a });
  }
  function Ue(e) {
    return new Promise((t) => setTimeout(t, e));
  }
  function xo(e) {
    const t = e
      .split(
        `
`,
      )
      .filter((r) => r.trim().length > 0);
    if (t.length < 2) return [];
    const n = t[0]
      .replace(/\t\t/g, "	")
      .split("	")
      .map((r) => r.trim())
      .indexOf("CLAVE_ACCESO");
    if (n === -1) return [];
    const a = [];
    for (let r = 1; r < t.length; r++) {
      const i = (t[r].replace(/\t\t/g, "	").split("	")[n] || "").trim();
      i.length === 49 && a.push(i);
    }
    return a;
  }
  const Xe = 3;
  async function _o(e, t, o, n) {
    const a = document.getElementById("frmPrincipal:ano"),
      r = document.getElementById("frmPrincipal:mes"),
      l = document.getElementById("frmPrincipal:dia"),
      i = document.getElementById("frmPrincipal:cmbTipoComprobante"),
      f =
        document.getElementById("frmPrincipal:btnConsultarSinRe") ||
        document.getElementById("frmPrincipal:btnBuscar") ||
        document.querySelector('[id$="btnConsultarSinRe"],[id$="btnBuscar"]');
    if (!a || !r || !f) return { completado: !1 };
    const E = String(t),
      u = String(e),
      g = String(o);
    return (
      await A(),
      await new Promise((d) => setTimeout(d, Math.random() * 1e3 + 500)),
      a.value !== u && (await c(a, u)),
      r.value !== E && (await c(r, E)),
      await new Promise((d) => setTimeout(d, 1e3)),
      l && (await s(l, g)),
      i && i.value !== String(n) && (await c(i, String(n))),
      await m(),
      f && (await h(f)),
      { completado: !0 }
    );
    async function h(d) {
      (d.scrollIntoView({ block: "center" }),
        await new Promise((S) => setTimeout(S, 300)),
        d.click());
    }
    async function A() {
      for (let d = 0; d < 30; d++) {
        const w = document.getElementById("dlgpopStatusPrime");
        if (w) {
          if (
            w.classList.contains("ui-overlay-hidden") ||
            w.style.visibility === "hidden" ||
            w.style.display === "none" ||
            window.getComputedStyle(w).visibility === "hidden"
          ) {
            await new Promise((y) => setTimeout(y, 1e3));
            return;
          }
        } else {
          await new Promise((p) => setTimeout(p, 500));
          return;
        }
        await new Promise((p) => setTimeout(p, 500));
      }
    }
    async function c(d, w) {
      (d.scrollIntoView({ behavior: "smooth", block: "center" }),
        await new Promise((p) => setTimeout(p, Math.random() * 300 + 200)),
        d.focus(),
        await new Promise((p) => setTimeout(p, Math.random() * 200 + 150)),
        (d.value = w),
        d.dispatchEvent(new Event("input", { bubbles: !0 })),
        await new Promise((p) => setTimeout(p, Math.random() * 100 + 50)),
        d.dispatchEvent(new Event("change", { bubbles: !0 })),
        await new Promise((p) => setTimeout(p, Math.random() * 100 + 50)),
        d.dispatchEvent(new Event("blur", { bubbles: !0 })),
        await new Promise((p) => setTimeout(p, Math.random() * 400 + 300)));
    }
    async function s(d, w) {
      const p = Array.from(d.options).find((T) => T.value === w);
      if (!p) return;
      (d.scrollIntoView({ behavior: "smooth", block: "center" }),
        await new Promise((T) => setTimeout(T, 300)),
        d.focus(),
        await new Promise((T) => setTimeout(T, 200)),
        d.dispatchEvent(
          new MouseEvent("mousedown", { bubbles: !0, cancelable: !0 }),
        ),
        await new Promise((T) => setTimeout(T, 100)),
        d.dispatchEvent(
          new MouseEvent("mouseup", { bubbles: !0, cancelable: !0 }),
        ),
        await new Promise((T) => setTimeout(T, 100)),
        d.dispatchEvent(
          new MouseEvent("click", { bubbles: !0, cancelable: !0 }),
        ),
        await new Promise((T) => setTimeout(T, 300)),
        Array.from(d.options).forEach((T) => (T.selected = !1)));
      const y = Array.from(d.options).indexOf(p);
      (y >= 0 && (d.selectedIndex = y),
        (d.value = w),
        (p.selected = !0),
        d.dispatchEvent(new Event("input", { bubbles: !0 })),
        await new Promise((T) => setTimeout(T, 100)),
        d.dispatchEvent(new Event("change", { bubbles: !0 })),
        await new Promise((T) => setTimeout(T, 100)),
        d.dispatchEvent(new Event("blur", { bubbles: !0 })),
        await new Promise((T) => setTimeout(T, 300)));
    }
    async function m() {
      let d = 0;
      for (; document.readyState !== "complete" && d < 30;)
        (await new Promise((T) => setTimeout(T, 200)), d++);
      await A();
      const w = document.getElementById("frmPrincipal:ano"),
        p = document.getElementById("frmPrincipal:mes"),
        y =
          document.getElementById("frmPrincipal:btnConsultarSinRe") ||
          document.getElementById("frmPrincipal:btnBuscar") ||
          document.querySelector('[id$="btnConsultarSinRe"],[id$="btnBuscar"]');
      for (d = 0; d < 20;) {
        const T = w && !w.disabled,
          k = p && !p.disabled,
          v = y && !y.disabled;
        if (T && k && v) break;
        (await new Promise((S) => setTimeout(S, 300)), d++);
      }
      await new Promise((T) => setTimeout(T, 500));
    }
  }
  function $e(e) {
    const t = Number(e);
    if (!Number.isFinite(t) || t < 1)
      return { ok: !1, error: "cantidad inválida" };
    const o = document.querySelector(".ui-paginator-rpp-options");
    if (!o || o.tagName !== "SELECT")
      return { ok: !1, error: "select RPP no encontrado" };
    const n = String(Math.floor(t));
    let a = !1;
    for (let r = 0; r < o.options.length; r++)
      if (o.options[r].value === n) {
        a = !0;
        break;
      }
    if (!a) {
      const r = document.createElement("option");
      ((r.value = n), (r.textContent = n), o.appendChild(r));
    }
    return (
      (o.value = n),
      o.dispatchEvent(new Event("input", { bubbles: !0 })),
      o.dispatchEvent(new Event("change", { bubbles: !0 })),
      { ok: !0, seleccionado: parseInt(o.value, 10) }
    );
  }
  function Y(e) {
    return new Promise((t) => setTimeout(t, e));
  }
  function ie(e) {
    return new Promise((t) => {
      const o = (n, a) => {
        n === e &&
          a.status === "complete" &&
          (chrome.tabs.onUpdated.removeListener(o), t());
      };
      (chrome.tabs.onUpdated.addListener(o),
        setTimeout(() => {
          (chrome.tabs.onUpdated.removeListener(o), t());
        }, 1e4));
    });
  }
  async function Oo(e, t, o = []) {
    return (
      await chrome.scripting.executeScript({
        target: { tabId: e },
        function: t,
        args: o,
      })
    )[0]?.result;
  }
  async function Ge(e, t, o, n, a) {
    for (let r = 1; r <= Ee.FORM_FILL_MAX_ATTEMPTS; r++) {
      await Y(1e3);
      const l = await chrome.tabs.get(e).then((f) => f.url);
      if (!l || !l.includes("comprobantesRecibidos.jsf")) continue;
      if ((await Oo(e, _o, [t, o, n, a]))?.completado) return !0;
    }
    return !1;
  }
  async function Fe() {
    try {
      const t = await chrome.cookies.getAll({
        domain: "srienlinea.sri.gob.ec",
      });
      for (const o of t)
        try {
          const a = `${o.secure ? "https://" : "http://"}${o.domain}${o.path}`;
          await chrome.cookies.remove({ url: a, name: o.name });
        } catch {}
    } catch {}
  }
  async function Bo(e) {
    await Fe();
  }
  function mt() {
    const e = [],
      t = document.getElementById("frmPrincipal:tablaCompRecibidos_data"),
      n = document.getElementById("javax.faces.ViewState")?.value || "";
    if (!t) return { rows: e, viewState: n };
    const a = t.querySelectorAll("tr");
    for (let r = 0; r < a.length; r++) {
      const l = a[r].querySelectorAll("td");
      if (l.length < 4) continue;
      const i = l[3]?.textContent?.trim() || "";
      if (i.length !== 49) continue;
      const f = a[r].querySelector('a[id*="lnkXml"]');
      f && e.push({ claveAcceso: i, linkId: f.id });
    }
    return { rows: e, viewState: n };
  }
  function pt(e, t) {
    return Promise.all(
      e.map((o) =>
        fetch(window.location.href, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            frmPrincipal: "frmPrincipal",
            "javax.faces.ViewState": t,
            [o.linkId]: o.linkId,
          }),
          credentials: "same-origin",
        })
          .then((n) => {
            const a = n.headers.get("content-type") || "";
            return n.text().then((r) => {
              if (!(
                a.includes("application/xml") ||
                a.includes("text/xml") ||
                r.includes("<?xml") ||
                r.includes("<autorizacion>")
              ))
                return {
                  claveAcceso: o.claveAcceso,
                  ok: !1,
                  content: null,
                  error: `ct=${a}`,
                };
              const i = /<claveAcceso>\s*(\d{49})\s*<\/claveAcceso>/.exec(r),
                f = i ? i[1] : null;
              return f
                ? f !== o.claveAcceso
                  ? {
                      claveAcceso: o.claveAcceso,
                      ok: !1,
                      content: null,
                      error: `CLAVE_MISMATCH:${f}`,
                    }
                  : { claveAcceso: o.claveAcceso, ok: !0, content: r }
                : {
                    claveAcceso: o.claveAcceso,
                    ok: !1,
                    content: null,
                    error: "CLAVE_NO_DETECTADA",
                  };
            });
          })
          .catch((n) => ({
            claveAcceso: o.claveAcceso,
            ok: !1,
            content: null,
            error: String(n),
          })),
      ),
    );
  }
  function ht() {
    return new Promise((e) => {
      const t = document.querySelector(
        ".ui-paginator-next:not(.ui-state-disabled)",
      );
      if (!t) {
        e({ ok: !1, hasNext: !1 });
        return;
      }
      (t.click(),
        setTimeout(() => {
          const o = document.querySelector(
            ".ui-paginator-next.ui-state-disabled",
          );
          e({ ok: !0, hasNext: !o });
        }, 1500));
    });
  }
  class Lo {
    constructor() {
      this.name = "Tab Download (Old Months)";
    }
    shouldSkip(t) {
      const o = t.documentos.length - t.exitosos.size;
      return t.params.tabId ? (t.documentos.length === 0 ? !1 : o === 0) : !0;
    }
    async execute(t) {
      const o = t.params.tabId;
      t.documentos.length - t.exitosos.size;
      const n = new Set(
          t.documentos
            .filter((u) => !t.exitosos.has(u.CLAVE_ACCESO))
            .map((u) => u.CLAVE_ACCESO),
        ),
        a = t.documentos.length === 0,
        r = [];
      (await chrome.tabs.update(o, { url: oe.POST_LOGIN }),
        await ie(o),
        await Y(2500),
        await Ge(
          o,
          t.filterParams.year,
          t.filterParams.month,
          t.filterParams.day,
          t.filterParams.documentType,
        ),
        await Y(3e3),
        (
          await chrome.scripting.executeScript({
            target: { tabId: o },
            func: $e,
            args: [H.PAGE_SIZE],
            world: "MAIN",
          })
        )[0]?.result?.ok,
        await Y(2500));
      const i =
        t.params.totalDocumentos > 0
          ? Math.max(1, Math.ceil(t.params.totalDocumentos / H.PAGE_SIZE))
          : 50;
      for (let u = 0; u < i && !(!a && n.size === 0); u++) {
        if (await t.isAborted?.()) throw new Error("SYNC_ABORTED");
        const h = (
          await chrome.scripting.executeScript({
            target: { tabId: o },
            func: mt,
            args: [],
            world: "MAIN",
          })
        )[0]?.result;
        if (!h || h.rows.length === 0) break;
        if (a)
          for (const c of h.rows)
            n.has(c.claveAcceso) ||
              t.exitosos.has(c.claveAcceso) ||
              (n.add(c.claveAcceso),
              t.documentos.push({
                CLAVE_ACCESO: c.claveAcceso,
                NUMERO_AUTORIZACION: c.claveAcceso,
              }));
        const b = h.rows.filter((c) => n.has(c.claveAcceso)),
          A = 3;
        for (let c = 0; c < b.length; c += A) {
          const s = b.slice(c, c + A),
            d =
              (
                await chrome.scripting.executeScript({
                  target: { tabId: o },
                  func: pt,
                  args: [s, h.viewState],
                  world: "MAIN",
                })
              )[0]?.result || [];
          for (const w of d) {
            if (w.ok && w.content)
              (t.exitosos.set(w.claveAcceso, w.content),
                n.delete(w.claveAcceso));
            else {
              const p = w.error || "desconocido";
              (p.startsWith("CLAVE_MISMATCH"), r.push(w.claveAcceso));
            }
            t.onProgress?.({
              fase: "descargando",
              actual: t.exitosos.size,
              total: t.params.totalDocumentos,
            });
          }
        }
        if (
          u < i - 1 &&
          !(
            await chrome.scripting.executeScript({
              target: { tabId: o },
              func: ht,
              args: [],
              world: "MAIN",
            })
          )[0]?.result?.ok
        )
          break;
      }
      const f = 3;
      let E = new Set(r);
      for (let u = 1; u <= f && E.size > 0; u++) {
        if (await t.isAborted?.()) throw new Error("SYNC_ABORTED");
        (await chrome.tabs.update(o, { url: oe.POST_LOGIN }),
          await ie(o),
          await Y(2500),
          await Ge(
            o,
            t.filterParams.year,
            t.filterParams.month,
            t.filterParams.day,
            t.filterParams.documentType,
          ),
          await Y(3e3),
          (
            await chrome.scripting.executeScript({
              target: { tabId: o },
              func: $e,
              args: [H.PAGE_SIZE],
              world: "MAIN",
            })
          )[0]?.result?.ok,
          await Y(2500));
        let h = 0;
        for (let b = 0; b < i && E.size !== 0; b++) {
          const c = (
            await chrome.scripting.executeScript({
              target: { tabId: o },
              func: mt,
              args: [],
              world: "MAIN",
            })
          )[0]?.result;
          if (!c || c.rows.length === 0) break;
          const s = c.rows.filter((m) => E.has(m.claveAcceso));
          for (let m = 0; m < s.length; m += 3) {
            const d = s.slice(m, m + 3),
              w = await chrome.scripting.executeScript({
                target: { tabId: o },
                func: pt,
                args: [d, c.viewState],
                world: "MAIN",
              });
            for (const p of w[0]?.result || [])
              if (p.ok && p.content)
                (t.exitosos.set(p.claveAcceso, p.content),
                  E.delete(p.claveAcceso),
                  h++);
              else {
                const y = p.error || "";
                y.startsWith("CLAVE_MISMATCH");
              }
            t.onProgress?.({
              fase: "descargando",
              actual: t.exitosos.size,
              total: t.params.totalDocumentos,
            });
          }
          if (
            b < i - 1 &&
            !(
              await chrome.scripting.executeScript({
                target: { tabId: o },
                func: ht,
                args: [],
                world: "MAIN",
              })
            )[0]?.result?.ok
          )
            break;
        }
        if (h === 0) break;
      }
      E.size > 0;
    }
  }
  var V = Uint8Array,
    J = Uint16Array,
    Ke = Int32Array,
    ze = new V([
      0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5,
      5, 5, 5, 0, 0, 0, 0,
    ]),
    He = new V([
      0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10,
      11, 11, 12, 12, 13, 13, 0, 0,
    ]),
    wt = new V([
      16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15,
    ]),
    yt = function (e, t) {
      for (var o = new J(31), n = 0; n < 31; ++n) o[n] = t += 1 << e[n - 1];
      for (var a = new Ke(o[30]), n = 1; n < 30; ++n)
        for (var r = o[n]; r < o[n + 1]; ++r) a[r] = ((r - o[n]) << 5) | n;
      return { b: o, r: a };
    },
    bt = yt(ze, 2),
    No = bt.b,
    je = bt.r;
  ((No[28] = 258), (je[258] = 28));
  for (
    var Uo = yt(He, 0), Et = Uo.r, We = new J(32768), U = 0;
    U < 32768;
    ++U
  ) {
    var ce = ((U & 43690) >> 1) | ((U & 21845) << 1);
    ((ce = ((ce & 52428) >> 2) | ((ce & 13107) << 2)),
      (ce = ((ce & 61680) >> 4) | ((ce & 3855) << 4)),
      (We[U] = (((ce & 65280) >> 8) | ((ce & 255) << 8)) >> 1));
  }
  for (
    var he = function (e, t, o) {
        for (var n = e.length, a = 0, r = new J(t); a < n; ++a)
          e[a] && ++r[e[a] - 1];
        var l = new J(t);
        for (a = 1; a < t; ++a) l[a] = (l[a - 1] + r[a - 1]) << 1;
        var i;
        if (o) {
          i = new J(1 << t);
          var f = 15 - t;
          for (a = 0; a < n; ++a)
            if (e[a])
              for (
                var E = (a << 4) | e[a],
                  u = t - e[a],
                  g = l[e[a] - 1]++ << u,
                  h = g | ((1 << u) - 1);
                g <= h;
                ++g
              )
                i[We[g] >> f] = E;
        } else
          for (i = new J(n), a = 0; a < n; ++a)
            e[a] && (i[a] = We[l[e[a] - 1]++] >> (15 - e[a]));
        return i;
      },
      le = new V(288),
      U = 0;
    U < 144;
    ++U
  )
    le[U] = 8;
  for (var U = 144; U < 256; ++U) le[U] = 9;
  for (var U = 256; U < 280; ++U) le[U] = 7;
  for (var U = 280; U < 288; ++U) le[U] = 8;
  for (var ve = new V(32), U = 0; U < 32; ++U) ve[U] = 5;
  var Xo = he(le, 9, 0),
    $o = he(ve, 5, 0),
    St = function (e) {
      return ((e + 7) / 8) | 0;
    },
    Tt = function (e, t, o) {
      return (
        (o == null || o > e.length) && (o = e.length),
        new V(e.subarray(t, o))
      );
    },
    Go = [
      "unexpected EOF",
      "invalid block type",
      "invalid length/literal",
      "invalid distance",
      "stream finished",
      "no stream handler",
      ,
      "no callback",
      "invalid UTF-8 data",
      "extra field too long",
      "date not in range 1980-2099",
      "filename too long",
      "stream finishing",
      "invalid zip data",
    ],
    Ae = function (e, t, o) {
      var n = new Error(t || Go[e]);
      if (
        ((n.code = e),
        Error.captureStackTrace && Error.captureStackTrace(n, Ae),
        !o)
      )
        throw n;
      return n;
    },
    ae = function (e, t, o) {
      o <<= t & 7;
      var n = (t / 8) | 0;
      ((e[n] |= o), (e[n + 1] |= o >> 8));
    },
    we = function (e, t, o) {
      o <<= t & 7;
      var n = (t / 8) | 0;
      ((e[n] |= o), (e[n + 1] |= o >> 8), (e[n + 2] |= o >> 16));
    },
    Ve = function (e, t) {
      for (var o = [], n = 0; n < e.length; ++n)
        e[n] && o.push({ s: n, f: e[n] });
      var a = o.length,
        r = o.slice();
      if (!a) return { t: Ct, l: 0 };
      if (a == 1) {
        var l = new V(o[0].s + 1);
        return ((l[o[0].s] = 1), { t: l, l: 1 });
      }
      (o.sort(function (y, T) {
        return y.f - T.f;
      }),
        o.push({ s: -1, f: 25001 }));
      var i = o[0],
        f = o[1],
        E = 0,
        u = 1,
        g = 2;
      for (o[0] = { s: -1, f: i.f + f.f, l: i, r: f }; u != a - 1;)
        ((i = o[o[E].f < o[g].f ? E++ : g++]),
          (f = o[E != u && o[E].f < o[g].f ? E++ : g++]),
          (o[u++] = { s: -1, f: i.f + f.f, l: i, r: f }));
      for (var h = r[0].s, n = 1; n < a; ++n) r[n].s > h && (h = r[n].s);
      var b = new J(h + 1),
        A = qe(o[u - 1], b, 0);
      if (A > t) {
        var n = 0,
          c = 0,
          s = A - t,
          m = 1 << s;
        for (
          r.sort(function (T, k) {
            return b[k.s] - b[T.s] || T.f - k.f;
          });
          n < a;
          ++n
        ) {
          var d = r[n].s;
          if (b[d] > t) ((c += m - (1 << (A - b[d]))), (b[d] = t));
          else break;
        }
        for (c >>= s; c > 0;) {
          var w = r[n].s;
          b[w] < t ? (c -= 1 << (t - b[w]++ - 1)) : ++n;
        }
        for (; n >= 0 && c; --n) {
          var p = r[n].s;
          b[p] == t && (--b[p], ++c);
        }
        A = t;
      }
      return { t: new V(b), l: A };
    },
    qe = function (e, t, o) {
      return e.s == -1
        ? Math.max(qe(e.l, t, o + 1), qe(e.r, t, o + 1))
        : (t[e.s] = o);
    },
    vt = function (e) {
      for (var t = e.length; t && !e[--t];);
      for (
        var o = new J(++t),
          n = 0,
          a = e[0],
          r = 1,
          l = function (f) {
            o[n++] = f;
          },
          i = 1;
        i <= t;
        ++i
      )
        if (e[i] == a && i != t) ++r;
        else {
          if (!a && r > 2) {
            for (; r > 138; r -= 138) l(32754);
            r > 2 &&
              (l(r > 10 ? ((r - 11) << 5) | 28690 : ((r - 3) << 5) | 12305),
              (r = 0));
          } else if (r > 3) {
            for (l(a), --r; r > 6; r -= 6) l(8304);
            r > 2 && (l(((r - 3) << 5) | 8208), (r = 0));
          }
          for (; r--;) l(a);
          ((r = 1), (a = e[i]));
        }
      return { c: o.subarray(0, n), n: t };
    },
    ye = function (e, t) {
      for (var o = 0, n = 0; n < t.length; ++n) o += e[n] * t[n];
      return o;
    },
    At = function (e, t, o) {
      var n = o.length,
        a = St(t + 2);
      ((e[a] = n & 255),
        (e[a + 1] = n >> 8),
        (e[a + 2] = e[a] ^ 255),
        (e[a + 3] = e[a + 1] ^ 255));
      for (var r = 0; r < n; ++r) e[a + r + 4] = o[r];
      return (a + 4 + n) * 8;
    },
    kt = function (e, t, o, n, a, r, l, i, f, E, u) {
      (ae(t, u++, o), ++a[256]);
      for (
        var g = Ve(a, 15),
          h = g.t,
          b = g.l,
          A = Ve(r, 15),
          c = A.t,
          s = A.l,
          m = vt(h),
          d = m.c,
          w = m.n,
          p = vt(c),
          y = p.c,
          T = p.n,
          k = new J(19),
          v = 0;
        v < d.length;
        ++v
      )
        ++k[d[v] & 31];
      for (var v = 0; v < y.length; ++v) ++k[y[v] & 31];
      for (
        var S = Ve(k, 7), C = S.t, X = S.l, O = 19;
        O > 4 && !C[wt[O - 1]];
        --O
      );
      var B = (E + 5) << 3,
        _ = ye(a, le) + ye(r, ve) + l,
        F =
          ye(a, h) +
          ye(r, c) +
          l +
          14 +
          3 * O +
          ye(k, C) +
          2 * k[16] +
          3 * k[17] +
          7 * k[18];
      if (f >= 0 && B <= _ && B <= F) return At(t, u, e.subarray(f, f + E));
      var M, D, K, $;
      if ((ae(t, u, 1 + (F < _)), (u += 2), F < _)) {
        ((M = he(h, b, 0)), (D = h), (K = he(c, s, 0)), ($ = c));
        var L = he(C, X, 0);
        (ae(t, u, w - 257),
          ae(t, u + 5, T - 1),
          ae(t, u + 10, O - 4),
          (u += 14));
        for (var v = 0; v < O; ++v) ae(t, u + 3 * v, C[wt[v]]);
        u += 3 * O;
        for (var R = [d, y], q = 0; q < 2; ++q)
          for (var W = R[q], v = 0; v < W.length; ++v) {
            var I = W[v] & 31;
            (ae(t, u, L[I]),
              (u += C[I]),
              I > 15 && (ae(t, u, (W[v] >> 5) & 127), (u += W[v] >> 12)));
          }
      } else ((M = Xo), (D = le), (K = $o), ($ = ve));
      for (var v = 0; v < i; ++v) {
        var P = n[v];
        if (P > 255) {
          var I = (P >> 18) & 31;
          (we(t, u, M[I + 257]),
            (u += D[I + 257]),
            I > 7 && (ae(t, u, (P >> 23) & 31), (u += ze[I])));
          var x = P & 31;
          (we(t, u, K[x]),
            (u += $[x]),
            x > 3 && (we(t, u, (P >> 5) & 8191), (u += He[x])));
        } else (we(t, u, M[P]), (u += D[P]));
      }
      return (we(t, u, M[256]), u + D[256]);
    },
    Fo = new Ke([
      65540, 131080, 131088, 131104, 262176, 1048704, 1048832, 2114560, 2117632,
    ]),
    Ct = new V(0),
    Ko = function (e, t, o, n, a, r) {
      var l = r.z || e.length,
        i = new V(n + l + 5 * (1 + Math.ceil(l / 7e3)) + a),
        f = i.subarray(n, i.length - a),
        E = r.l,
        u = (r.r || 0) & 7;
      if (t) {
        u && (f[0] = r.r >> 3);
        for (
          var g = Fo[t - 1],
            h = g >> 13,
            b = g & 8191,
            A = (1 << o) - 1,
            c = r.p || new J(32768),
            s = r.h || new J(A + 1),
            m = Math.ceil(o / 3),
            d = 2 * m,
            w = function (me) {
              return (e[me] ^ (e[me + 1] << m) ^ (e[me + 2] << d)) & A;
            },
            p = new Ke(25e3),
            y = new J(288),
            T = new J(32),
            k = 0,
            v = 0,
            S = r.i || 0,
            C = 0,
            X = r.w || 0,
            O = 0;
          S + 2 < l;
          ++S
        ) {
          var B = w(S),
            _ = S & 32767,
            F = s[B];
          if (((c[_] = F), (s[B] = _), X <= S)) {
            var M = l - S;
            if ((k > 7e3 || C > 24576) && (M > 423 || !E)) {
              ((u = kt(e, f, 0, p, y, T, v, C, O, S - O, u)),
                (C = k = v = 0),
                (O = S));
              for (var D = 0; D < 286; ++D) y[D] = 0;
              for (var D = 0; D < 30; ++D) T[D] = 0;
            }
            var K = 2,
              $ = 0,
              L = b,
              R = (_ - F) & 32767;
            if (M > 2 && B == w(S - R))
              for (
                var q = Math.min(h, M) - 1,
                  W = Math.min(32767, S),
                  I = Math.min(258, M);
                R <= W && --L && _ != F;
              ) {
                if (e[S + K] == e[S + K - R]) {
                  for (var P = 0; P < I && e[S + P] == e[S + P - R]; ++P);
                  if (P > K) {
                    if (((K = P), ($ = R), P > q)) break;
                    for (var x = Math.min(R, P - 2), Q = 0, D = 0; D < x; ++D) {
                      var N = (S - R + D) & 32767,
                        z = c[N],
                        ee = (N - z) & 32767;
                      ee > Q && ((Q = ee), (F = N));
                    }
                  }
                }
                ((_ = F), (F = c[_]), (R += (_ - F) & 32767));
              }
            if ($) {
              p[C++] = 268435456 | (je[K] << 18) | Et[$];
              var Z = je[K] & 31,
                G = Et[$] & 31;
              ((v += ze[Z] + He[G]), ++y[257 + Z], ++T[G], (X = S + K), ++k);
            } else ((p[C++] = e[S]), ++y[e[S]]);
          }
        }
        for (S = Math.max(S, X); S < l; ++S) ((p[C++] = e[S]), ++y[e[S]]);
        ((u = kt(e, f, E, p, y, T, v, C, O, S - O, u)),
          E ||
            ((r.r = (u & 7) | (f[(u / 8) | 0] << 3)),
            (u -= 7),
            (r.h = s),
            (r.p = c),
            (r.i = S),
            (r.w = X)));
      } else {
        for (var S = r.w || 0; S < l + E; S += 65535) {
          var te = S + 65535;
          (te >= l && ((f[(u / 8) | 0] = E), (te = l)),
            (u = At(f, u + 1, e.subarray(S, te))));
        }
        r.i = l;
      }
      return Tt(i, 0, n + St(u) + a);
    },
    zo = (function () {
      for (var e = new Int32Array(256), t = 0; t < 256; ++t) {
        for (var o = t, n = 9; --n;) o = (o & 1 && -306674912) ^ (o >>> 1);
        e[t] = o;
      }
      return e;
    })(),
    Ho = function () {
      var e = -1;
      return {
        p: function (t) {
          for (var o = e, n = 0; n < t.length; ++n)
            o = zo[(o & 255) ^ t[n]] ^ (o >>> 8);
          e = o;
        },
        d: function () {
          return ~e;
        },
      };
    },
    jo = function (e, t, o, n, a) {
      if (!a && ((a = { l: 1 }), t.dictionary)) {
        var r = t.dictionary.subarray(-32768),
          l = new V(r.length + e.length);
        (l.set(r), l.set(e, r.length), (e = l), (a.w = r.length));
      }
      return Ko(
        e,
        t.level == null ? 6 : t.level,
        t.mem == null
          ? a.l
            ? Math.ceil(Math.max(8, Math.min(13, Math.log(e.length))) * 1.5)
            : 20
          : 12 + t.mem,
        o,
        n,
        a,
      );
    },
    Pt = function (e, t) {
      var o = {};
      for (var n in e) o[n] = e[n];
      for (var n in t) o[n] = t[n];
      return o;
    },
    j = function (e, t, o) {
      for (; o; ++t) ((e[t] = o), (o >>>= 8));
    };
  function Wo(e, t) {
    return jo(e, t || {}, 0, 0);
  }
  var It = function (e, t, o, n) {
      for (var a in e) {
        var r = e[a],
          l = t + a,
          i = n;
        (Array.isArray(r) && ((i = Pt(n, r[1])), (r = r[0])),
          r instanceof V
            ? (o[l] = [r, i])
            : ((o[(l += "/")] = [new V(0), i]), It(r, l, o, n)));
      }
    },
    xt = typeof TextEncoder < "u" && new TextEncoder(),
    Vo = typeof TextDecoder < "u" && new TextDecoder(),
    qo = 0;
  try {
    (Vo.decode(Ct, { stream: !0 }), (qo = 1));
  } catch {}
  function Ye(e, t) {
    var o;
    if (xt) return xt.encode(e);
    for (
      var n = e.length,
        a = new V(e.length + (e.length >> 1)),
        r = 0,
        l = function (E) {
          a[r++] = E;
        },
        o = 0;
      o < n;
      ++o
    ) {
      if (r + 5 > a.length) {
        var i = new V(r + 8 + ((n - o) << 1));
        (i.set(a), (a = i));
      }
      var f = e.charCodeAt(o);
      f < 128 || t
        ? l(f)
        : f < 2048
          ? (l(192 | (f >> 6)), l(128 | (f & 63)))
          : f > 55295 && f < 57344
            ? ((f = (65536 + (f & 1047552)) | (e.charCodeAt(++o) & 1023)),
              l(240 | (f >> 18)),
              l(128 | ((f >> 12) & 63)),
              l(128 | ((f >> 6) & 63)),
              l(128 | (f & 63)))
            : (l(224 | (f >> 12)), l(128 | ((f >> 6) & 63)), l(128 | (f & 63)));
    }
    return Tt(a, 0, r);
  }
  var Ze = function (e) {
      var t = 0;
      if (e)
        for (var o in e) {
          var n = e[o].length;
          (n > 65535 && Ae(9), (t += n + 4));
        }
      return t;
    },
    Mt = function (e, t, o, n, a, r, l, i) {
      var f = n.length,
        E = o.extra,
        u = i && i.length,
        g = Ze(E);
      (j(e, t, l != null ? 33639248 : 67324752),
        (t += 4),
        l != null && ((e[t++] = 20), (e[t++] = o.os)),
        (e[t] = 20),
        (t += 2),
        (e[t++] = (o.flag << 1) | (r < 0 && 8)),
        (e[t++] = a && 8),
        (e[t++] = o.compression & 255),
        (e[t++] = o.compression >> 8));
      var h = new Date(o.mtime == null ? Date.now() : o.mtime),
        b = h.getFullYear() - 1980;
      if (
        ((b < 0 || b > 119) && Ae(10),
        j(
          e,
          t,
          (b << 25) |
            ((h.getMonth() + 1) << 21) |
            (h.getDate() << 16) |
            (h.getHours() << 11) |
            (h.getMinutes() << 5) |
            (h.getSeconds() >> 1),
        ),
        (t += 4),
        r != -1 &&
          (j(e, t, o.crc),
          j(e, t + 4, r < 0 ? -r - 2 : r),
          j(e, t + 8, o.size)),
        j(e, t + 12, f),
        j(e, t + 14, g),
        (t += 16),
        l != null &&
          (j(e, t, u), j(e, t + 6, o.attrs), j(e, t + 10, l), (t += 14)),
        e.set(n, t),
        (t += f),
        g)
      )
        for (var A in E) {
          var c = E[A],
            s = c.length;
          (j(e, t, +A), j(e, t + 2, s), e.set(c, t + 4), (t += 4 + s));
        }
      return (u && (e.set(i, t), (t += u)), t);
    },
    Yo = function (e, t, o, n, a) {
      (j(e, t, 101010256),
        j(e, t + 8, o),
        j(e, t + 10, o),
        j(e, t + 12, n),
        j(e, t + 16, a));
    };
  function Zo(e, t) {
    t || (t = {});
    var o = {},
      n = [];
    It(e, "", o, t);
    var a = 0,
      r = 0;
    for (var l in o) {
      var i = o[l],
        f = i[0],
        E = i[1],
        u = E.level == 0 ? 0 : 8,
        g = Ye(l),
        h = g.length,
        b = E.comment,
        A = b && Ye(b),
        c = A && A.length,
        s = Ze(E.extra);
      h > 65535 && Ae(11);
      var m = u ? Wo(f, E) : f,
        d = m.length,
        w = Ho();
      (w.p(f),
        n.push(
          Pt(E, {
            size: f.length,
            crc: w.d(),
            c: m,
            f: g,
            m: A,
            u: h != l.length || (A && b.length != c),
            o: a,
            compression: u,
          }),
        ),
        (a += 30 + h + s + d),
        (r += 76 + 2 * (h + s) + (c || 0) + d));
    }
    for (var p = new V(r + 22), y = a, T = r - a, k = 0; k < n.length; ++k) {
      var g = n[k];
      Mt(p, g.o, g, g.f, g.u, g.c.length);
      var v = 30 + g.f.length + Ze(g.extra);
      (p.set(g.c, g.o + v),
        Mt(p, a, g, g.f, g.u, g.c.length, g.o, g.m),
        (a += 16 + v + (g.m ? g.m.length : 0)));
    }
    return (Yo(p, a, n.length, T, y), p);
  }
  class Jo {
    constructor() {
      this.name = "Package ZIP";
    }
    shouldSkip(t) {
      return t.exitosos.size === 0;
    }
    async execute(t) {
      const { params: o, exitosos: n } = t,
        a = String(o.mes).padStart(2, "0"),
        r = o.dia === "0" ? "00" : String(o.dia).padStart(2, "0");
      ((t.zipFilename = `${o.taxpayerId}-${o.ano}-${a}-${r}.zip`),
        t.onProgress?.({ fase: "empaquetando", total: n.size }));
      const l = {};
      for (const [i, f] of n) l[`${i}.xml`] = Ye(f);
      t.zipData = Zo(l);
    }
  }
  class Qo {
    constructor() {
      this.name = "Queue for e-Invoice";
    }
    shouldSkip(t) {
      return t.documentos.length === 0;
    }
    async execute(t) {
      await globalThis.STUVVION.addPending(
        t.params.taxpayerId,
        t.documentos.map((o) => o.CLAVE_ACCESO),
      );
    }
  }
  class en {
    constructor() {
      this.name = "Local Download";
    }
    shouldSkip(t) {
      return t.zipData === null;
    }
    async execute(t) {
      if (!(await Ne()).downloadZipLocally) return;
      const { zipData: n, zipFilename: a } = t;
      if (!n) return;
      const r = 8192;
      let l = "";
      for (let f = 0; f < n.length; f += r) {
        const E = n.subarray(f, Math.min(f + r, n.length));
        for (let u = 0; u < E.length; u++) l += String.fromCharCode(E[u]);
      }
      const i = `data:application/zip;base64,${btoa(l)}`;
      await chrome.downloads.download({ url: i, filename: a, saveAs: !1 });
    }
  }
  const tn = [new Lo(), new Jo(), new Qo(), new en()];
  function on(e) {
    const t = go(e.cookiesString);
    return {
      params: e,
      client: t,
      url: H.DOCS_URL,
      filterParams: {
        year: e.ano,
        month: e.mes,
        day: e.dia,
        documentType: e.tipoComprobante,
      },
      viewState: e.viewState,
      documentos: [],
      exitosos: new Map(),
      fallidosSoap: [],
      zipData: null,
      zipFilename: "",
      onProgress: e.onProgress,
      isAborted: e.isAborted,
    };
  }
  async function nn(e) {
    const t = on(e),
      o = await mo(tn, t);
    return {
      totalDescargados: o.totalDescargados,
      totalFallidos: o.totalFallidos,
      exito: o.exito,
    };
  }
  function ke(e) {
    return new Promise(function (t) {
      setTimeout(t, e);
    });
  }
  function an(e) {
    if (!e) return !1;
    if (e.dia && e.dia !== "0") return !0;
    const t = new Date(),
      o = parseInt(String(e.ano), 10),
      n = parseInt(String(e.mes), 10);
    return Number.isNaN(o) ||
      Number.isNaN(n) ||
      t.getFullYear() !== o ||
      t.getMonth() + 1 !== n
      ? !1
      : t.getDate() < 30;
  }
  async function re(e, t, o = [], n = {}) {
    return (
      await chrome.scripting.executeScript({
        target: { tabId: e },
        func: t,
        args: o,
        ...(n.world && { world: n.world }),
      })
    )[0]?.result;
  }
  const Ce = "No existen datos para los parámetros ingresados";
  function Je() {
    const e = "No existen datos para los parámetros",
      t = document.querySelector(".ui-messages-warn");
    return t && (t.textContent || t.innerText || "").trim().indexOf(e) !== -1
      ? !0
      : (
          (document.body &&
            (document.body.innerText || document.body.textContent || "")) ||
          ""
        ).indexOf(e) !== -1;
  }
  function Qe() {
    const e = "No existen datos para los parámetros",
      t = document.querySelector(".ui-messages-warn");
    let o = !1,
      n = "";
    return (
      t &&
        ((o = !0),
        (n = (t.textContent || t.innerText || "").trim().substring(0, 200))),
      {
        sinDatos:
          (
            (document.body &&
              (document.body.innerText || document.body.textContent || "")) ||
            ""
          ).indexOf(e) !== -1 ||
          (o && n.indexOf(e) !== -1),
      }
    );
  }
  function rn() {
    const e = ["Captcha incorrecta", "No se pudo validar el captcha"],
      t = document.querySelectorAll(".ui-messages-warn-summary");
    for (let n = 0; n < t.length; n++) {
      const a = (t[n].textContent || t[n].innerText || "").trim();
      for (const r of e) if (a.indexOf(r) !== -1) return !0;
    }
    const o = document.querySelectorAll(".alert");
    for (let n = 0; n < o.length; n++) {
      const a = (o[n].textContent || o[n].innerText || "").trim();
      for (const r of e) if (a.indexOf(r) !== -1) return !0;
    }
    return !1;
  }
  function sn() {
    var e = document.getElementById("frmPrincipal:tablaCompRecibidos_data");
    if (!e) return !1;
    for (var t = e.querySelectorAll("tr"), o = 0; o < t.length; o++) {
      var n = t[o].querySelectorAll("td");
      if (
        n.length > 0 &&
        !t[o].classList.contains("ui-datatable-empty-message")
      )
        return !0;
    }
    return !1;
  }
  async function cn(e, t) {
    const a = (r) => re(e, r, [], { world: "MAIN" }).catch(() => re(e, r));
    for (let r = 1; r <= 10; r++) {
      if (await a(rn)) throw new Error("CAPTCHA_FAILED");
      let i = !1;
      const f = await a(Qe).catch(() => null);
      if (
        (f && typeof f == "object" && typeof f.sinDatos == "boolean"
          ? (i = f.sinDatos)
          : (i = (await a(Je)) === !0),
        i)
      )
        throw new Error(Ce);
      if (await re(e, sn)) return !0;
      await ke(2e3);
    }
    return !1;
  }
  function ln() {
    const e = document.getElementById("javax.faces.ViewState"),
      t = e ? e.value : null;
    let o = 0;
    if (
      typeof globalThis.__stuvvionTotalRecords == "number" &&
      globalThis.__stuvvionTotalRecords > 0
    )
      o = globalThis.__stuvvionTotalRecords;
    else if (typeof globalThis.PF == "function")
      try {
        const n = globalThis.PF("wdvTablaRecibidos");
        if (n && n.cfg && n.cfg.paginator) {
          const a = n.cfg.paginator.rowCount;
          typeof a == "number" && a > 0 && (o = a);
        }
      } catch {}
    return { viewState: t, totalDocumentos: o };
  }
  function un() {
    typeof globalThis < "u" && (globalThis.__stuvvionTotalRecords = 0);
  }
  function et(e) {
    if (typeof window > "u" || !window.document) {
      try {
        const o = e;
      } catch {}
      return;
    }
    try {
      chrome.runtime
        .sendMessage({ action: "logPageData", data: e })
        .catch(() => {});
    } catch {}
  }
  async function dn(e, t) {
    try {
      try {
        await re(e, un, [], { world: "MAIN" });
      } catch {}
      await ke(5e3);
      let n = !1;
      try {
        n = await cn(e);
      } catch (c) {
        throw (c && c.message === Ce) || (c && c.message === "CAPTCHA_FAILED")
          ? c
          : new Error(
              "Tabla de comprobantes no encontrada tras el tiempo de espera",
            );
      }
      const a = (c) => re(e, c, [], { world: "MAIN" }).catch(() => re(e, c));
      if (!n) {
        let c = !1;
        const s = await a(Qe).catch(() => null);
        throw (
          s && typeof s == "object" && typeof s.sinDatos == "boolean"
            ? (c = s.sinDatos)
            : (c = (await a(Je)) === !0),
          c
            ? new Error(Ce)
            : new Error(
                "Tabla de comprobantes no encontrada tras el tiempo de espera",
              )
        );
      }
      await ke(500);
      let r = !1;
      const l = await a(Qe).catch(() => null);
      if (
        (l && typeof l == "object" && typeof l.sinDatos == "boolean"
          ? (r = l.sinDatos)
          : (r = (await a(Je)) === !0),
        r)
      )
        throw new Error(Ce);
      try {
        const c = await re(e, $e, [H.PAGE_SIZE], { world: "MAIN" });
        c && c.ok ? await ke(2e3) : c && c.error;
      } catch {}
      const i = await re(e, ln, [], { world: "MAIN" });
      if (!i || typeof i != "object") {
        const c = await chrome.tabs.get(e).then((p) => p.url),
          s = c ? new URL(c).hostname : "srienlinea.sri.gob.ec",
          m = await chrome.cookies.getAll({ domain: s }),
          d = m.map((p) => `${p.name}=${p.value}`).join("; "),
          w = {
            viewState: null,
            cookies: m.map((p) => ({
              name: p.name,
              value: p.value,
              domain: p.domain,
              path: p.path,
            })),
            cookiesString: d,
            totalDocumentos: 0,
          };
        et({ ...w, _error: "datosDOM vacío o inválido", _raw: i });
        return w;
      }
      const f = await chrome.tabs.get(e).then((c) => c.url),
        E = f ? new URL(f).hostname : "srienlinea.sri.gob.ec",
        u = await chrome.cookies.getAll({ domain: E }),
        g = u.map((c) => `${c.name}=${c.value}`).join("; "),
        h = i.totalDocumentos || 0,
        b = {
          viewState: i.viewState || null,
          cookies: u.map((c) => ({
            name: c.name,
            value: c.value,
            domain: c.domain,
            path: c.path,
          })),
          cookiesString: g,
          totalDocumentos: h,
        };
      if (
        (et(b),
        t &&
          t.ano &&
          t.tipoComprobante &&
          b.viewState &&
          b.cookiesString)
      )
        try {
          const c = await nn({
            viewState: b.viewState,
            cookiesString: b.cookiesString,
            totalDocumentos: b.totalDocumentos,
            ano: t.ano,
            mes: t.mes,
            dia: t.dia,
            tipoComprobante: t.tipoComprobante,
            taxpayerId: t.taxpayerId,
            apiKey: t.apiKey,
            type: t.type,
            startDownloadAt: t.startDownloadAt,
            tabId: t._overlayTabId,
            isAborted: t.isAborted ?? null,
            onProgress: (s) => {
              if (
                s.fase === "soap" ||
                s.fase === "descargando" ||
                s.fase === "reintentando"
              ) {
                const m = s.actual || 0,
                  d = s.total || b.totalDocumentos;
                (chrome.runtime
                  .sendMessage({
                    type: "SYNC_DOWNLOAD_PROGRESS",
                    id: t.taxpayerId,
                    current: m,
                    total: d,
                  })
                  .catch(() => {}),
                  t._overlayTabId &&
                    chrome.tabs
                      .sendMessage(t._overlayTabId, {
                        type: "sync-download-progress",
                        current: m,
                        total: d,
                      })
                      .catch(() => {}));
              }
            },
          });
          if (c.totalDescargados === 0 && c.totalFallidos === 0)
            throw new Error(
              "Extracción vacía: el SRI mostró comprobantes pero no se pudo leer la lista (0/0)",
            );
          b._descarga = c;
        } catch (c) {
          throw c;
        }
      else if (t)
      try {
        await re(
          e,
          function (c) {
            try {
              var s = typeof c == "string" ? JSON.parse(c) : c;
            } catch {}
          },
          [JSON.stringify(b)],
        );
      } catch {}
      return b;
    } catch (o) {
      throw (
        et({
          viewState: null,
          cookies: [],
          cookiesString: "",
          totalDocumentos: 0,
          _error: String(o && o.message),
          _stack: o && o.stack,
        }),
        o
      );
    }
  }
  function fn(e) {
    return e &&
      e.__esModule &&
      Object.prototype.hasOwnProperty.call(e, "default")
      ? e.default
      : e;
  }
  var tt = { exports: {} },
    Dt;
  function gn() {
    return (
      Dt ||
        ((Dt = 1),
        (function (e, t) {
          (function (o) {
            function a(c) {
              const s = new Uint32Array([
                1116352408, 1899447441, 3049323471, 3921009573, 961987163,
                1508970993, 2453635748, 2870763221, 3624381080, 310598401,
                607225278, 1426881987, 1925078388, 2162078206, 2614888103,
                3248222580, 3835390401, 4022224774, 264347078, 604807628,
                770255983, 1249150122, 1555081692, 1996064986, 2554220882,
                2821834349, 2952996808, 3210313671, 3336571891, 3584528711,
                113926993, 338241895, 666307205, 773529912, 1294757372,
                1396182291, 1695183700, 1986661051, 2177026350, 2456956037,
                2730485921, 2820302411, 3259730800, 3345764771, 3516065817,
                3600352804, 4094571909, 275423344, 430227734, 506948616,
                659060556, 883997877, 958139571, 1322822218, 1537002063,
                1747873779, 1955562222, 2024104815, 2227730452, 2361852424,
                2428436474, 2756734187, 3204031479, 3329325298,
              ]);
              let m = 1779033703,
                d = 3144134277,
                w = 1013904242,
                p = 2773480762,
                y = 1359893119,
                T = 2600822924,
                k = 528734635,
                v = 1541459225;
              const S = new Uint32Array(64);
              function C(D) {
                let K = 0,
                  $ = D.length;
                for (; $ >= 64;) {
                  let L = m,
                    R = d,
                    q = w,
                    W = p,
                    I = y,
                    P = T,
                    x = k,
                    Q = v,
                    N,
                    z,
                    ee,
                    Z,
                    G;
                  for (z = 0; z < 16; z++)
                    ((ee = K + z * 4),
                      (S[z] =
                        ((D[ee] & 255) << 24) |
                        ((D[ee + 1] & 255) << 16) |
                        ((D[ee + 2] & 255) << 8) |
                        (D[ee + 3] & 255)));
                  for (z = 16; z < 64; z++)
                    ((N = S[z - 2]),
                      (Z =
                        ((N >>> 17) | (N << 15)) ^
                        ((N >>> 19) | (N << 13)) ^
                        (N >>> 10)),
                      (N = S[z - 15]),
                      (G =
                        ((N >>> 7) | (N << 25)) ^
                        ((N >>> 18) | (N << 14)) ^
                        (N >>> 3)),
                      (S[z] =
                        (((Z + S[z - 7]) | 0) + ((G + S[z - 16]) | 0)) | 0));
                  for (z = 0; z < 64; z++)
                    ((Z =
                      ((((((I >>> 6) | (I << 26)) ^
                        ((I >>> 11) | (I << 21)) ^
                        ((I >>> 25) | (I << 7))) +
                        ((I & P) ^ (~I & x))) |
                        0) +
                        ((Q + ((s[z] + S[z]) | 0)) | 0)) |
                      0),
                      (G =
                        ((((L >>> 2) | (L << 30)) ^
                          ((L >>> 13) | (L << 19)) ^
                          ((L >>> 22) | (L << 10))) +
                          ((L & R) ^ (L & q) ^ (R & q))) |
                        0),
                      (Q = x),
                      (x = P),
                      (P = I),
                      (I = (W + Z) | 0),
                      (W = q),
                      (q = R),
                      (R = L),
                      (L = (Z + G) | 0));
                  ((m = (m + L) | 0),
                    (d = (d + R) | 0),
                    (w = (w + q) | 0),
                    (p = (p + W) | 0),
                    (y = (y + I) | 0),
                    (T = (T + P) | 0),
                    (k = (k + x) | 0),
                    (v = (v + Q) | 0),
                    (K += 64),
                    ($ -= 64));
                }
              }
              C(c);
              let X,
                O = c.length % 64,
                B = (c.length / 536870912) | 0,
                _ = c.length << 3,
                F = O < 56 ? 56 : 120,
                M = c.slice(c.length - O, c.length);
              for (M.push(128), X = O + 1; X < F; X++) M.push(0);
              return (
                M.push((B >>> 24) & 255),
                M.push((B >>> 16) & 255),
                M.push((B >>> 8) & 255),
                M.push((B >>> 0) & 255),
                M.push((_ >>> 24) & 255),
                M.push((_ >>> 16) & 255),
                M.push((_ >>> 8) & 255),
                M.push((_ >>> 0) & 255),
                C(M),
                [
                  (m >>> 24) & 255,
                  (m >>> 16) & 255,
                  (m >>> 8) & 255,
                  (m >>> 0) & 255,
                  (d >>> 24) & 255,
                  (d >>> 16) & 255,
                  (d >>> 8) & 255,
                  (d >>> 0) & 255,
                  (w >>> 24) & 255,
                  (w >>> 16) & 255,
                  (w >>> 8) & 255,
                  (w >>> 0) & 255,
                  (p >>> 24) & 255,
                  (p >>> 16) & 255,
                  (p >>> 8) & 255,
                  (p >>> 0) & 255,
                  (y >>> 24) & 255,
                  (y >>> 16) & 255,
                  (y >>> 8) & 255,
                  (y >>> 0) & 255,
                  (T >>> 24) & 255,
                  (T >>> 16) & 255,
                  (T >>> 8) & 255,
                  (T >>> 0) & 255,
                  (k >>> 24) & 255,
                  (k >>> 16) & 255,
                  (k >>> 8) & 255,
                  (k >>> 0) & 255,
                  (v >>> 24) & 255,
                  (v >>> 16) & 255,
                  (v >>> 8) & 255,
                  (v >>> 0) & 255,
                ]
              );
            }
            function r(c, s, m) {
              c = c.length <= 64 ? c : a(c);
              const d = 64 + s.length + 4,
                w = new Array(d),
                p = new Array(64);
              let y,
                T = [];
              for (y = 0; y < 64; y++) w[y] = 54;
              for (y = 0; y < c.length; y++) w[y] ^= c[y];
              for (y = 0; y < s.length; y++) w[64 + y] = s[y];
              for (y = d - 4; y < d; y++) w[y] = 0;
              for (y = 0; y < 64; y++) p[y] = 92;
              for (y = 0; y < c.length; y++) p[y] ^= c[y];
              function k() {
                for (let v = d - 1; v >= d - 4; v--) {
                  if ((w[v]++, w[v] <= 255)) return;
                  w[v] = 0;
                }
              }
              for (; m >= 32;)
                (k(), (T = T.concat(a(p.concat(a(w))))), (m -= 32));
              return (
                m > 0 && (k(), (T = T.concat(a(p.concat(a(w))).slice(0, m)))),
                T
              );
            }
            function l(c, s, m, d, w) {
              let p;
              for (u(c, (2 * m - 1) * 16, w, 0, 16), p = 0; p < 2 * m; p++)
                (E(c, p * 16, w, 16), f(w, d), u(w, 0, c, s + p * 16, 16));
              for (p = 0; p < m; p++) u(c, s + p * 2 * 16, c, p * 16, 16);
              for (p = 0; p < m; p++)
                u(c, s + (p * 2 + 1) * 16, c, (p + m) * 16, 16);
            }
            function i(c, s) {
              return (c << s) | (c >>> (32 - s));
            }
            function f(c, s) {
              u(c, 0, s, 0, 16);
              for (let m = 8; m > 0; m -= 2)
                ((s[4] ^= i(s[0] + s[12], 7)),
                  (s[8] ^= i(s[4] + s[0], 9)),
                  (s[12] ^= i(s[8] + s[4], 13)),
                  (s[0] ^= i(s[12] + s[8], 18)),
                  (s[9] ^= i(s[5] + s[1], 7)),
                  (s[13] ^= i(s[9] + s[5], 9)),
                  (s[1] ^= i(s[13] + s[9], 13)),
                  (s[5] ^= i(s[1] + s[13], 18)),
                  (s[14] ^= i(s[10] + s[6], 7)),
                  (s[2] ^= i(s[14] + s[10], 9)),
                  (s[6] ^= i(s[2] + s[14], 13)),
                  (s[10] ^= i(s[6] + s[2], 18)),
                  (s[3] ^= i(s[15] + s[11], 7)),
                  (s[7] ^= i(s[3] + s[15], 9)),
                  (s[11] ^= i(s[7] + s[3], 13)),
                  (s[15] ^= i(s[11] + s[7], 18)),
                  (s[1] ^= i(s[0] + s[3], 7)),
                  (s[2] ^= i(s[1] + s[0], 9)),
                  (s[3] ^= i(s[2] + s[1], 13)),
                  (s[0] ^= i(s[3] + s[2], 18)),
                  (s[6] ^= i(s[5] + s[4], 7)),
                  (s[7] ^= i(s[6] + s[5], 9)),
                  (s[4] ^= i(s[7] + s[6], 13)),
                  (s[5] ^= i(s[4] + s[7], 18)),
                  (s[11] ^= i(s[10] + s[9], 7)),
                  (s[8] ^= i(s[11] + s[10], 9)),
                  (s[9] ^= i(s[8] + s[11], 13)),
                  (s[10] ^= i(s[9] + s[8], 18)),
                  (s[12] ^= i(s[15] + s[14], 7)),
                  (s[13] ^= i(s[12] + s[15], 9)),
                  (s[14] ^= i(s[13] + s[12], 13)),
                  (s[15] ^= i(s[14] + s[13], 18)));
              for (let m = 0; m < 16; ++m) c[m] += s[m];
            }
            function E(c, s, m, d) {
              for (let w = 0; w < d; w++) m[w] ^= c[s + w];
            }
            function u(c, s, m, d, w) {
              for (; w--;) m[d++] = c[s++];
            }
            function g(c) {
              if (!c || typeof c.length != "number") return !1;
              for (let s = 0; s < c.length; s++) {
                const m = c[s];
                if (typeof m != "number" || m % 1 || m < 0 || m >= 256)
                  return !1;
              }
              return !0;
            }
            function h(c, s) {
              if (typeof c != "number" || c % 1)
                throw new Error("invalid " + s);
              return c;
            }
            function b(c, s, m, d, w, p, y) {
              if (
                ((m = h(m, "N")),
                (d = h(d, "r")),
                (w = h(w, "p")),
                (p = h(p, "dkLen")),
                m === 0 || (m & (m - 1)) !== 0)
              )
                throw new Error("N must be power of 2");
              if (m > 167772159921875e-7 / d) throw new Error("N too large");
              if (d > 167772159921875e-7 / w) throw new Error("r too large");
              if (!g(c)) throw new Error("password must be an array or buffer");
              if (((c = Array.prototype.slice.call(c)), !g(s)))
                throw new Error("salt must be an array or buffer");
              s = Array.prototype.slice.call(s);
              let T = r(c, s, w * 128 * d);
              const k = new Uint32Array(w * 32 * d);
              for (let I = 0; I < k.length; I++) {
                const P = I * 4;
                k[I] =
                  ((T[P + 3] & 255) << 24) |
                  ((T[P + 2] & 255) << 16) |
                  ((T[P + 1] & 255) << 8) |
                  ((T[P + 0] & 255) << 0);
              }
              const v = new Uint32Array(64 * d),
                S = new Uint32Array(32 * d * m),
                C = 32 * d,
                X = new Uint32Array(16),
                O = new Uint32Array(16),
                B = w * m * 2;
              let _ = 0,
                F = null,
                M = !1,
                D = 0,
                K = 0,
                $,
                L;
              const R = y ? parseInt(1e3 / d) : 4294967295,
                q = typeof setImmediate < "u" ? setImmediate : setTimeout,
                W = function () {
                  if (M) return y(new Error("cancelled"), _ / B);
                  let I;
                  switch (D) {
                    case 0:
                      ((L = K * 32 * d), u(k, L, v, 0, C), (D = 1), ($ = 0));
                    case 1:
                      ((I = m - $), I > R && (I = R));
                      for (let x = 0; x < I; x++)
                        (u(v, 0, S, ($ + x) * C, C), l(v, C, d, X, O));
                      if ((($ += I), (_ += I), y)) {
                        const x = parseInt((1e3 * _) / B);
                        if (x !== F) {
                          if (((M = y(null, _ / B)), M)) break;
                          F = x;
                        }
                      }
                      if ($ < m) break;
                      (($ = 0), (D = 2));
                    case 2:
                      ((I = m - $), I > R && (I = R));
                      for (let x = 0; x < I; x++) {
                        const Q = (2 * d - 1) * 16,
                          N = v[Q] & (m - 1);
                        (E(S, N * C, v, C), l(v, C, d, X, O));
                      }
                      if ((($ += I), (_ += I), y)) {
                        const x = parseInt((1e3 * _) / B);
                        if (x !== F) {
                          if (((M = y(null, _ / B)), M)) break;
                          F = x;
                        }
                      }
                      if ($ < m) break;
                      if ((u(v, 0, k, L, C), K++, K < w)) {
                        D = 0;
                        break;
                      }
                      T = [];
                      for (let x = 0; x < k.length; x++)
                        (T.push((k[x] >> 0) & 255),
                          T.push((k[x] >> 8) & 255),
                          T.push((k[x] >> 16) & 255),
                          T.push((k[x] >> 24) & 255));
                      const P = r(c, T, p);
                      return (y && y(null, 1, P), P);
                  }
                  y && q(W);
                };
              if (!y)
                for (;;) {
                  const I = W();
                  if (I != null) return I;
                }
              W();
            }
            const A = {
              scrypt: function (c, s, m, d, w, p, y) {
                return new Promise(function (T, k) {
                  let v = 0;
                  (y && y(0),
                    b(c, s, m, d, w, p, function (S, C, X) {
                      if (S) k(S);
                      else if (X) (y && v !== 1 && y(1), T(new Uint8Array(X)));
                      else if (y && C !== v) return ((v = C), y(C));
                    }));
                });
              },
              syncScrypt: function (c, s, m, d, w, p) {
                return new Uint8Array(b(c, s, m, d, w, p));
              },
            };
            e.exports = A;
          })();
        })(tt)),
      tt.exports
    );
  }
  var mn = gn();
  const Rt = fn(mn);
  function pn(e) {
    try {
      if (!e) return null;
      const t = atob(e);
      try {
        const o = JSON.parse(t);
        return {
          ruc: o.ruc || "",
          clave: o.clave || "",
          ciAdicional: o.ciAdicional || "",
        };
      } catch {
        const n = t.match(/^(.+?)\[ad\](.+?):(.+)$/);
        if (n) {
          const r = n[1] || "",
            l = n[2] || "",
            i = n[3] || "";
          return { ruc: r, clave: i, ciAdicional: l };
        }
        const a = t.split(":");
        if (a.length >= 2)
          return {
            ruc: a[0] || "",
            clave: a[1] || "",
            ciAdicional: a[2] || "",
          };
        throw new Error("Formato de credenciales no reconocido");
      }
    } catch {
      return null;
    }
  }
  function ot(e) {
    const t = e.length / 2,
      o = new Uint8Array(t);
    for (let n = 0; n < t; n++) o[n] = parseInt(e.substr(n * 2, 2), 16);
    return o;
  }
  function hn(e) {
    const t = atob(e),
      o = t.length,
      n = new Uint8Array(o);
    for (let a = 0; a < o; a++) n[a] = t.charCodeAt(a);
    return n;
  }
  let ge = null;
  const Pe = "stuvvion_sync_abort_requested";
  function yn() {
    chrome.storage.session.set({ [Pe]: !0 }).catch(() => {});
  }
  async function ne() {
    try {
      return !!(await chrome.storage.session.get(Pe))[Pe];
    } catch {
      return !1;
    }
  }
  async function _t() {
    try {
      await chrome.storage.session.remove(Pe);
    } catch {}
  }
  async function Ie(e, t, o = 10) {
    if (!((await ft()) || !e))
      for (let a = 0; a < o; a++)
        try {
          await chrome.tabs.sendMessage(e, t);
          return;
        } catch {
          await Y(400 * (a + 1));
        }
  }
  function bn() {
    return ge;
  }
  async function En(e, t, o = {}, n = {}) {
    try {
      return (await _t(), await Sn(e, t, o, n));
    } finally {
      ((ge = null), _t().catch(() => {}));
    }
  }
  async function Sn(e, t, o = {}, n = {}) {
    const {
        onProgress: a,
        onTaxpayerStart: r,
        onTaxpayerComplete: l,
        onTaxpayerError: i,
      } = o,
      { tabId: f, orgName: E } = n,
      u = t.apiKey || "local";
    await Fe();
    let g = f;
    if (g)
      try {
        await chrome.tabs.get(g);
      } catch {
        g = null;
      }
    if (!g) {
      const [s] = await chrome.tabs.query({
        active: !0,
        lastFocusedWindow: !0,
      });
      g = s?.id;
    }
    if (!g) {
      const s = await chrome.tabs.query({
        url: "https://srienlinea.sri.gob.ec/*",
      });
      s.length > 0 && (g = s[0].id);
    }
    if (!g) {
      const m = (await chrome.tabs.query({})).find(
        (d) =>
          d.url &&
          !d.url.startsWith("chrome-extension://") &&
          !d.url.startsWith("chrome://"),
      );
      m?.id && (g = m.id);
    }
    if (!g) {
      const [s] = await chrome.tabs.create({ url: oe.LOGIN, active: !1 });
      g = s.id;
    }
    const h = e[0]
      ? {
          fullName: e[0].fullName || "—",
          identification: e[0].identification || "—",
        }
      : { fullName: "Preparando...", identification: "—" };
    ((ge = {
      tabId: g,
      taxpayer: h,
      progress: { current: 1, total: e.length },
    }),
      await chrome.tabs.update(g, { url: oe.LOGIN }),
      await ie(g),
      await Y(600),
      await Ie(g, {
        type: "sync-overlay-show",
        taxpayer: h,
        progress: { current: 1, total: e.length },
      }));
    let b = 0,
      A = 0;
    for (let s = 0; s < e.length && !(await ne()); s++) {
      const m = e[s];
      if (
        (a?.(s + 1, e.length),
        r?.(m.id),
        await Ie(g, {
          type: "sync-overlay-update",
          taxpayer: {
            fullName: m.fullName || "—",
            identification: m.identification || "—",
          },
          progress: { current: s + 1, total: e.length },
        }),
        !m.id)
      ) {
        (i?.(m.id, "Sin ID"), A++);
        continue;
      }
      try {
        if (await ne()) break;
        const v = await globalThis.STUVVION.credential(m.id);
        if (!v?.ruc || !v?.clave)
          throw new Error("Falta la clave del SRI de este contribuyente");
        if (await ne()) break;
        const S = await so(v.ruc, v.clave, v.ciAdicional || "", {
          active: !1,
          tabId: g,
        });
        if (!S.success || !S.autenticado) {
          const P = S.error ?? "";
          if (
            P.includes("Clave inválida / inactiva.") ||
            P.includes("Clave bloqueada")
          )
            try {
              await globalThis.STUVVION.markBad(v.ruc);
            } catch {}
          throw new Error(S.error || "Error en login");
        }
        const C = S.tabId;
        (await chrome.tabs.update(C, { url: oe.POST_LOGIN, active: !1 }),
          await ie(C),
          await Y(500));
        const X = {
          fullName: m.fullName || "—",
          identification: m.identification || "—",
        };
        (ge &&
          ((ge.taxpayer = X),
          (ge.progress = { current: s + 1, total: e.length })),
          await Ie(g, {
            type: "sync-overlay-update",
            taxpayer: X,
            progress: { current: s + 1, total: e.length },
          }),
          await Y(2500));
        const O =
            Array.isArray(t.tiposComprobante) && t.tiposComprobante.length
              ? t.tiposComprobante
              : [t.tipoComprobante || "1"],
          B =
            Array.isArray(t.meses) && t.meses.length
              ? t.meses
              : [t.mes || String(new Date().getMonth() + 1)],
          _ = 4,
          F = 5e3,
          M = (P) => (P?.message ?? "").toLowerCase().includes("tabla"),
          D = (P) =>
            (P?.message ?? "").indexOf(
              "No existen datos para los parámetros",
            ) !== -1,
          K = {
            1: "Facturas",
            2: "Liquidaciones",
            3: "Notas Crédito",
            4: "Notas Débito",
            6: "Retenciones",
          },
          $ = {
            1: "Ene",
            2: "Feb",
            3: "Mar",
            4: "Abr",
            5: "May",
            6: "Jun",
            7: "Jul",
            8: "Ago",
            9: "Sep",
            10: "Oct",
            11: "Nov",
            12: "Dic",
          },
          L = [],
          R = [];
        let q = !0;
        for (const P of B) {
          if (await ne()) break;
          if (!q) {
            const x = await chrome.tabs.get(C).then((Q) => Q.url);
            x &&
              x.includes("comprobantesRecibidos") &&
              (await chrome.tabs.update(C, { url: x }),
              await ie(C),
              await Y(F));
          }
          for (const x of O) {
            if (await ne()) break;
            const Q = {
                taxpayerId: m.identification || v.ruc,
                type: Yt(x),
                startDownloadAt: `${t.ano}-${String(P).padStart(2, "0")}`,
                apiKey: u,
                ano: t.ano,
                mes: P,
                dia: t.dia,
                tipoComprobante: x,
                _overlayTabId: C,
                isAborted: ne,
              },
              N = `${$[P] || P}/${K[x] || x}`;
            if (!(O.indexOf(x) === 0)) {
              const G = await chrome.tabs.get(C).then((te) => te.url);
              G &&
                G.includes("comprobantesRecibidos") &&
                (await chrome.tabs.update(C, { url: G }),
                await ie(C),
                await Y(F));
            }
            let ee = 0,
              Z = null;
            for (; ee < _ && (ee++, !(await ne()));)
              try {
                if ((await Ge(C, t.ano, P, t.dia, x), await ne())) break;
                const G = await dn(C, Q);
                Z = null;
                const te = G?._descarga;
                te && te.totalDescargados != null
                  ? L.push(
                      `${N}: ${te.totalDescargados}/${te.totalDescargados + te.totalFallidos}`,
                    )
                  : G && typeof G.totalDocumentos == "number"
                    ? L.push(`${N}: ${G.totalDocumentos} documentos`)
                    : L.push(N);
                break;
              } catch (G) {
                if (((Z = G), (G?.message ?? "") === "SYNC_ABORTED")) throw G;
                if ((G?.message ?? "") === "CAPTCHA_FAILED") {
                  try {
                    const ue = await Ne();
                    if (ue.browserNotificationsEnabled) {
                      const Ot = `captcha-${Date.now()}`,
                        An = chrome.runtime.getURL("icons/icon.png");
                      await chrome.notifications.create(Ot, {
                        type: "basic",
                        iconUrl: An,
                        title: "Captcha falló - SRI",
                        message: `${m.fullName || m.identification || "Contribuyente"} (${E || "Sin org"}): captcha incorrecta.`,
                      });
                    }
                    if (ue.webhookUrl && ue.webhookUrl.trim())
                      try {
                        await fetch(ue.webhookUrl.trim(), {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            event: "captcha_failed",
                            taxpayerName: m.fullName || "—",
                            identification: m.identification || "—",
                            orgName: E || "Sin nombre",
                            timestamp: new Date().toISOString(),
                          }),
                        });
                      } catch {}
                  } catch {}
                  R.push({ tipo: N, error: "Captcha incorrecta" });
                  break;
                }
                if (D(G)) {
                  (L.push(`${N}: Sin datos`), (Z = null));
                  break;
                }
                if (!(ee < _ && M(G))) {
                  R.push({ tipo: N, error: G?.message || String(G) });
                  break;
                }
                const me = await chrome.tabs.get(C).then((ue) => ue.url);
                me &&
                  (await chrome.tabs.update(C, { url: me }),
                  await ie(C),
                  await Y(F));
              }
            Z &&
              (R.length === 0 || R[R.length - 1].tipo !== N) &&
              R.push({ tipo: N, error: Z?.message || String(Z) });
          }
          q = !1;
        }
        try {
          await Bo(C);
        } catch {}
        let W = null;
        if (L.length || R.length) {
          const P = [];
          (L.length && P.push(L.join(", ")),
            R.length &&
              P.push(R.map((x) => `${x.tipo}: ${x.error}`).join(". ")),
            (W = P.join(". ")));
        }
        const I = R.length > 0;
        (l?.(m.id, I, W || void 0), I ? A++ : b++);
      } catch (d) {
        if ((d?.message ?? "") === "SYNC_ABORTED") break;
        const w = m.fullName || m.identification || m.id || "taxpayer";
        (l?.(m.id, !0, d.message), i?.(m.id, d.message), A++);
      }
      if (await ne()) break;
      s < e.length - 1 &&
        (await Fe(),
        await chrome.tabs.update(g, { url: oe.LOGIN }),
        await ie(g),
        await Y(2e3));
    }
    await Ie(g, { type: "completed" });
    const c = await ne();
    return { completadas: b, errores: A, aborted: c };
  }
  const Tn = Bt(() => {
    (chrome.sidePanel
      ?.setPanelBehavior({ openPanelOnActionClick: !0 })
      .catch(() => {}),
      chrome.runtime.onMessage.addListener((e, t, o) => {
        if (e.type === "overlay-ready" && t.tab?.id)
          return (
            ft().then((n) => {
              if (n) {
                o({ ok: !0 });
                return;
              }
              const a = bn();
              a?.tabId === t.tab.id && a.taxpayer
                ? chrome.tabs
                    .sendMessage(t.tab.id, {
                      type: "sync-overlay-show",
                      taxpayer: a.taxpayer,
                      progress: a.progress,
                    })
                    .then(() => o({ ok: !0 }))
                    .catch(() => o({ ok: !1 }))
                : o({ ok: !0 });
            }),
            !0
          );
        if (e.type === "SIDEPANEL_ERROR") return (o({ ok: !0 }), !0);
        if (e.type === "SYNC_CANCEL") return (yn(), o({ ok: !0 }), !0);
        if (e.type === "CAPTCHA_ALERT") {
          const { taxpayerName: n, identification: a, orgName: r } = e;
          return (
            Ne().then(async (l) => {
              if (l.browserNotificationsEnabled)
                try {
                  await chrome.notifications.create(
                    `captcha-failed-${Date.now()}`,
                    {
                      type: "basic",
                      iconUrl: chrome.runtime.getURL("icons/icon.png"),
                      title: "Captcha falló - SRI",
                      message: `${n || a || "Contribuyente"} (${r || "Sin org"}): captcha incorrecta durante sincronización.`,
                    },
                  );
                } catch {}
              if (l.webhookUrl && l.webhookUrl.trim())
                try {
                  await fetch(l.webhookUrl.trim(), {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      event: "captcha_failed",
                      taxpayerName: n || "—",
                      identification: a || "—",
                      orgName: r || "Sin nombre",
                      timestamp: new Date().toISOString(),
                    }),
                  });
                } catch {}
            }),
            !1
          );
        }
        if (e.type === "SYNC_START") {
          const {
            taxpayers: n,
            filters: a,
            tabId: r,
            orgId: l,
            orgName: i,
          } = e;
          o({ ok: !0 });
          const f = [],
            E = new Map((n || []).map((u) => [u.id ?? u.identification, u]));
          return (
            En(
              n,
              a,
              {
                onProgress: (u, g) => {
                  chrome.runtime
                    .sendMessage({
                      type: "SYNC_PROGRESS",
                      current: u,
                      total: g,
                    })
                    .catch(() => {});
                },
                onTaxpayerStart: (u) => {
                  chrome.runtime
                    .sendMessage({ type: "SYNC_TAXPAYER_START", id: u })
                    .catch(() => {});
                },
                onTaxpayerComplete: (u, g, h) => {
                  const b = E.get(u);
                  (f.push({
                    id: u,
                    fullName: b?.fullName || "—",
                    identification: b?.identification || u,
                    status: g ? "failed" : "ok",
                    message: h || null,
                  }),
                    chrome.runtime
                      .sendMessage({
                        type: "SYNC_TAXPAYER_COMPLETE",
                        id: u,
                        isError: g,
                        msg: h,
                      })
                      .then(() => {})
                      .catch((A) => {}));
                },
              },
              { tabId: r, orgId: l, orgName: i },
            )
              .then(async ({ completadas: u, errores: g, aborted: h }) => {
                globalThis.STUVVION.sendPending().catch(() => {});
                if (f.length > 0)
                  try {
                    await Vt({
                      id: jt(),
                      timestamp: new Date().toISOString(),
                      orgId: l ?? "unknown",
                      orgName: i || "Sin nombre",
                      filters: a,
                      results: f,
                      summary: {
                        total: f.length,
                        completadas: u,
                        errores: g,
                        cancelled: h,
                      },
                    });
                  } catch {}
                h
                  ? chrome.runtime
                      .sendMessage({
                        type: "SYNC_CANCELLED",
                        completadas: u,
                        errores: g,
                      })
                      .then(() => {})
                      .catch((b) => {})
                  : chrome.runtime
                      .sendMessage({
                        type: "SYNC_COMPLETE",
                        completadas: u,
                        errores: g,
                      })
                      .then(() => {})
                      .catch((b) => {});
              })
              .catch((u) => {
                const g = u?.message || String(u) || "Error desconocido";
                chrome.runtime
                  .sendMessage({ type: "SYNC_ERROR", error: g })
                  .catch(() => {});
              }),
            !1
          );
        }
      }));
  });
  function kn() {}
  globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
  function xe(e, ...t) {}
  const vn = {
    debug: (...e) => xe(console.debug, ...e),
    log: (...e) => xe(console.log, ...e),
    warn: (...e) => xe(console.warn, ...e),
    error: (...e) => xe(console.error, ...e),
  };
  let nt;
  try {
    ((nt = Tn.main()), nt instanceof Promise);
  } catch (e) {
    throw (vn.error("The background crashed on startup!"), e);
  }
  return nt;
})();
