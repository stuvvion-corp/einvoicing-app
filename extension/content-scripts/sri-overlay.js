/* eslint-disable */
var sriOverlay = (function () {
  "use strict";
  function A(r) {
    return r;
  }
  const v = globalThis.browser?.runtime?.id
    ? globalThis.browser
    : globalThis.chrome;
  async function T(r, t) {
    const o = v.runtime.getURL(r),
      e = document.createElement("script");
    v.runtime.getManifest().manifest_version === 2
      ? (e.text = await fetch(o).then((s) => s.text()))
      : (e.src = o);
    const n = C(e);
    return (
      await t?.modifyScript?.(e),
      (document.head ?? document.documentElement).append(e),
      t?.keepInDom || e.remove(),
      await n,
      { script: e }
    );
  }
  function C(r) {
    return new Promise((t, o) => {
      const e = () => {
          (t(), s());
        },
        n = () => {
          (o(new Error(`Failed to load script: ${r.src}`)), s());
        },
        s = () => {
          (r.removeEventListener("load", e), r.removeEventListener("error", n));
        };
      (r.addEventListener("load", e), r.addEventListener("error", n));
    });
  }
  const h = chrome.runtime.getURL("icon128.png"),
    $ = {
      matches: ["https://srienlinea.sri.gob.ec/*"],
      runAt: "document_start",
      async main(r) {
        try {
          await T("/sri-capture-total.js", { keepInDom: !0 });
        } catch {}
        function t() {
          const o = document.body || document.documentElement;
          if (!o || document.getElementById("stuvvion-sri-overlay")) return;
          const e = document.createElement("div");
          ((e.id = "stuvvion-sri-overlay"),
            (e.className = "stuvvion-overlay stuvvion-overlay--hidden"),
            (e.innerHTML = `
      <div class="stuvvion-overlay__content" id="stuvvion-overlay-content">
        <img src="${h}" alt="STUVVION" class="stuvvion-overlay__logo" />
        <p class="stuvvion-overlay__status" id="stuvvion-overlay-status">Sincronizando...</p>
        <span class="stuvvion-overlay__loader" id="stuvvion-overlay-loader" aria-hidden="true"></span>
        <div class="stuvvion-overlay__card">
          <p class="stuvvion-overlay__name" id="stuvvion-overlay-name">—</p>
          <p class="stuvvion-overlay__id" id="stuvvion-overlay-id">—</p>
        </div>
        <div class="stuvvion-overlay__progress-wrap stuvvion-overlay__progress-wrap--hidden" id="stuvvion-overlay-progress-wrap">
          <div class="stuvvion-overlay__progress-bar">
            <div class="stuvvion-overlay__progress-fill" id="stuvvion-overlay-progress-fill"></div>
          </div>
          <p class="stuvvion-overlay__progress-text" id="stuvvion-overlay-progress-text">0/0 documentos</p>
        </div>
        <p class="stuvvion-overlay__message" id="stuvvion-overlay-message">Por favor, no cierre esta ventana durante la sincronización.</p>
      </div>
      <div class="stuvvion-overlay__completed stuvvion-overlay__completed--hidden" id="stuvvion-overlay-completed">
        <img src="${h}" alt="STUVVION" class="stuvvion-overlay__logo" />
        <p class="stuvvion-overlay__completed-text" id="stuvvion-overlay-completed-text">Extracción completada</p>
        <p class="stuvvion-overlay__completed-subtext" id="stuvvion-overlay-completed-subtext">Puedes consultar el estado en e-Invoice</p>
        <a href="https://e-invoice.stuvvion.com/purchases" target="_blank" rel="noopener noreferrer" class="stuvvion-overlay__btn">Ir a e-Invoice</a>
      </div>
    `),
            o.appendChild(e),
            chrome.runtime
              .sendMessage({ type: "overlay-ready" })
              .catch(() => {}));
          const n = e.querySelector("#stuvvion-overlay-content"),
            s = e.querySelector("#stuvvion-overlay-completed"),
            _ = e.querySelector("#stuvvion-overlay-name"),
            f = e.querySelector("#stuvvion-overlay-id"),
            g = e.querySelector("#stuvvion-overlay-status"),
            w = e.querySelector("#stuvvion-overlay-loader"),
            E = e.querySelector("#stuvvion-overlay-progress-wrap"),
            S = e.querySelector("#stuvvion-overlay-progress-fill"),
            b = e.querySelector("#stuvvion-overlay-progress-text"),
            q = e.querySelector("#stuvvion-overlay-completed-text"),
            k = e.querySelector("#stuvvion-overlay-completed-subtext");
          let c = 0,
            d = 0;
          function L(a, i) {
            typeof i == "number" && i > 0 && typeof a == "number"
              ? (g.textContent = `Sincronizando ${a} de ${i}`)
              : (g.textContent = "Sincronizando...");
          }
          function F(a, i) {
            ((c = a),
              (d = i),
              w.classList.add("stuvvion-overlay__loader--hidden"),
              E.classList.remove("stuvvion-overlay__progress-wrap--hidden"));
            const l = i > 0 ? Math.min(100, Math.round((a / i) * 100)) : 0;
            (S.style.setProperty("width", l + "%", "important"),
              (b.textContent = `${a}/${i} documentos (${l}%)`));
          }
          function I() {
            (w.classList.remove("stuvvion-overlay__loader--hidden"),
              E.classList.add("stuvvion-overlay__progress-wrap--hidden"),
              S.style.setProperty("width", "0%", "important"),
              (b.textContent = ""),
              (c = 0),
              (d = 0));
          }
          chrome.runtime.onMessage.addListener(
            (a, i, l) => (
              a.type === "sync-overlay-update" && a.taxpayer
                ? (e.classList.remove("stuvvion-overlay--hidden"),
                  (_.textContent = a.taxpayer.fullName || "—"),
                  (f.textContent = a.taxpayer.identification || "—"),
                  a.progress && L(a.progress.current, a.progress.total),
                  I(),
                  n.classList.remove("stuvvion-overlay__content--hidden"),
                  s.classList.add("stuvvion-overlay__completed--hidden"),
                  l({ ok: !0 }))
                : a.type === "sync-overlay-show"
                  ? (e.classList.remove("stuvvion-overlay--hidden"),
                    a.taxpayer &&
                      ((_.textContent = a.taxpayer.fullName || "—"),
                      (f.textContent = a.taxpayer.identification || "—")),
                    a.progress && L(a.progress.current, a.progress.total),
                    I(),
                    n.classList.remove("stuvvion-overlay__content--hidden"),
                    s.classList.add("stuvvion-overlay__completed--hidden"),
                    l({ ok: !0 }))
                  : a.type === "sync-download-progress"
                    ? (F(a.current || 0, a.total || 0), l({ ok: !0 }))
                    : a.type === "completed"
                      ? (e.classList.remove("stuvvion-overlay--hidden"),
                        n.classList.add("stuvvion-overlay__content--hidden"),
                        s.classList.remove("stuvvion-overlay__completed--hidden"),
                        d > 0 &&
                          ((q.textContent = `${c}/${d} documentos extraídos`),
                          (k.textContent =
                            c === d
                              ? "Todos los documentos fueron descargados exitosamente"
                              : `${d - c} documentos no pudieron ser descargados`)),
                        l({ ok: !0 }))
                      : a.type === "sync-overlay-hide" &&
                        (e.classList.add("stuvvion-overlay--hidden"),
                        l({ ok: !0 })),
              !0
            ),
          );
        }
        document.readyState === "loading"
          ? document.addEventListener("DOMContentLoaded", t)
          : t();
      },
    };
  function u(r, ...t) {}
  const N = {
    debug: (...r) => u(console.debug, ...r),
    log: (...r) => u(console.log, ...r),
    warn: (...r) => u(console.warn, ...r),
    error: (...r) => u(console.error, ...r),
  };
  class x extends Event {
    constructor(t, o) {
      (super(x.EVENT_NAME, {}), (this.newUrl = t), (this.oldUrl = o));
    }
    static EVENT_NAME = m("wxt:locationchange");
  }
  function m(r) {
    return `${v?.runtime?.id}:sri-overlay:${r}`;
  }
  function M(r) {
    let t, o;
    return {
      run() {
        t == null &&
          ((o = new URL(location.href)),
          (t = r.setInterval(() => {
            let e = new URL(location.href);
            e.href !== o.href && (window.dispatchEvent(new x(e, o)), (o = e));
          }, 1e3)));
      },
    };
  }
  class p {
    constructor(t, o) {
      ((this.contentScriptName = t),
        (this.options = o),
        (this.abortController = new AbortController()),
        this.isTopFrame
          ? (this.listenForNewerScripts({ ignoreFirstEvent: !0 }),
            this.stopOldScripts())
          : this.listenForNewerScripts());
    }
    static SCRIPT_STARTED_MESSAGE_TYPE = m("wxt:content-script-started");
    isTopFrame = window.self === window.top;
    abortController;
    locationWatcher = M(this);
    receivedMessageIds = new Set();
    get signal() {
      return this.abortController.signal;
    }
    abort(t) {
      return this.abortController.abort(t);
    }
    get isInvalid() {
      return (
        v.runtime.id == null && this.notifyInvalidated(),
        this.signal.aborted
      );
    }
    get isValid() {
      return !this.isInvalid;
    }
    onInvalidated(t) {
      return (
        this.signal.addEventListener("abort", t),
        () => this.signal.removeEventListener("abort", t)
      );
    }
    block() {
      return new Promise(() => {});
    }
    setInterval(t, o) {
      const e = setInterval(() => {
        this.isValid && t();
      }, o);
      return (this.onInvalidated(() => clearInterval(e)), e);
    }
    setTimeout(t, o) {
      const e = setTimeout(() => {
        this.isValid && t();
      }, o);
      return (this.onInvalidated(() => clearTimeout(e)), e);
    }
    requestAnimationFrame(t) {
      const o = requestAnimationFrame((...e) => {
        this.isValid && t(...e);
      });
      return (this.onInvalidated(() => cancelAnimationFrame(o)), o);
    }
    requestIdleCallback(t, o) {
      const e = requestIdleCallback((...n) => {
        this.signal.aborted || t(...n);
      }, o);
      return (this.onInvalidated(() => cancelIdleCallback(e)), e);
    }
    addEventListener(t, o, e, n) {
      (o === "wxt:locationchange" && this.isValid && this.locationWatcher.run(),
        t.addEventListener?.(o.startsWith("wxt:") ? m(o) : o, e, {
          ...n,
          signal: this.signal,
        }));
    }
    notifyInvalidated() {
      (this.abort("Content script context invalidated"),
        N.debug(
          `Content script "${this.contentScriptName}" context invalidated`,
        ));
    }
    stopOldScripts() {
      window.postMessage(
        {
          type: p.SCRIPT_STARTED_MESSAGE_TYPE,
          contentScriptName: this.contentScriptName,
          messageId: Math.random().toString(36).slice(2),
        },
        "*",
      );
    }
    verifyScriptStartedEvent(t) {
      const o = t.data?.type === p.SCRIPT_STARTED_MESSAGE_TYPE,
        e = t.data?.contentScriptName === this.contentScriptName,
        n = !this.receivedMessageIds.has(t.data?.messageId);
      return o && e && n;
    }
    listenForNewerScripts(t) {
      let o = !0;
      const e = (n) => {
        if (this.verifyScriptStartedEvent(n)) {
          this.receivedMessageIds.add(n.data.messageId);
          const s = o;
          if (((o = !1), s && t?.ignoreFirstEvent)) return;
          this.notifyInvalidated();
        }
      };
      (addEventListener("message", e),
        this.onInvalidated(() => removeEventListener("message", e)));
    }
  }
  function O() {}
  function y(r, ...t) {}
  const P = {
    debug: (...r) => y(console.debug, ...r),
    log: (...r) => y(console.log, ...r),
    warn: (...r) => y(console.warn, ...r),
    error: (...r) => y(console.error, ...r),
  };
  return (async () => {
    try {
      const { main: r, ...t } = $,
        o = new p("sri-overlay", t);
      return await r(o);
    } catch (r) {
      throw (
        P.error('The content script "sri-overlay" crashed on startup!', r),
        r
      );
    }
  })();
})();
sriOverlay;
