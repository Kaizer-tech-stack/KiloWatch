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

        // Always retrieve the latest account adapter
        const api = window.KiloWatchDemoAccounts;

        const snapshot = api?.getSnapshot();

        const accounts = snapshot?.accounts || [];

        select.replaceChildren();

        /* NO AVAILABLE ACCOUNTS */

        if (!accounts.length) {
          const option = new Option("No demo account selected", "");

          select.add(option);

          select.disabled = true;

          detail.textContent = api
            ? "Add a fictional account to get started."
            : "Account manager unavailable. Check the v4 script order.";
        } else {
          /* POPULATE ACCOUNT DROPDOWN */

          for (const account of accounts) {
            select.add(
              new Option(
                `${account.label} · ${account.maskedCAN}${
                  account.id === snapshot.defaultId ? " (Default)" : ""
                }`,
                account.id,
              ),
            );
          }

          select.value = snapshot.activeId || "";

          select.disabled = false;

          const selected = accounts.find(
            (account) => account.id === snapshot.activeId,
          );

          /* ACTIVE ACCOUNT DETAILS */

          detail.textContent = selected
            ? `${selected.maskedCAN} · Unverified demo${
                selected.id === snapshot.defaultId ? " · Default" : ""
              }`
            : "Choose an account reference.";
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

      select?.addEventListener("change", () => {
        const selected = window.KiloWatchDemoAccounts?.select(select.value);

        if (status) {
          status.textContent = selected
            ? "Account reference selected. Electricity readings remain shared sample data."
            : "Unable to change the account reference.";
        }

        render();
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
