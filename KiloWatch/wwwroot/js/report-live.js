/* KiloWatch — live refresh for report pages (Daily Usage, Billing & Rates).
   The page root carries data-report-live and data-live-url (empty when the page
   shows a past month, which never changes). Every few seconds the same page is
   fetched again and each [data-live-part] block is replaced with its new HTML,
   so the estimated cost keeps up with the simulated meter feed. When the newest
   month changes (a new month starts), the page reloads to rebuild its filters. */
(() => {
  "use strict";
  const root = document.querySelector("[data-report-live]");
  const url = root?.dataset.liveUrl;
  if (!root || !url) return;

  const intervalMs = 10000;
  const month = root.dataset.liveMonth || "";

  async function refresh() {
    const response = await fetch(url, {
      headers: { Accept: "text/html" },
      credentials: "same-origin",
      cache: "no-store",
    });
    // A redirect means the session ended (login page): stop quietly.
    if (!response.ok || response.redirected) return false;

    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    const next = doc.querySelector("[data-report-live]");
    if (!next) return false;

    if ((next.dataset.liveMonth || "") !== month) {
      window.location.reload();
      return false;
    }

    let changed = false;
    next.querySelectorAll("[data-live-part]").forEach((part) => {
      const current = root.querySelector(`[data-live-part="${part.dataset.livePart}"]`);
      if (current && current.innerHTML !== part.innerHTML) {
        current.innerHTML = part.innerHTML;
        changed = true;
      }
    });
    if (changed) window.dispatchEvent(new CustomEvent("kilowatch:report-refreshed"));
    return true;
  }

  async function poll() {
    let keepGoing = true;
    if (!document.hidden) {
      try {
        keepGoing = await refresh();
      } catch {
        keepGoing = true; // network hiccup: try again next time
      }
    }
    if (keepGoing) window.setTimeout(poll, intervalMs);
  }

  window.setTimeout(poll, intervalMs);
})();
