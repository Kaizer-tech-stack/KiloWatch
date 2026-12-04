(() => {
  "use strict";
  const root = document.querySelector("[data-kw-meter]");
  if (!root) return;
  const find = (selector) => root.querySelector(selector);
  const dialog = find("[data-kw-meter-dialog]");
  const form = find("[data-kw-meter-form]");
  const can = form.elements.can,
    label = form.elements.label,
    name = form.elements.accountName;
  const list = find("[data-kw-meter-list]"),
    status = find("[data-kw-meter-status]");
  const formError = find("[data-kw-meter-form-error]");
  const key = "kilowatch-demo-meter-references-v1";
  let records = [],
    active = null,
    persistent = true,
    opener;
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || "{}");
    if (Array.isArray(data.records))
      records = data.records
        .filter(
          (r) =>
            r &&
            typeof r.id === "string" &&
            typeof r.label === "string" &&
            /^\d{4}$/.test(r.last4),
        )
        .slice(0, 10)
        .map((r) => ({
          id: r.id,
          label: r.label.slice(0, 40),
          last4: r.last4,
        }));
    active = records.some((r) => r.id === data.active)
      ? data.active
      : records[0]?.id || null;
  } catch {
    persistent = false;
  }
  function save() {
    try {
      sessionStorage.setItem(key, JSON.stringify({ records, active }));
    } catch {
      persistent = false;
    }
  }
  function announce(message) {
    status.textContent =
      message + (persistent ? "" : " Changes are held in memory only.");
  }
  function button(text, handler) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "kw-meter-button";
    b.textContent = text;
    b.addEventListener("click", handler);
    return b;
  }
  function render() {
    list.replaceChildren();
    find("[data-kw-meter-empty]").hidden = records.length > 0;
    records.forEach((r) => {
      const item = document.createElement("div");
      item.className = "kw-meter-item";
      item.dataset.active = String(r.id === active);
      const info = document.createElement("div");
      info.className = "kw-meter-item-info";
      const title = document.createElement("strong");
      title.textContent = r.label;
      const detail = document.createElement("small");
      detail.textContent = `Meralco · ••••••${r.last4} · Demo, unverified`;
      info.append(title, detail);
      const actions = document.createElement("div");
      actions.className = "kw-meter-item-actions";
      const select = button(r.id === active ? "Selected" : "Select", () => {
        active = r.id;
        save();
        render();
        list.querySelector('[aria-pressed="true"]')?.focus();
        announce(`${r.label} selected. Sample readings are unchanged.`);
      });
      select.setAttribute("aria-pressed", String(r.id === active));
      select.setAttribute("aria-label", `Select ${r.label}, ending ${r.last4}`);
      const remove = button("Remove", () => {
        records = records.filter((x) => x.id !== r.id);
        if (active === r.id) active = records[0]?.id || null;
        save();
        render();
        find("[data-kw-meter-open]").focus();
        announce("Demo account removed.");
      });
      remove.setAttribute("aria-label", `Remove ${r.label}, ending ${r.last4}`);
      actions.append(select, remove);
      item.append(info, actions);
      list.append(item);
    });
  }
  function fieldError(input, message) {
    const node = find(`#${input.id}-error`);
    node.textContent = message;
    node.hidden = !message;
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }
  function clearErrors() {
    fieldError(can, "");
    fieldError(name, "");
    formError.hidden = true;
    formError.textContent = "";
  }
  const energy = find("[data-kw-energy]");
  const bolts = [...energy.querySelectorAll("[data-kw-bolt]")];
  const lightningBar = find("[data-kw-lightning-bar]");
  const fields = [can, label, name];
  let lastAnnouncement = "";
  function updateEnergy(stage) {
    const digits = can.value.replace(/[^0-9]/g, "");
    const validCan = /^\d{10}$/.test(can.value.replace(/[\s-]/g, ""));
    const validName = name.value.trim().length > 0;
    const completed = Number(validCan) + Number(validName);
    const ready = completed === 2;
    energy.dataset.ready = String(ready);
    if (stage) energy.dataset.stage = stage;
    energy.dataset.format = validCan
      ? "valid"
      : can.value.trim()
        ? "partial"
        : "empty";
    const count = Math.min(10, digits.length);
    const percent = count * 10;
    bolts.forEach((bolt, index) => {
      const charge = Math.max(0, Math.min(2, count - index * 2));
      bolt.dataset.charge = String(charge);
      bolt.style.setProperty("--bolt-charge", `${charge * 50}%`);
    });
    lightningBar.style.setProperty("--lightning-charge", `${percent}%`);
    lightningBar.setAttribute("aria-valuenow", String(count));
    lightningBar.setAttribute(
      "aria-valuetext",
      `${count} of 10 digits entered${digits.length > 10 ? " (too many digits)" : ""}`,
    );
    find("[data-kw-charge-count]").textContent = `${digits.length} / 10 digits`;
    find("[data-kw-charge-percent]").textContent = `${percent}%`;
    find("[data-kw-energy-count]").textContent = `${completed}/2`;
    find('[data-kw-step="can"]').dataset.complete = String(validCan);
    find('[data-kw-step="name"]').dataset.complete = String(validName);
    can.closest(".kw-meter-field").dataset.complete = String(validCan);
    name.closest(".kw-meter-field").dataset.complete = String(validName);
    label.closest(".kw-meter-field").dataset.complete = String(
      Boolean(label.value.trim()),
    );
    const title = ready
      ? "Ready to save demo reference"
      : !validCan
        ? digits.length >= 10
          ? "Check the CAN format"
          : "Enter your sample CAN"
        : "Add a fictional account name";
    find("[data-kw-energy-title]").textContent = title;
    find("[data-kw-energy-description]").textContent = ready
      ? "Required fields complete. No ownership verification performed."
      : "Complete the two required fields to save a reference.";
    const announcement = `${completed} of 2 required fields complete. ${ready ? "Ready to save a demo reference." : ""}`;
    if (announcement !== lastAnnouncement) {
      find("[data-kw-energy-live]").textContent = announcement;
      lastAnnouncement = announcement;
    }
  }
  for (const field of fields) {
    const stage = field.closest(".kw-meter-field").dataset.kwField;
    field.addEventListener("focus", () => updateEnergy(stage));
    field.addEventListener("input", () => {
      updateEnergy(stage);
      formError.hidden = true;
    });
  }
  function open(e) {
    if (dialog.open) return;
    opener = e?.currentTarget || find("[data-kw-meter-open]");
    form.reset();
    clearErrors();
    updateEnergy("can");
    dialog.showModal();
    can.focus();
  }
  find("[data-kw-meter-open]").addEventListener("click", open);
  document
    .querySelectorAll("[data-kw-open-meter-dialog]")
    .forEach((b) => b.addEventListener("click", open));
  root
    .querySelectorAll("[data-kw-meter-close]")
    .forEach((b) => b.addEventListener("click", () => dialog.close()));
  dialog.addEventListener("close", () => {
    form.reset();
    clearErrors();
    updateEnergy("can");
    opener?.focus();
  });
  find("[data-kw-meter-sample]").addEventListener("click", () => {
    can.value = "0102-3948-22";
    label.value = "Home";
    name.value = "Sample Household";
    clearErrors();
    updateEnergy("can");
    can.focus();
  });
  find("[data-kw-meter-test]").hidden =
    new URLSearchParams(location.search).get("linkAccountDemo") !== "1";
  for (const input of [can, name])
    input.addEventListener("input", () => fieldError(input, ""));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors();
    const digits = can.value.replace(/[\s-]/g, "");
    const validCan = /^\d{10}$/.test(digits),
      validName = name.value.trim().length > 0;
    if (!validCan) fieldError(can, "Enter exactly 10 digits.");
    if (!validName) fieldError(name, "Enter a fictional account name.");
    if (!validCan || !validName) {
      (validCan ? name : can).focus();
      return;
    }
    if (
      !find("[data-kw-meter-test]").hidden &&
      form.elements.sampleError.checked
    ) {
      formError.textContent =
        "Sample connection error. No account was saved. Uncheck the test option to retry.";
      formError.hidden = false;
      return;
    }
    if (records.length >= 10) {
      formError.textContent =
        "You can save up to 10 demo references. Remove one first.";
      formError.hidden = false;
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const formData = new FormData(form);
      const token = form.querySelector('input[name="__RequestVerificationToken"]')?.value;
      const actionUrl = form.getAttribute("action") || "/MeralcoAccounts/CreateDemoAccount";

      const response = await fetch(actionUrl, {
        method: "POST",
        headers: token ? { RequestVerificationToken: token } : {},
        body: formData,
      });

      if (!response.ok) {
        formError.textContent = "Could not save account to the server.";
        formError.hidden = false;
        if (submitBtn) submitBtn.disabled = false;
        return;
      }

      const nickname = label.value.trim() || `Meter ${records.length + 1}`;
      const r = {
        id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
        label: nickname,
        last4: digits.slice(-4),
      };
      records.push(r);
      active = r.id;
      save();
      render();
      dialog.close();
      window.location.reload();
    } catch {
      formError.textContent = "Network error while saving account.";
      formError.hidden = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  });
  updateEnergy("can");
  render();
})();