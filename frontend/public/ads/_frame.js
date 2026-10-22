// Shared by every ad page. Ads run in a sandboxed iframe with no access to
// the parent page (so they can never read the user's text). That sandbox has
// no cookies or storage, which some ad scripts touch unguarded; give them an
// in-memory stand-in so they don't crash. Also reports the content height to
// the parent so the frame can size itself to the ad.
(function () {
  function memoryStorage() {
    var data = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[k] = String(v); },
      removeItem: function (k) { delete data[k]; },
      clear: function () { data = {}; },
      key: function (i) { return Object.keys(data)[i] || null; },
      get length() { return Object.keys(data).length; },
    };
  }
  ["localStorage", "sessionStorage"].forEach(function (name) {
    try { window[name].getItem("x"); } catch (e) {
      try { Object.defineProperty(window, name, { value: memoryStorage(), configurable: true }); } catch (e2) {}
    }
  });
  try { void document.cookie; } catch (e) {
    var jar = "";
    try { Object.defineProperty(document, "cookie", { get: function () { return jar; }, set: function (v) { jar = String(v).split(";")[0]; }, configurable: true }); } catch (e2) {}
  }

  var last = 0;
  function report() {
    var h = Math.ceil(document.documentElement.scrollHeight);
    if (h !== last) { last = h; parent.postMessage({ type: "ad-height", height: h }, "*"); }
  }
  window.addEventListener("load", report);
  if (window.ResizeObserver) new ResizeObserver(report).observe(document.documentElement);
  setInterval(report, 1000); // ad networks inject late and inside nested iframes
})();
