/* =========================================================
   KILOWATCH — ELECTRICITY ACCOUNT LINKING V4
   Fictional references only.
   No authentication or network requests.
========================================================= */

(() => {
  "use strict";

  const root = document.querySelector("[data-kw-meter]");
  if (!root) return;

  const $ = (s) => root.querySelector(s);

  const dialog = $("[data-kw-meter-dialog]");
  const manage = $("[data-kw-manage]");
  const form = $("[data-kw-meter-form]");

  const can = form.elements.can;
  const label = form.elements.label;
  const name = form.elements.accountName;

  const list = $("[data-kw-meter-list]");
  const energy = $("[data-kw-energy]");
  const error = $("[data-kw-meter-form-error]");
  const submit = form.querySelector("[type=submit]");

  const key = "kilowatch-demo-meter-references-v4";

  const id = () =>
    globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

  const normalized = (v) => v.replace(/[\s-]/g, "");

  const validCAN = (v) => typeof v === "string" && /^[0-9]{10}$/.test(v);

  const format = (v) =>
    [v.slice(0, 4), v.slice(4, 8), v.slice(8, 10)].filter(Boolean).join("-");

  const roles = ["viewer", "editor"];

  let records = [];
  let active = null;
  let preferred = null;
  let persistent = true;
  let legacy = false;

  let opener;
  let manageOpener;
  let current;

  let busy = false;
  let checking = false;
  let failed = false;
  let inputInvalid = false;
  let saved = false;

  let lastLive = "";
  let priorValue = "";
  let priorCaret = 0;

  const testMode =
    new URLSearchParams(location.search).get("linkAccountDemo") === "1";

  $("[data-kw-meter-test]").hidden = !testMode;

  /* =====================================================
       SESSION STORAGE
    ===================================================== */

  try {
    const data = JSON.parse(sessionStorage.getItem(key) || "{}");

    legacy = Boolean(
      sessionStorage.getItem("kilowatch-demo-meter-references-v1"),
    );

    if (Array.isArray(data.records)) {
      const seen = new Set();
      const ids = new Set();

      for (const r of data.records) {
        if (
          !r ||
          typeof r.id !== "string" ||
          typeof r.label !== "string" ||
          !validCAN(r.demoCAN) ||
          seen.has(r.demoCAN) ||
          ids.has(r.id) ||
          records.length >= 10
        )
          continue;

        seen.add(r.demoCAN);
        ids.add(r.id);

        records.push({
          id: r.id,
          demoCAN: r.demoCAN,
          label: r.label.slice(0, 40),

          members: Array.isArray(r.members)
            ? r.members
                .filter(
                  (m) =>
                    m &&
                    typeof m.id === "string" &&
                    typeof m.alias === "string" &&
                    roles.includes(m.role),
                )
                .slice(0, 10)
                .map((m) => ({
                  id: m.id,
                  alias: m.alias.slice(0, 40),
                  role: m.role,
                  state: m.state === "active" ? "active" : "pending",
                }))
            : [],
        });
      }
    }

    preferred = records.some((r) => r.id === data.preferred)
      ? data.preferred
      : records[0]?.id || null;

    active = records.some((r) => r.id === data.active)
      ? data.active
      : preferred;
  } catch {
    persistent = false;
  }

  function save() {
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          records,
          active,
          preferred,
        }),
      );
    } catch {
      persistent = false;
    }
  }

  /* =====================================================
       HELPER FUNCTIONS
    ===================================================== */

  function announce(text) {
    $("[data-kw-meter-status]").textContent =
      text + (persistent ? "" : " Changes are held in memory only.");
  }

  function emit() {
    root.dispatchEvent(
      new CustomEvent("kilowatch:demo-meter-change", {
        bubbles: true,
        detail: {
          activeId: active,
          defaultId: preferred,
          count: records.length,
          demo: true,
        },
      }),
    );
  }

  const mask = (r) => `••••••${r.demoCAN.slice(-4)}`;

  const duplicate = () =>
    validCAN(normalized(can.value))
      ? records.find((r) => r.demoCAN === normalized(can.value))
      : null;

  function element(tag, text, cls) {
    const n = document.createElement(tag);

    if (text !== undefined) {
      n.textContent = text;
    }

    if (cls) {
      n.className = cls;
    }

    return n;
  }

  function button(text, handler, cls = "") {
    const b = element("button", text, `kw-meter-button ${cls}`.trim());

    b.type = "button";
    b.addEventListener("click", handler);

    return b;
  }

  /* =====================================================
       DASHBOARD STATE INTEGRATION
    ===================================================== */

  function dashboardDisconnect() {
    const dash = document.querySelector("[data-dashboard-root]");

    const select = dash?.querySelector("[data-dashboard-state-select]");

    if (
      select &&
      ["success", "offline"].includes(dash.dataset.dashboardState)
    ) {
      select.value = "disconnected";

      select.dispatchEvent(
        new Event("change", {
          bubbles: true,
        }),
      );
    }
  }

  function dashboardResume() {
    const dash = document.querySelector("[data-dashboard-root]");

    if (dash?.dataset.dashboardState === "disconnected") {
      dash
        .querySelector(
          '[data-dashboard-panel="disconnected"] [data-state-show-sample]',
        )
        ?.click();
    }
  }

  /* =====================================================
       RENDER ELECTRICITY ACCOUNTS
    ===================================================== */

  function render() {
    list.replaceChildren();

    $("[data-kw-meter-empty]").hidden = records.length > 0;

    for (const r of records) {
      const item = element("div", undefined, "kw-meter-item");

      item.dataset.active = String(r.id === active);

      const info = element("div", undefined, "kw-meter-item-info");

      info.append(
        element("strong", r.label),
        element("small", `Meralco · ${mask(r)} · Demo, unverified`),
      );

      if (r.id === preferred) {
        info.append(element("span", "Default", "kw-meter-tag"));
      }

      if (r.id === active) {
        info.append(element("span", "Selected", "kw-meter-tag"));
      }

      const actions = element("div", undefined, "kw-meter-item-actions");

      const select = button(r.id === active ? "Selected" : "Select", () =>
        selectRecord(r),
      );

      select.setAttribute("aria-pressed", String(r.id === active));

      select.setAttribute(
        "aria-label",
        `Select ${r.label}, ending ${r.demoCAN.slice(-4)}`,
      );

      const def = button(r.id === preferred ? "Default" : "Set default", () => {
        preferred = r.id;

        save();
        render();

        list.querySelector('[aria-pressed="true"]')?.focus();

        announce(`${r.label} set as default.`);

        emit();
      });

      def.dataset.default = String(r.id === preferred);

      def.disabled = r.id === preferred;

      const edit = button("Rename", (e) =>
        openManage(r, "rename", e.currentTarget),
      );

      const share = button(`Sharing (${r.members.length})`, (e) =>
        openManage(r, "share", e.currentTarget),
      );

      const unlink = button(
        "Unlink",
        (e) => openManage(r, "unlink", e.currentTarget),
        "kw-meter-danger",
      );

      actions.append(select, def, edit, share, unlink);

      item.append(info, actions);
      list.append(item);
    }
  }

  /* =====================================================
       SELECT ACTIVE ACCOUNT
    ===================================================== */

  function selectRecord(r, { focus = true } = {}) {
    active = r.id;

    save();
    render();

    announce(`${r.label} selected. Dashboard readings remain sample data.`);

    emit();
    dashboardResume();

    if (focus) {
      list.querySelector('[aria-pressed="true"]')?.focus();
    }
  }

  /* =====================================================
       FORM VALIDATION
    ===================================================== */

  function fieldError(input, message) {
    const node = $(`#${input.id}-error`);

    node.textContent = message;
    node.hidden = !message;

    if (message) {
      input.setAttribute("aria-invalid", "true");
    } else {
      input.removeAttribute("aria-invalid");
    }
  }

  function showError(message) {
    error.textContent = message;
    error.hidden = !message;
  }

  /* =====================================================
       FUTURISTIC ENERGY REACTOR
    ===================================================== */

  function update(stage) {
    if (stage) {
      energy.dataset.stage = stage;
    }

    const digits = normalized(can.value);
    const count = Math.min(10, digits.length);

    const valid = validCAN(digits) && !inputInvalid;

    const validName = !!name.value.trim();

    const dup = valid ? duplicate() : null;

    const complete = Number(valid) + Number(validName);

    const ready =
      valid &&
      validName &&
      !dup &&
      navigator.onLine !== false &&
      !busy &&
      !saved;

    const state = saved
      ? "saved"
      : checking
        ? "checking"
        : busy
          ? "saving"
          : inputInvalid
            ? "invalid"
            : dup
              ? "duplicate"
              : navigator.onLine === false
                ? "offline"
                : failed
                  ? "error"
                  : ready
                    ? "ready"
                    : "typing";

    const displayed = state;

    energy.dataset.status = displayed;

    energy.dataset.ready = String(
      displayed === "ready" || displayed === "saved",
    );

    energy.dataset.format = valid ? "valid" : can.value ? "partial" : "empty";

    /* FIVE LIGHTNING BOLTS */

    [...energy.querySelectorAll("[data-kw-bolt]")].forEach((b, i) => {
      const charge = Math.max(0, Math.min(2, count - i * 2));

      b.dataset.charge = String(charge);

      b.style.setProperty("--bolt-charge", `${charge * 50}%`);
    });

    /* LONG LIGHTNING BAR */

    const bar = $("[data-kw-lightning-bar]");

    bar.style.setProperty("--lightning-charge", `${count * 10}%`);

    bar.setAttribute("aria-valuenow", String(count));

    bar.setAttribute("aria-valuetext", `${count} of 10 digits entered`);

    $("[data-kw-charge-count]").textContent = `${count} / 10 digits`;

    $("[data-kw-charge-percent]").textContent = `${count * 10}%`;

    $("[data-kw-energy-count]").textContent = `${complete}/2`;

    $('[data-kw-step="can"]').dataset.complete = String(valid);

    $('[data-kw-step="name"]').dataset.complete = String(validName);

    can.closest(".kw-meter-field").dataset.complete = String(valid && !dup);

    name.closest(".kw-meter-field").dataset.complete = String(validName);

    label.closest(".kw-meter-field").dataset.complete = String(
      !!label.value.trim(),
    );

    /* REACTOR STATE MESSAGES */

    const title = {
      saved: "Demo reference saved",
      checking: "Checking demo references",
      saving: "Saving your demo reference",
      invalid: "Check your CAN",
      duplicate: "Account already linked",
      offline: "Connection unavailable",
      error: "Unable to save demo account",
      ready: "Ready to save demo account",

      typing: valid
        ? "Add a fictional account name"
        : "Charging your energy account",
    }[displayed];

    const desc = {
      saved: "No live account connection was made.",

      checking:
        "Checking the local list again before saving; not verifying ownership.",

      saving: "Completing the local demo save.",

      invalid: "Enter exactly ten digits using numbers only.",

      duplicate: "Switch to your existing reference or enter another CAN.",

      offline: "Your details are preserved. Reconnect to retry.",

      error: "Your details are preserved. Review the error and retry.",

      ready: "Format and required fields complete. Ownership is not verified.",

      typing: valid
        ? "CAN format complete. No ownership verification performed."
        : "Enter a fictional 10-digit CAN to charge the meter.",
    }[displayed];

    $("[data-kw-energy-title]").textContent = title;

    $("[data-kw-energy-description]").textContent = desc;

    const msg = `${complete} of 2 required fields complete. ${title}.`;

    if (msg !== lastLive) {
      $("[data-kw-energy-live]").textContent = msg;

      lastLive = msg;
    }

    /* DUPLICATE ACCOUNT DETECTION */

    $("[data-kw-duplicate]").hidden = !dup;

    $("[data-kw-duplicate-copy]").textContent = dup
      ? `${dup.label} · ${mask(dup)} is already in your demo accounts.`
      : "";

    fieldError(
      can,

      inputInvalid
        ? "Use no more than ten digits; only numbers, spaces and hyphens are allowed."
        : dup
          ? "This sample CAN is already linked."
          : "",
    );

    submit.disabled = !ready;

    form.setAttribute("aria-busy", String(busy));

    $("[data-kw-meter-submit-text]").textContent = saved
      ? "Saved"
      : checking
        ? "Checking…"
        : busy
          ? "Saving…"
          : failed
            ? "Retry save"
            : "Save demo account";

    for (const field of [can, label, name, form.elements.sampleError]) {
      field.disabled = busy || saved;
    }

    $("[data-kw-meter-sample]").disabled = busy || saved;
  }

  /* =====================================================
       AUTOMATIC CAN FORMATTING
    ===================================================== */

  function changed(stage) {
    failed = false;

    showError("");

    $("[data-kw-discard]").hidden = true;

    update(stage);
  }

  can.addEventListener("beforeinput", () => {
    priorValue = can.value;

    priorCaret = can.selectionStart ?? can.value.length;
  });

  can.addEventListener("input", (e) => {
    const raw = can.value;

    const caret = can.selectionStart ?? raw.length;

    let digits = normalized(raw);

    if (!/^[0-9]*$/.test(digits) || digits.length > 10) {
      can.value = priorValue;

      can.setSelectionRange(priorCaret, priorCaret);

      inputInvalid = true;

      changed("can");

      return;
    }

    let left = normalized(raw.slice(0, caret)).length;

    if (
      e.inputType === "deleteContentBackward" &&
      raw.length < priorValue.length &&
      digits === normalized(priorValue) &&
      left > 0
    ) {
      digits = digits.slice(0, left - 1) + digits.slice(left);

      left--;
    }

    can.value = format(digits);

    let pos = 0;
    let seen = 0;

    while (pos < can.value.length && seen < left) {
      if (/\d/.test(can.value[pos])) {
        seen++;
      }

      pos++;
    }

    can.setSelectionRange(pos, pos);

    priorValue = can.value;
    priorCaret = pos;

    inputInvalid = false;

    changed("can");
  });

  for (const f of [label, name]) {
    f.addEventListener("input", () => {
      fieldError(name, "");

      changed(f === label ? "label" : "name");
    });
  }

  for (const f of [can, label, name]) {
    f.addEventListener("focus", () => {
      update(f.closest(".kw-meter-field").dataset.kwField);
    });
  }

  form.elements.sampleError.addEventListener("change", () => update("can"));

  /* =====================================================
       UNSAVED CHANGES PROTECTION
    ===================================================== */

  function dirty() {
    return !saved && Boolean(can.value || label.value || name.value);
  }

  function requestClose() {
    if (busy) return;

    if (dirty()) {
      $("[data-kw-discard]").hidden = false;

      $("[data-kw-keep]").focus();
    } else {
      dialog.close();
    }
  }

  /* =====================================================
       OPEN ACCOUNT LINKING MODAL
    ===================================================== */

  function open(e) {
    if (dialog.open || manage.open) return;

    opener = e?.currentTarget || $("[data-kw-meter-open]");

    form.reset();

    busy = checking = failed = inputInvalid = saved = false;

    priorValue = "";
    priorCaret = 0;

    showError("");
    fieldError(name, "");

    $("[data-kw-discard]").hidden = true;

    update("can");

    dialog.showModal();

    can.focus();
  }

  $("[data-kw-meter-open]").addEventListener("click", open);

  /* DISCONNECTED DASHBOARD CTA */

  const disconnectedActions = document.querySelector(
    '[data-dashboard-panel="disconnected"] .kw-state-actions',
  );

  if (
    disconnectedActions &&
    !disconnectedActions.querySelector("[data-kw-open-meter-dialog]")
  ) {
    const b = button("Link demo Meralco account", () => {});

    b.className = "kw-state-button";

    b.setAttribute("data-kw-open-meter-dialog", "");

    disconnectedActions.prepend(b);
  }

  document
    .querySelectorAll("[data-kw-open-meter-dialog]")
    .forEach((b) => b.addEventListener("click", open));

  root
    .querySelectorAll("[data-kw-meter-close]")
    .forEach((b) => b.addEventListener("click", requestClose));

  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();

    requestClose();
  });

  $("[data-kw-keep]").addEventListener("click", () => {
    $("[data-kw-discard]").hidden = true;

    can.focus();
  });

  $("[data-kw-discard-yes]").addEventListener("click", () => dialog.close());

  dialog.addEventListener("close", () => {
    form.reset();

    busy = checking = failed = inputInvalid = saved = false;

    priorValue = "";

    showError("");

    update("can");

    if (opener?.isConnected && !opener.closest("[hidden]")) {
      opener.focus();
    } else {
      $("[data-kw-meter-open]").focus();
    }
  });

  /* =====================================================
       USE SAMPLE ACCOUNT
    ===================================================== */

  $("[data-kw-meter-sample]").addEventListener("click", () => {
    can.value = "0102-3948-22";
    priorValue = can.value;

    inputInvalid = false;

    label.value = "Home";
    name.value = "Sample Household";

    fieldError(name, "");

    changed("can");

    can.focus();
  });

  /* =====================================================
       SWITCH TO EXISTING ACCOUNT
    ===================================================== */

  $("[data-kw-switch-existing]").addEventListener("click", () => {
    const r = duplicate();

    if (!r || busy) return;

    saved = true;

    dialog.close();

    selectRecord(r);
  });

  /* =====================================================
       SUBMISSION AND RETRY
    ===================================================== */

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (busy || saved) return;

    const digits = normalized(can.value);

    if (
      !validCAN(digits) ||
      inputInvalid ||
      duplicate() ||
      !name.value.trim() ||
      navigator.onLine === false
    ) {
      update();

      return;
    }

    if (records.length >= 10) {
      failed = true;

      showError("You can save up to 10 demo references. Unlink one first.");

      update();

      return;
    }

    busy = checking = true;
    failed = false;

    showError("");

    update();

    /* LOCAL CHECKING PREVIEW */

    await new Promise((resolve) => setTimeout(resolve, 150));

    checking = false;

    if (duplicate()) {
      busy = false;

      update();

      return;
    }

    update();

    /* LOCAL SAVING PREVIEW */

    await new Promise((resolve) => setTimeout(resolve, 250));

    busy = false;

    if (
      navigator.onLine === false ||
      (testMode && form.elements.sampleError.checked)
    ) {
      failed = true;

      showError(
        navigator.onLine === false
          ? "Connection unavailable. Reconnect and retry."
          : "Simulated failure. No reference saved. Uncheck the test option and retry.",
      );

      update();

      return;
    }

    if (duplicate()) {
      update();

      return;
    }

    const r = {
      id: id(),

      demoCAN: digits,

      label: label.value.trim() || `Meter ${records.length + 1}`,

      members: [],
    };

    records.push(r);

    active = r.id;

    if (!preferred) {
      preferred = r.id;
    }

    save();
    render();

    saved = true;

    update();

    announce(
      `${r.label} saved as a demo reference. No utility account verified.`,
    );

    emit();

    /* SUCCESS CONFIRMATION */

    setTimeout(() => {
      if (dialog.open && saved) {
        dialog.close();

        dashboardResume();
      }
    }, 350);
  });

  /* =====================================================
       CONNECTION MONITORING
    ===================================================== */

  window.addEventListener("offline", () => {
    if (dialog.open) update();
  });

  window.addEventListener("online", () => {
    if (dialog.open) update();
  });

  function beforeUnload(e) {
    if (dialog.open && dirty()) {
      e.preventDefault();

      e.returnValue = "";
    }
  }

  window.addEventListener("beforeunload", beforeUnload);

  /* =====================================================
       ACCOUNT MANAGEMENT MODALS
    ===================================================== */

  const renameForm = $("[data-kw-rename-form]");

  const inviteForm = $("[data-kw-invite-form]");

  function openManage(r, panel, trigger) {
    if (dialog.open || manage.open) return;

    current = r;
    manageOpener = trigger;

    $("#kw-meter-manage-title").textContent = {
      rename: "Rename electricity account",

      unlink: "Unlink electricity account",

      share: "Household sharing",
    }[panel];

    $("[data-kw-manage-subtitle]").textContent =
      `${r.label} · ${mask(r)} · Demo, unverified`;

    root
      .querySelectorAll("[data-kw-manage-panel]")
      .forEach((n) => (n.hidden = n.dataset.kwManagePanel !== panel));

    renameForm.elements.nickname.value = r.label;

    inviteForm.reset();

    $("[data-kw-share-status]").textContent = "";

    if (panel === "share") {
      renderMembers();
    }

    manage.showModal();

    if (panel === "rename") {
      renameForm.elements.nickname.focus();
    }
  }

  root
    .querySelectorAll("[data-kw-manage-close]")
    .forEach((b) => b.addEventListener("click", () => manage.close()));

  manage.addEventListener("close", () => {
    current = null;

    if (manageOpener?.isConnected) {
      manageOpener.focus();
    } else {
      $("[data-kw-meter-open]").focus();
    }
  });

  /* =====================================================
       RENAME ACCOUNT
    ===================================================== */

  renameForm.addEventListener("submit", (e) => {
    e.preventDefault();

    if (!current) return;

    const value = renameForm.elements.nickname.value.trim();

    if (!value) {
      renameForm.elements.nickname.setCustomValidity(
        "Enter a non-empty label.",
      );

      renameForm.elements.nickname.reportValidity();

      return;
    }

    current.label = value;

    save();
    render();

    manage.close();

    announce("Demo account renamed.");

    emit();
  });

  renameForm.elements.nickname.addEventListener("input", () => {
    renameForm.elements.nickname.setCustomValidity("");
  });

  /* =====================================================
       UNLINK ACCOUNT
    ===================================================== */

  $("[data-kw-unlink-confirm]").addEventListener("click", () => {
    if (!current) return;

    const rid = current.id;

    records = records.filter((r) => r.id !== rid);

    if (preferred === rid) {
      preferred = records[0]?.id || null;
    }

    if (active === rid) {
      active = preferred || records[0]?.id || null;
    }

    save();
    render();

    manage.close();

    announce(
      records.length
        ? "Demo account unlinked."
        : "Last demo account unlinked. Link a reference or view sample data.",
    );

    emit();

    if (!records.length) {
      dashboardDisconnect();
    }
  });

  /* =====================================================
       HOUSEHOLD SHARING — DEMO ONLY
    ===================================================== */

  function shareStatus(text) {
    $("[data-kw-share-status]").textContent = text;
  }

  function renderMembers() {
    const target = $("[data-kw-members]");

    target.replaceChildren();

    if (!current) return;

    if (!current.members.length) {
      target.append(element("p", "No demo members yet."));
    }

    for (const m of current.members) {
      const row = element("div", undefined, "kw-meter-member");

      const info = element("div");

      info.append(
        element("strong", m.alias),

        element(
          "small",
          m.state === "pending"
            ? "Pending demo invitation"
            : "Demo membership active",
        ),
      );

      const role = element("select");

      role.setAttribute("aria-label", `Role for ${m.alias}`);

      for (const r of roles) {
        const opt = element("option", r === "viewer" ? "Viewer" : "Editor");

        opt.value = r;

        role.append(opt);
      }

      role.value = m.role;

      role.addEventListener("change", () => {
        m.role = role.value;

        save();

        shareStatus("Demo role updated.");
      });

      row.append(info, role);

      if (m.state === "pending") {
        row.append(
          button("Simulate accept", () => {
            m.state = "active";

            save();

            renderMembers();

            shareStatus(
              "Demo invitation accepted. No access granted to a real user.",
            );
          }),
        );
      }

      row.append(
        button(
          m.state === "pending" ? "Revoke" : "Remove",

          () => {
            current.members = current.members.filter((x) => x.id !== m.id);

            save();

            renderMembers();

            shareStatus("Demo membership removed.");
          },

          "kw-meter-danger",
        ),
      );

      target.append(row);
    }
  }

  /* =====================================================
       CREATE HOUSEHOLD INVITATION
    ===================================================== */

  inviteForm.addEventListener("submit", (e) => {
    e.preventDefault();

    if (!current) return;

    const alias = inviteForm.elements.alias.value.trim();

    const role = inviteForm.elements.role.value;

    if (!alias || !roles.includes(role)) {
      shareStatus("Enter a fictional member alias and choose a role.");

      return;
    }

    if (current.members.length >= 10) {
      shareStatus("Maximum 10 demo members.");

      return;
    }

    if (
      current.members.some((m) => m.alias.toLowerCase() === alias.toLowerCase())
    ) {
      shareStatus("That sample member already exists.");

      return;
    }

    current.members.push({
      id: id(),

      alias,

      role,

      state: "pending",
    });

    save();

    renderMembers();

    inviteForm.reset();

    shareStatus("Demo invitation created. No message was sent.");
  });

  /* =====================================================
       DASHBOARD ACCOUNT ADAPTER

       IMPORTANT:
       Connects electricity-accounts.js with
       dashboard-context.js.
    ===================================================== */

  window.KiloWatchDemoAccounts = Object.freeze({
    getSnapshot() {
      return {
        activeId: active,

        defaultId: preferred,

        demo: true,

        accounts: records.map((r) => ({
          id: r.id,

          label: r.label,

          maskedCAN: mask(r),
        })),
      };
    },

    select(accountId) {
      const record = records.find((r) => r.id === accountId);

      if (!record || dialog.open || manage.open || busy) {
        return false;
      }

      if (record.id !== active) {
        selectRecord(record, {
          focus: false,
        });
      }

      return true;
    },
  });

  /* =====================================================
       INITIALIZATION
    ===================================================== */

  render();

  update("can");

  if (legacy) {
    announce(
      "Older v1–v3 masked references are not imported because exact duplicate detection is impossible. Add fresh fictional references in v4.",
    );
  }
})();
