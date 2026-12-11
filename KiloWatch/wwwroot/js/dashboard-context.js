/* =========================================================
   KILOWATCH — DASHBOARD CONTEXT
   Account Switcher, Account Management, and Quick Actions
========================================================= */

(() => {
  "use strict";

  const start = () => {
    /* =================================================
           1. MANAGE ACCOUNTS — EXPAND AND COLLAPSE
        ================================================= */

    (() => {
      const root = document.querySelector("[data-kw-dashboard-context]");

      if (!root) return;

      const manage = root.querySelector("[data-kw-manage-accounts]");

      const panel = root.querySelector("[data-kw-account-management]");

      if (!manage) return;

      if (!panel) {
        manage.disabled = true;

        console.warn(
          "KiloWatch: Account management panel missing. Check _ElectricityAccounts.cshtml.",
        );

        return;
      }

      // Prevent duplicate event listeners
      if (manage.dataset.kwDisclosureBound === "true") {
        return;
      }

      manage.dataset.kwDisclosureBound = "true";

      // Enable independently of the account adapter
      manage.disabled = false;

      function sync() {
        manage.setAttribute("aria-expanded", String(!panel.hidden));
      }

      sync();

      manage.addEventListener("click", () => {
        panel.hidden = !panel.hidden;

        sync();
      });
    })();

    /* =================================================
           2. DASHBOARD ACCOUNT CONTEXT
        ================================================= */

    (() => {
      const root = document.querySelector("[data-kw-dashboard-context]");

      if (!root) return;

      const select = root.querySelector("[data-kw-account-select]");

      const detail = root.querySelector("[data-kw-account-detail]");

      const status = root.querySelector("[data-kw-context-status]");

      const manager = document.querySelector("[data-kw-meter]");

      const controls = [
        ...document.querySelectorAll(".kw-context [data-kw-open-meter-dialog]"),
      ];

      const time = root.querySelector("[data-kw-page-opened]");

      /* =============================================
               PAGE OPENED TIME
            ============================================= */

      if (time) {
        const opened = new Date();

        time.dateTime = opened.toISOString();

        time.textContent = opened.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
      }

      /* =============================================
               CONNECTION STATUS
            ============================================= */

      function connection() {
        const indicator = root.querySelector("[data-kw-connectivity]");

        if (indicator) {
          indicator.textContent =
            navigator.onLine === false
              ? "Offline (browser)"
              : "Online (browser)";
        }
      }

      /* =============================================
               RENDER ELECTRICITY ACCOUNTS
            ============================================= */

      function render() {
        if (!select || !detail) return;

        // The options come from the database (rendered by _DashboardContext.cshtml),
        // and the server has already marked the account it is showing as selected.
        const api = window.KiloWatchDemoAccounts;
        const option = select.selectedOptions[0];

        if (!option || !option.value) {
          select.disabled = true;
          detail.textContent = "Add a demo meter to start the hourly simulation.";
        } else {
          select.disabled = false;
          detail.textContent = `CAN ••••••${option.dataset.last4 || ""} · Simulated hourly readings`;
        }

        /* LINK ACCOUNT BUTTONS */

        for (const control of controls) {
          control.disabled = !api || !manager;
        }

        // Manage accounts is handled independently.
        // Do not disable it based on the account adapter.
      }

      /* =============================================
               ACCOUNT SWITCHER
            ============================================= */

      // Reload the dashboard for the chosen account, so the server reports
      // (bill, charts, alerts) and the sidebar links all use that account.
      select?.addEventListener("change", () => {
        if (!select.value) return;

        if (status) status.textContent = "Loading account…";

        const url = new URL(window.location.href);
        url.searchParams.set("accountId", select.value);
        window.location.assign(url.toString());
      });

      /* =============================================
               ACCOUNT MANAGEMENT SYNCHRONIZATION
            ============================================= */

      document.addEventListener("kilowatch:demo-meter-change", render);

      /* =============================================
               NETWORK EVENT LISTENERS
            ============================================= */

      window.addEventListener("online", connection);

      window.addEventListener("offline", connection);

      /* INITIALIZE */

      connection();

      render();
    })();

    /* =================================================
           3. QUICK ACTIONS 2.0
           STAGGERED ENTRANCE ANIMATION
        ================================================= */

    (() => {
      const grids = document.querySelectorAll("[data-kw-quick-grid]");

      if (
        !grids.length ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      /* PLAY ENTRANCE ANIMATION */

      const play = (grid) => {
        if (grid.dataset.kwEntrance !== "play") {
          grid.dataset.kwEntrance = "play";
        }
      };

      /* FALLBACK FOR OLDER BROWSERS */

      if (!("IntersectionObserver" in window)) {
        grids.forEach(play);

        return;
      }

      /* SCROLL-TRIGGERED ANIMATION */

      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) {
              continue;
            }

            play(entry.target);

            // Play only once per page load
            observer.unobserve(entry.target);
          }
        },
        {
          threshold: 0.12,
        },
      );

      /* OBSERVE QUICK ACTIONS */

      grids.forEach((grid) => observer.observe(grid));
    })();
  };

  /* =====================================================
       4. WAIT UNTIL THE DOCUMENT IS READY
    ===================================================== */

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, {
      once: true,
    });
  } else {
    start();
  }
})();
