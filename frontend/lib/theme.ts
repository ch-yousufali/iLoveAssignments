export const THEME_SESSION_KEY = "theme";

/**
 * Runs inline in <head> before first paint. Every visit, new tab and
 * refresh starts light (white); a dark choice is kept only while moving
 * between pages in the same tab (sessionStorage), so night mode does not
 * switch off when a link loads a new page.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var n=performance.getEntriesByType("navigation")[0];if(n&&n.type==="reload")sessionStorage.removeItem("${THEME_SESSION_KEY}");if(sessionStorage.getItem("${THEME_SESSION_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}})();`;
