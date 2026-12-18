(() => {
  "use strict";
  const init = () => {
    const root = document.querySelector("[data-kwac]");
    if (!root) return;
    const panels = [...root.querySelectorAll("[data-kwac-panel]")];
    const nav = [...root.querySelectorAll("[data-kwac-nav]")];
    const keys = new Set(panels.map((panel) => panel.dataset.kwacPanel));
    const status = (panel, message) => {
      const el = panel.querySelector("[data-kwac-status]");
      if (el) el.textContent = message;
    };
    const activate = (section, moveFocus = false) => {
      if (!keys.has(section)) section = "profile";
      root.dataset.section = section;
      panels.forEach((panel) => {
        panel.hidden = panel.dataset.kwacPanel !== section;
      });
      nav.forEach((link) => {
        if (link.dataset.kwacNav === section) {
          link.setAttribute("aria-current", "page");
          // Reveal the active item in the horizontal mobile navigation.
          const rail = link.parentElement;
          if (rail.scrollWidth > rail.clientWidth) {
            rail.scrollLeft = Math.max(
              0,
              link.offsetLeft - rail.offsetLeft - 10,
            );
          }
        } else link.removeAttribute("aria-current");
      });
      if (moveFocus) {
        const heading = panels
          .find((panel) => panel.dataset.kwacPanel === section)
          ?.querySelector("h3");
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
      }
    };
    nav.forEach((link) =>
      link.addEventListener("click", (event) => {
        if (
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        )
          return;
        event.preventDefault();
        const section = link.dataset.kwacNav;
        if (root.dataset.section !== section) {
          try {
            history.pushState({}, "", link.href);
          } catch {
            /* Local file previews may block history. */
          }
          activate(section, true);
        }
      }),
    );
    window.addEventListener("popstate", () => {
      activate(new URL(location.href).searchParams.get("section") || "profile");
    });
    activate(root.dataset.section || "profile");

    // Drafts remain in page memory only. No network calls, storage or real profile updates.
    const defaults = new Map();
    for (const field of root.querySelectorAll("[data-kwac-field]")) {
      defaults.set(
        field,
        field.type === "checkbox" ? field.checked : field.value,
      );
      field.addEventListener("input", () =>
        status(field.closest("[data-kwac-panel]"), ""),
      );
    }
    for (const button of root.querySelectorAll("[data-kwac-preview]")) {
      button.addEventListener("click", () => {
        const panel = button.closest("[data-kwac-panel]");
        const fields = [...panel.querySelectorAll("[data-kwac-field]")];
        if (!fields.every((field) => field.reportValidity())) return;
        status(
          panel,
          "Preview updated. These changes are temporary and have not been saved to your account.",
        );
      });
    }
    for (const button of root.querySelectorAll("[data-kwac-reset]")) {
      button.addEventListener("click", () => {
        const panel = button.closest("[data-kwac-panel]");
        panel.querySelectorAll("[data-kwac-field]").forEach((field) => {
          if (field.type === "checkbox") field.checked = defaults.get(field);
          else field.value = defaults.get(field);
        });
        if (panel.dataset.kwacPanel === "profile") clearPhoto();
        status(panel, "Preview reset.");
      });
    }

    // Local image preview only; image is never transmitted or persisted.
    const photoInput = root.querySelector("[data-kwac-photo-file]");
    const photo = root.querySelector("[data-kwac-photo] img");
    let photoUrl;
    function clearPhoto() {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = undefined;
      if (photo) {
        photo.removeAttribute("src");
        photo.hidden = true;
      }
      if (photoInput) photoInput.value = "";
    }
    if (photoInput && photo) {
      const profile = photoInput.closest("[data-kwac-panel]");
      photoInput.addEventListener("change", () => {
        const file = photoInput.files?.[0];
        if (!file) return;
        if (
          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size > 2 * 1024 * 1024
        ) {
          clearPhoto();
          status(profile, "Choose a JPG, PNG or WebP image of 2 MB or less.");
          return;
        }
        if (photoUrl) URL.revokeObjectURL(photoUrl);
        photoUrl = URL.createObjectURL(file);
        photo.src = photoUrl;
        photo.hidden = false;
        status(profile, "Image preview only — nothing has been uploaded.");
      });
      photo.addEventListener("error", () => {
        if (!photoUrl) return;
        clearPhoto();
        status(profile, "That file could not be displayed as an image.");
      });
      root
        .querySelector("[data-kwac-photo-remove]")
        ?.addEventListener("click", () => {
          clearPhoto();
          status(profile, "Image preview removed.");
        });
      window.addEventListener("pagehide", clearPhoto);
    }

    // Use KiloWatch's existing theme selector instead of creating a second storage key.
    const select = document.getElementById("themeSelect");
    const themeButtons = [...root.querySelectorAll("[data-kwac-theme]")];
    function syncTheme() {
      const chosen = document.documentElement.dataset.theme || "system";
      themeButtons.forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.kwacTheme === chosen),
        ),
      );
    }
    themeButtons.forEach((button) =>
      button.addEventListener("click", () => {
        const theme = button.dataset.kwacTheme;
        if (!select || !["light", "dark", "system"].includes(theme)) return;
        select.value = theme;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        syncTheme();
        status(
          button.closest("[data-kwac-panel]"),
          "Appearance updated for this browser.",
        );
      }),
    );
    select?.addEventListener("change", syncTheme);
    new MutationObserver(syncTheme).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    syncTheme();
  };
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
