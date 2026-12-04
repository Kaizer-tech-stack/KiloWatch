/* KiloWatch dashboard states — demo previews, no live account or API. */
(() => {
  "use strict";
  const root = document.querySelector("[data-dashboard-root]");
  if (!root) return;
  const content = root.querySelector("[data-dashboard-content]");
  const preview = root.querySelector("[data-dashboard-preview]");
  const select = root.querySelector("[data-dashboard-state-select]");
  const offline = root.querySelector("[data-dashboard-offline]");
  const announcement = root.querySelector("[data-dashboard-announcement]");
  const loadingActions = root.querySelector("[data-loading-actions]");
  const panels = [...root.querySelectorAll("[data-dashboard-panel]")];
  const valid = new Set([
    "success",
    "loading",
    "empty",
    "disconnected",
    "error",
    "offline",
  ]);
  const url = new URL(window.location.href);
  const requested = url.searchParams.get("dashboardState");
  let previewMode = valid.has(requested);
  let state = "success";
  let retryTimer = null;
  const labels = {
    success: "Sample dashboard ready.",
    loading: "Loading dashboard preview.",
    empty: "No consumption records.",
    disconnected: "Electricity account disconnected preview.",
    error: "Unable to load dashboard.",
    offline: "Offline preview. Sample data available.",
  };
  // Existing scripts render synchronously before this script, so detect missing
  // demo data or a chart/insights initialization failure, not a remote API error.
  function demoReady() {
    const peak = content
      .querySelector('[data-insight="peak"]')
      ?.textContent.trim();
    return Boolean(
      window.KiloWatchDashboardData &&
      content.querySelector("[data-chart-plot] .kw-chart-bar") &&
      peak &&
      peak !== "—",
    );
  }
  function syncConnection() {
    const simulated = previewMode && state === "offline";
    const disconnected = navigator.onLine === false;
    offline.hidden = !(simulated || disconnected);
    offline.querySelector("[data-offline-title]").textContent = disconnected
      ? "You're currently offline"
      : "Offline preview";
    offline.querySelector("[data-offline-message]").textContent = disconnected
      ? "Your browser reports no network connection. Available sample data remains visible when loaded; live readings are not connected."
      : "This simulates a lost connection. Available sample data remains visible.";
  }
  function writePreviewUrl(value) {
    const next = new URL(window.location.href);
    if (value) next.searchParams.set("dashboardState", value);
    else next.searchParams.delete("dashboardState");
    window.history.replaceState(window.history.state, "", next);
  }
  function render(next, { updateUrl = false, focus = false } = {}) {
    if (!valid.has(next)) return;
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    // Never expose incomplete data as a successful view.
    state =
      (next === "success" || next === "offline") && !demoReady()
        ? "error"
        : next;
    const showData = state === "success" || state === "offline";
    content.hidden = !showData;
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.dashboardPanel !== state;
    });
    root.dataset.dashboardState = state;
    preview.hidden = !previewMode;
    loadingActions.hidden = !previewMode || state !== "loading";
    select.value = state;
    if (updateUrl && previewMode) writePreviewUrl(state);
    syncConnection();
    announcement.textContent = labels[state];
    if (focus) {
      if (showData) content.focus();
      else if (previewMode) select.focus();
    }
  }
  select.addEventListener("change", () =>
    render(select.value, { updateUrl: true }),
  );
  root.querySelector("[data-state-exit]").addEventListener("click", () => {
    previewMode = false;
    writePreviewUrl(null);
    render("success", { focus: true });
    if (state === "error") root.querySelector("[data-state-retry]").focus();
  });
  root.querySelectorAll("[data-state-show-sample]").forEach((button) =>
    button.addEventListener("click", () => {
      render("success", { updateUrl: true, focus: true });
    }),
  );
  root.querySelector("[data-state-retry]").addEventListener("click", () => {
    if (!previewMode || !demoReady()) {
      window.location.reload();
      return;
    }
    render("loading", { updateUrl: true, focus: true });
    retryTimer = window.setTimeout(
      () => render("success", { updateUrl: true }),
      900,
    );
  });
  window.addEventListener("offline", () => {
    syncConnection();
    announcement.textContent = "Network connection unavailable.";
  });
  window.addEventListener("online", () => {
    syncConnection();
    announcement.textContent = "Network connection restored.";
  });
  render(previewMode ? requested : "success");
})();
