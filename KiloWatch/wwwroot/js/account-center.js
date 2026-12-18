(() => {
  "use strict";
  const init = () => {
    const root = document.querySelector("[data-kwac]");
    if (!root) return;
    const panels = [...root.querySelectorAll("[data-kwac-panel]")];
    const nav = [...root.querySelectorAll("[data-kwac-nav]")];
    const keys = new Set(panels.map((p) => p.dataset.kwacPanel));
    const setStatus = (form, message, error = false) => {
      const el = form?.querySelector("[data-kwac-status]");
      if (el) { el.textContent = message; el.classList.toggle("is-error", error); }
    };
    const activate = (key) => {
      if (!keys.has(key)) key = "profile";
      root.dataset.section = key;
      panels.forEach((p) => p.hidden = p.dataset.kwacPanel !== key);
      nav.forEach((a) => a.toggleAttribute("aria-current", a.dataset.kwacNav === key));
    };
    nav.forEach((a) => a.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault(); history.pushState({}, "", a.href); activate(a.dataset.kwacNav);
    }));
    window.addEventListener("popstate", () => activate(new URL(location.href).searchParams.get("section") || "profile"));
    activate(root.dataset.section || "profile");

    const profileForm = root.querySelector("[data-kwac-profile-form]");
    const sidebarInitial = root.querySelector("[data-kwac-sidebar-initial]");
    profileForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!profileForm.reportValidity()) return;
      try {
        const response = await fetch(root.dataset.saveProfileUrl, { method: "POST", body: new FormData(profileForm) });
        if (!response.ok) throw new Error(await response.text());
        const profile = await response.json();
        const shownName = profile.fullName;
        root.querySelector("[data-kwac-sidebar-name]").textContent = shownName;
        if (sidebarInitial) sidebarInitial.textContent = shownName.trim()[0]?.toUpperCase() || "U";
        setStatus(profileForm, "Profile saved to your account.");
      } catch (err) { setStatus(profileForm, err.message || "Could not save profile.", true); }
    });

    const postForm = async (form, url, success) => {
      if (!form.reportValidity()) return;
      try {
        const response = await fetch(url, { method: "POST", body: new FormData(form) });
        const body = await response.text();
        if (!response.ok) throw new Error(body || "Request failed.");
        const result = body ? JSON.parse(body) : {};
        if (result.redirectUrl) { location.assign(result.redirectUrl); return; }
        form.reset(); setStatus(form, result.message || success);
      } catch (err) { setStatus(form, err.message || "Request failed.", true); }
    };
    root.querySelector("[data-kwac-password-form]")?.addEventListener("submit", (e) => {
      e.preventDefault(); postForm(e.currentTarget, root.dataset.passwordUrl, "Password changed successfully.");
    });
    root.querySelector("[data-kwac-delete-form]")?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (confirm("Delete your account and its linked meter data? This cannot be undone.")) postForm(e.currentTarget, root.dataset.deleteUrl, "Account deleted.");
    });

    const select = document.getElementById("themeSelect");
    const themeButtons = [...root.querySelectorAll("[data-kwac-theme]")];
    const syncTheme = () => themeButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kwacTheme === (document.documentElement.dataset.theme || "system"))));
    themeButtons.forEach((button) => button.addEventListener("click", () => {
      if (!select) return;
      select.value = button.dataset.kwacTheme; select.dispatchEvent(new Event("change", { bubbles: true })); syncTheme();
    }));
    select?.addEventListener("change", syncTheme);
    new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    syncTheme();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
