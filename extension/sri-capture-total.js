/* eslint-disable */
var sriCaptureTotal = (function () {
  "use strict";
  function u(t) {
    return t == null || typeof t == "function" ? { main: t } : t;
  }
  const d = u(() => {
    if (typeof window < "u" && window.__stuvvionXHRPatched) return;
    (typeof window < "u" && (window.__stuvvionXHRPatched = !0),
      typeof window < "u" && (window.__stuvvionTotalRecords = 0));
    function t(e) {
      if (!e) return 0;
      const o =
        e.match(/"totalRecords":\s*(\d+)/) || e.match(/rowCount:\s*(\d+)/);
      return (o && parseInt(o[1], 10)) || 0;
    }
    const n = XMLHttpRequest.prototype.open,
      a = XMLHttpRequest.prototype.send;
    if (
      ((XMLHttpRequest.prototype.open = function (e, o) {
        return ((this._stuvvionUrl = o), n.apply(this, arguments));
      }),
      (XMLHttpRequest.prototype.send = function () {
        const e = this;
        return (
          e._stuvvionUrl &&
            String(e._stuvvionUrl).indexOf("comprobantesRecibidos.jsf") !== -1 &&
            e.addEventListener("readystatechange", function () {
              if (e.readyState === 4 && e.responseText) {
                const o = t(e.responseText);
                o > 0 && typeof window < "u" && (window.__stuvvionTotalRecords = o);
              }
            }),
          a.apply(this, arguments)
        );
      }),
      typeof fetch < "u")
    ) {
      const e = window.fetch;
      window.fetch = function (o, w) {
        return e.apply(this, arguments).then(function (s) {
          return o && String(o).indexOf("comprobantesRecibidos.jsf") !== -1
            ? s
                .clone()
                .text()
                .then(function (f) {
                  const c = t(f);
                  return (
                    c > 0 &&
                      typeof window < "u" &&
                      (window.__stuvvionTotalRecords = c),
                    s
                  );
                })
            : s;
        });
      };
    }
  });
  function p() {}
  function r(t, ...n) {}
  const i = {
    debug: (...t) => r(console.debug, ...t),
    log: (...t) => r(console.log, ...t),
    warn: (...t) => r(console.warn, ...t),
    error: (...t) => r(console.error, ...t),
  };
  return (() => {
    try {
    } catch (n) {
      throw (
        i.error('Failed to initialize plugins for "sri-capture-total"', n),
        n
      );
    }
    let t;
    try {
      ((t = d.main()),
        t instanceof Promise &&
          (t = t.catch((n) => {
            throw (
              i.error(
                'The unlisted script "sri-capture-total" crashed on startup!',
                n,
              ),
              n
            );
          })));
    } catch (n) {
      throw (
        i.error(
          'The unlisted script "sri-capture-total" crashed on startup!',
          n,
        ),
        n
      );
    }
    return t;
  })();
})();
sriCaptureTotal;
