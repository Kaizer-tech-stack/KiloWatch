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

    if ($("[data-kw-meter-test]")) {
        $("[data-kw-meter-test]").hidden = !testMode;
    }

    /* =====================================================
         SESSION STORAGE & DOM SEEDING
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
                    dbId: r.dbId ?? (Number(r.id) || null),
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

    /* The database is the source of truth for accounts. The dashboard renders the
       user's saved accounts into the account <select>; rebuild the list from it on
       every page load so ids always match the server. Only demo-only extras
       (household members, the "default" choice) are kept from session storage. */
    {
        const selectEl = document.querySelector("[data-kw-account-select]");
        const serverOptions = [...(selectEl?.querySelectorAll("option[value]") || [])]
            .filter((opt) => opt.value);

        if (selectEl) {
            const stored = new Map(records.map((r) => [r.id, r]));
            const seenCans = new Set();
            const fromServer = [];

            for (let i = 0; i < serverOptions.length && fromServer.length < 10; i++) {
                const opt = serverOptions[i];
                const digits = normalized(opt.dataset.can || "");
                const cleanLabel = (opt.textContent || "")
                    .replace(/\s*\(•+[^)]*\)\s*$/, "")
                    .trim() || `Meter ${i + 1}`;

                const safeCAN = validCAN(digits) ? digits : String(i + 1).padStart(10, "0");
                if (seenCans.has(safeCAN)) continue;
                seenCans.add(safeCAN);

                const id = String(opt.value);
                fromServer.push({
                    id,
                    dbId: Number(opt.value),
                    demoCAN: safeCAN,
                    label: cleanLabel.slice(0, 40),
                    members: stored.get(id)?.members || [],
                });
            }

            records = fromServer;

            preferred = records.some((r) => r.id === preferred)
                ? preferred
                : records[0]?.id || null;

            // The account the server is showing is the active one.
            const shown = selectEl.selectedOptions[0]?.value;
            active = records.some((r) => r.id === shown) ? shown : preferred;

            save();
        }
    }

    // Opens the dashboard for a saved account so every server report uses it.
    function openAccount(dbId) {
        const url = new URL("/Dashboard", window.location.origin);
        if (dbId) url.searchParams.set("accountId", String(dbId));
        window.location.assign(url.toString());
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
        const statusEl = $("[data-kw-meter-status]");
        if (!statusEl) return;
        statusEl.textContent =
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

        if ($("[data-kw-meter-empty]")) {
            $("[data-kw-meter-empty]").hidden = records.length > 0;
        }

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
        const changed = r.id !== active;
        active = r.id;

        save();

        // Load the dashboard for this account so the readings, bill and charts match it.
        if (changed && r.dbId) {
            announce(`Opening ${r.label}…`);
            openAccount(r.dbId);
            return;
        }

        render();

        announce(`${r.label} selected.`);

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
        if (!node) return;

        node.textContent = message;
        node.hidden = !message;

        if (message) {
            input.setAttribute("aria-invalid", "true");
        } else {
            input.removeAttribute("aria-invalid");
        }
    }

    function showError(message) {
        if (!error) return;
        error.textContent = message;
        error.hidden = !message;
    }

    /* =====================================================
         FUTURISTIC ENERGY REACTOR
      ===================================================== */

    function update(stage) {
        if (!energy) return;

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

        [...energy.querySelectorAll("[data-kw-bolt]")].forEach((b, i) => {
            const charge = Math.max(0, Math.min(2, count - i * 2));

            b.dataset.charge = String(charge);

            b.style.setProperty("--bolt-charge", `${charge * 50}%`);
        });

        const bar = $("[data-kw-lightning-bar]");
        if (bar) {
            bar.style.setProperty("--lightning-charge", `${count * 10}%`);
            bar.setAttribute("aria-valuenow", String(count));
            bar.setAttribute("aria-valuetext", `${count} of 10 digits entered`);
        }

        if ($("[data-kw-charge-count]")) {
            $("[data-kw-charge-count]").textContent = `${count} / 10 digits`;
        }
        if ($("[data-kw-charge-percent]")) {
            $("[data-kw-charge-percent]").textContent = `${count * 10}%`;
        }
        if ($("[data-kw-energy-count]")) {
            $("[data-kw-energy-count]").textContent = `${complete}/2`;
        }

        if ($('[data-kw-step="can"]')) {
            $('[data-kw-step="can"]').dataset.complete = String(valid);
        }
        if ($('[data-kw-step="name"]')) {
            $('[data-kw-step="name"]').dataset.complete = String(validName);
        }

        can.closest(".kw-meter-field").dataset.complete = String(valid && !dup);
        name.closest(".kw-meter-field").dataset.complete = String(validName);
        label.closest(".kw-meter-field").dataset.complete = String(
            !!label.value.trim(),
        );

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
            saving: "Saving to your account...",
            invalid: "Enter exactly ten digits using numbers only.",
            duplicate: "Switch to your existing reference or enter another CAN.",
            offline: "Your details are preserved. Reconnect to retry.",
            error: "Your details are preserved. Review the error and retry.",
            ready: "Format and required fields complete. Ownership is not verified.",
            typing: valid
                ? "CAN format complete. No ownership verification performed."
                : "Enter a fictional 10-digit CAN to charge the meter.",
        }[displayed];

        if ($("[data-kw-energy-title]")) {
            $("[data-kw-energy-title]").textContent = title;
        }
        if ($("[data-kw-energy-description]")) {
            $("[data-kw-energy-description]").textContent = desc;
        }

        const msg = `${complete} of 2 required fields complete. ${title}.`;

        if (msg !== lastLive && $("[data-kw-energy-live]")) {
            $("[data-kw-energy-live]").textContent = msg;
            lastLive = msg;
        }

        if ($("[data-kw-duplicate]")) {
            $("[data-kw-duplicate]").hidden = !dup;
        }
        if ($("[data-kw-duplicate-copy]")) {
            $("[data-kw-duplicate-copy]").textContent = dup
                ? `${dup.label} · ${mask(dup)} is already in your demo accounts.`
                : "";
        }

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

        if ($("[data-kw-meter-submit-text]")) {
            $("[data-kw-meter-submit-text]").textContent = saved
                ? "Saved"
                : checking
                    ? "Checking…"
                    : busy
                        ? "Saving…"
                        : failed
                            ? "Retry save"
                            : "Save demo account";
        }

        for (const field of [can, label, name, form.elements.sampleError]) {
            if (field) field.disabled = busy || saved;
        }

        if ($("[data-kw-meter-sample]")) {
            $("[data-kw-meter-sample]").disabled = busy || saved;
        }
    }

    /* =====================================================
         AUTOMATIC CAN FORMATTING
      ===================================================== */

    function changed(stage) {
        failed = false;

        showError("");

        if ($("[data-kw-discard]")) {
            $("[data-kw-discard]").hidden = true;
        }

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

    form.elements.sampleError?.addEventListener("change", () => update("can"));

    /* =====================================================
         UNSAVED CHANGES PROTECTION
      ===================================================== */

    function dirty() {
        return !saved && Boolean(can.value || label.value || name.value);
    }

    function requestClose() {
        if (busy) return;

        if (dirty() && $("[data-kw-discard]") && $("[data-kw-keep]")) {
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

        if ($("[data-kw-discard]")) {
            $("[data-kw-discard]").hidden = true;
        }

        update("can");

        dialog.showModal();

        can.focus();
    }

    $("[data-kw-meter-open]")?.addEventListener("click", open);

    const disconnectedActions = document.querySelector(
        '[data-dashboard-panel="disconnected"] .kw-state-actions',
    );

    if (
        disconnectedActions &&
        !disconnectedActions.querySelector("[data-kw-open-meter-dialog]")
    ) {
        const b = button("Link demo Meralco account", () => { });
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

    $("[data-kw-keep]")?.addEventListener("click", () => {
        $("[data-kw-discard]").hidden = true;
        can.focus();
    });

    $("[data-kw-discard-yes]")?.addEventListener("click", () => dialog.close());

    dialog.addEventListener("close", () => {
        form.reset();
        busy = checking = failed = inputInvalid = saved = false;
        priorValue = "";
        showError("");
        update("can");

        if (opener?.isConnected && !opener.closest("[hidden]")) {
            opener.focus();
        } else {
            $("[data-kw-meter-open]")?.focus();
        }
    });

    /* =====================================================
         USE SAMPLE ACCOUNT
      ===================================================== */

    $("[data-kw-meter-sample]")?.addEventListener("click", () => {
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

    $("[data-kw-switch-existing]")?.addEventListener("click", () => {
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

        if (testMode && form.elements.sampleError?.checked) {
            failed = true;
            showError(
                "Simulated failure. No reference saved. Uncheck the test option and retry.",
            );
            update();
            return;
        }

        busy = checking = true;
        failed = false;
        showError("");
        update();

        checking = false;

        if (duplicate()) {
            busy = false;
            update();
            return;
        }

        update();

        try {
            const formData = new FormData(form);
            formData.set("can", digits);
            formData.set("label", label.value.trim());
            formData.set("accountName", name.value.trim());

            const token = form.querySelector(
                'input[name="__RequestVerificationToken"]',
            )?.value;
            const actionUrl =
                form.getAttribute("action") || "/MeralcoAccounts/CreateDemoAccount";

            const response = await fetch(actionUrl, {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    ...(token ? { RequestVerificationToken: token } : {}),
                },
                body: formData,
            });

            const result = await response.json().catch(() => null);

            if (!response.ok || !result?.id) {
                busy = false;
                failed = true;
                showError(result?.error || "Could not save account to the server.");
                update();
                return;
            }

            // Use the database id, so this account matches the server everywhere.
            const r = {
                id: String(result.id),
                dbId: result.id,
                demoCAN: digits,
                label: result.label || label.value.trim() || `Meter ${records.length + 1}`,
                members: [],
            };

            records.push(r);
            active = r.id;

            if (!preferred) {
                preferred = r.id;
            }

            save();
            render();

            busy = false;
            saved = true;

            update();

            announce(`${r.label} saved. Opening its readings…`);

            emit();

            // Open the new account so the dashboard shows its 60 days of simulated history.
            setTimeout(() => {
                if (dialog.open && saved) {
                    dialog.close();
                }
                openAccount(r.dbId);
            }, 350);
        } catch {
            busy = false;
            failed = true;
            showError("Connection unavailable. Reconnect and retry.");
            update();
        }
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
            $("[data-kw-meter-open]")?.focus();
        }
    });

    /* =====================================================
         RENAME ACCOUNT
      ===================================================== */

    renameForm.addEventListener("submit", async (e) => {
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

        const dbId = current.dbId ?? current.id;
        const token =
            form?.querySelector('input[name="__RequestVerificationToken"]')?.value ||
            document.querySelector('input[name="__RequestVerificationToken"]')?.value;

        try {
            const body = new URLSearchParams({
                id: String(dbId),
                nickname: value,
            });

            const res = await fetch("/MeralcoAccounts/RenameAccount", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                    ...(token ? { RequestVerificationToken: token } : {}),
                },
                body,
            });

            if (!res.ok) {
                announce("Could not update account name on the server.");
                return;
            }
        } catch {
            announce("Network error while updating account name.");
            return;
        }

        current.label = value;

        save();
        render();
        emit();

        manage.close();

        announce("Demo account renamed.");

        // Reload so the account dropdown and page headings show the new name.
        window.location.reload();
    });

    /* =====================================================
         UNLINK ACCOUNT
      ===================================================== */

    $("[data-kw-unlink-confirm]")?.addEventListener("click", async () => {
        if (!current) return;

        const dbId = current.dbId ?? current.id;
        const token =
            form?.querySelector('input[name="__RequestVerificationToken"]')?.value ||
            document.querySelector('input[name="__RequestVerificationToken"]')?.value;

        try {
            const body = new URLSearchParams({ id: String(dbId) });
            const res = await fetch("/MeralcoAccounts/DeleteAccount", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                    ...(token ? { RequestVerificationToken: token } : {}),
                },
                body,
            });

            if (!res.ok) {
                announce("Could not delete account from the server.");
                return;
            }
        } catch {
            announce("Network error while deleting account.");
            return;
        }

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
        emit();

        manage.close();

        announce(
            records.length
                ? "Demo account unlinked."
                : "Last demo account unlinked. Link a reference or view sample data.",
        );

        if (!records.length) {
            dashboardDisconnect();
        }

        // Reload the dashboard from the database. If the deleted account was the one
        // on screen, fall back to the next saved account.
        const shownId = new URLSearchParams(window.location.search).get("accountId");
        openAccount(shownId && shownId !== String(dbId) ? shownId : active ? records.find((r) => r.id === active)?.dbId : null);
    });
    /* =====================================================
         HOUSEHOLD SHARING — DEMO ONLY
      ===================================================== */

    function shareStatus(text) {
        if ($("[data-kw-share-status]")) {
            $("[data-kw-share-status]").textContent = text;
        }
    }

    function renderMembers() {
        const target = $("[data-kw-members]");
        if (!target) return;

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
    emit();

    if (legacy) {
        announce(
            "Older v1–v3 masked references are not imported because exact duplicate detection is impossible. Add fresh fictional references in v4.",
        );
    }
})();