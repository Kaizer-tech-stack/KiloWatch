/* KiloWatch demo inventory. No credentials, CANs or real customer data. */
(() => {
  "use strict";
  const prefix = "kilowatch-demo-appliances-v1:";
  const accountKey = "kilowatch-demo-meter-references-v4";
  const demo = [
    {
      id: "sample-1",
      name: "Air Conditioner",
      category: "Cooling",
      watts: 1200,
      quantity: 1,
      hours: 8,
    },
    {
      id: "sample-2",
      name: "Refrigerator",
      category: "Kitchen",
      watts: 150,
      quantity: 1,
      hours: 24,
    },
    {
      id: "sample-3",
      name: "Television",
      category: "Entertainment",
      watts: 100,
      quantity: 1,
      hours: 5,
    },
    {
      id: "sample-4",
      name: "LED Lights",
      category: "Lighting",
      watts: 10,
      quantity: 8,
      hours: 6,
    },
    {
      id: "sample-5",
      name: "Electric Fan",
      category: "Cooling",
      watts: 60,
      quantity: 2,
      hours: 10,
    },
    {
      id: "sample-6",
      name: "Washing Machine",
      category: "Laundry",
      watts: 500,
      quantity: 1,
      hours: 1,
    },
  ];
  function context() {
    try {
      const snapshot = window.KiloWatchDemoAccounts?.getSnapshot?.();
      let record;
      if (snapshot)
        record = snapshot.accounts?.find((r) => r.id === snapshot.activeId);
      else {
        const data = JSON.parse(sessionStorage.getItem(accountKey) || "{}");
        record = Array.isArray(data.records)
          ? data.records.find((r) => r && r.id === data.active)
          : null;
      }
      if (
        record &&
        typeof record.id === "string" &&
        record.id.length &&
        typeof record.label === "string"
      ) {
        return {
          scope: "meter:" + record.id,
          label: record.label.slice(0, 40),
          linked: true,
        };
      }
      return {
        scope: "unlinked",
        label: "Unlinked demo workspace",
        linked: false,
      };
    } catch {
      return {
        scope: null,
        label: "Account context unavailable",
        linked: false,
      };
    }
  }
  function validate(r) {
    return (
      !!r &&
      ((typeof r.id === "string" && r.id.length > 0 && r.id.length <= 150) ||
        (typeof r.id === "number" && Number.isSafeInteger(r.id))) &&
      typeof r.name === "string" &&
      !!r.name.trim() &&
      r.name.length <= 50 &&
      typeof r.category === "string" &&
      !!r.category.trim() &&
      r.category.length <= 50 &&
      Number.isFinite(r.watts) &&
      r.watts > 0 &&
      r.watts <= 100000 &&
      Number.isInteger(r.quantity) &&
      r.quantity >= 1 &&
      r.quantity <= 100 &&
      Number.isFinite(r.hours) &&
      r.hours >= 0 &&
      r.hours <= 24
    );
  }
  function clean(r) {
    return {
      id: String(r.id),
      name: r.name.trim(),
      category: r.category.trim(),
      watts: r.watts,
      quantity: r.quantity,
      hours: r.hours,
    };
  }
  function load(ctx) {
    if (!ctx?.scope)
      return {
        ok: false,
        records: [],
        message: "Account context unavailable. Return to the Dashboard.",
      };
    try {
      const raw = sessionStorage.getItem(prefix + ctx.scope);
      const rows = raw === null ? [] : JSON.parse(raw);
      if (
        !Array.isArray(rows) ||
        rows.length > 200 ||
        !rows.every(validate) ||
        new Set(rows.map((r) => String(r.id))).size !== rows.length
      )
        throw Error("invalid inventory");
      return { ok: true, records: rows.map(clean) };
    } catch {
      return {
        ok: false,
        records: [],
        message:
          "Demo inventory could not be read. No records were overwritten.",
      };
    }
  }
  function save(ctx, rows) {
    if (!ctx?.scope || context().scope !== ctx.scope)
      return {
        ok: false,
        message: "Active account changed. Reload this page before editing.",
      };
    if (!load(ctx).ok)
      return {
        ok: false,
        message: "Inventory unavailable. No records were overwritten.",
      };
    if (
      !Array.isArray(rows) ||
      rows.length > 200 ||
      !rows.every(validate) ||
      new Set(rows.map((r) => String(r.id))).size !== rows.length
    )
      return {
        ok: false,
        message: "Invalid inventory or 200-appliance limit reached.",
      };
    try {
      sessionStorage.setItem(
        prefix + ctx.scope,
        JSON.stringify(rows.map(clean)),
      );
    } catch {
      return {
        ok: false,
        message: "Browser storage unavailable. Changes were not saved.",
      };
    }
    document.dispatchEvent(
      new CustomEvent("kilowatch:demo-appliances-change", {
        detail: { scope: ctx.scope },
      }),
    );
    return { ok: true };
  }
  const daily = (r) => (r.watts * r.quantity * r.hours) / 1000;
  window.KiloWatchApplianceStore = Object.freeze({
    context,
    load,
    save,
    daily,
    samples: () => demo.map((r) => ({ ...r })),
    rate: 12,
    newId: () =>
      globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
  });
})();
