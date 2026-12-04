/* KiloWatch dashboard context — reads the v4 public demo adapter, never storage. */
(() => {
  "use strict";
  const root = document.querySelector("[data-kw-dashboard-context]");
  if (!root) return;
  const select = root.querySelector("[data-kw-account-select]");
  const detail = root.querySelector("[data-kw-account-detail]");
  const status = root.querySelector("[data-kw-context-status]");
  const manager = document.querySelector("[data-kw-meter]");
  const api = window.KiloWatchDemoAccounts;
  const controls = [
    ...document.querySelectorAll(".kw-context [data-kw-open-meter-dialog]"),
  ];
  const manage = root.querySelector("[data-kw-manage-accounts]");
  const time = root.querySelector("[data-kw-page-opened]");
  const opened = new Date();
  time.dateTime = opened.toISOString();
  time.textContent = opened.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  function connection() {
    root.querySelector("[data-kw-connectivity]").textContent =
      navigator.onLine === false ? "Offline (browser)" : "Online (browser)";
  }
  function render() {
    const snapshot = api?.getSnapshot();
    const accounts = snapshot?.accounts || [];
    select.replaceChildren();
    if (!accounts.length) {
      const option = new Option("No demo account selected", "");
      select.add(option);
      select.disabled = true;
      detail.textContent = api
        ? "Add a fictional account to get started."
        : "Account manager unavailable. Check the v4 script order.";
    } else {
      for (const account of accounts) {
        select.add(
          new Option(
            `${account.label} · ${account.maskedCAN}${account.id === snapshot.defaultId ? " (Default)" : ""}`,
            account.id,
          ),
        );
      }
      select.value = snapshot.activeId || "";
      select.disabled = false;
      const selected = accounts.find((a) => a.id === snapshot.activeId);
      detail.textContent = selected
        ? `${selected.maskedCAN} · Unverified demo${selected.id === snapshot.defaultId ? " · Default" : ""}`
        : "Choose an account reference.";
    }
    for (const control of controls) control.disabled = !api || !manager;
    manage.disabled = !api || !manager;
  }
  select.addEventListener("change", () => {
    if (api?.select(select.value))
      status.textContent =
        "Account reference selected. Electricity readings remain shared sample data.";
    else status.textContent = "Unable to change the account reference.";
    render();
  });
  document.addEventListener("kilowatch:demo-meter-change", render);
  manage.addEventListener("click", () => {
    const target = manager?.querySelector("[data-kw-meter-open]");
    if (!target) return;
    manager.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    target.focus({ preventScroll: true });
  });
  window.addEventListener("online", connection);
  window.addEventListener("offline", connection);
  connection();
  render();
})();

/* Quick Actions 2.0 — play a single stagger when the section becomes visible. */
(() => {
  "use strict";
  const grids = document.querySelectorAll("[data-kw-quick-grid]");
  if (
    !grids.length ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const play = (grid) => {
    if (grid.dataset.kwEntrance !== "play") grid.dataset.kwEntrance = "play";
  };
  if (!("IntersectionObserver" in window)) {
    grids.forEach(play);
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        play(entry.target);
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.12 },
  );
  grids.forEach((grid) => observer.observe(grid));
})();
