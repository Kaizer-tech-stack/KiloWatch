(() => {
  "use strict";
  function init() {
    const root = document.querySelector("[data-kw-dynamic-usage]");
    if (!root) return;
    const $ = (s) => root.querySelector(s),
      store = window.KiloWatchApplianceStore;
    const list = $("[data-kw-du-list]"),
      empty = $("[data-kw-du-empty]"),
      period = $("[data-kw-du-period]"),
      sort = $("[data-kw-du-sort]"),
      group = $("[data-kw-du-group]");
    const num = (n) =>
      n.toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    const money = (n) => "₱" + num(n);
    const el = (tag, cls, txt) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (txt !== undefined) e.textContent = txt;
      return e;
    };
    const icons = {
      snow: {
        tone: "orange",
        path: "M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3",
        tip: "Review cooling schedules and temperature settings.",
      },
      fan: {
        tone: "cyan",
        path: "M12 12c-6-6 0-13 4-8s1 7-4 8c8-2 13 5 7 8s-8-2-7-8c-2 8-11 7-11 1s7-7 11-1",
        tip: "Switch off fans when the room is unoccupied.",
      },
      fridge: {
        tone: "blue",
        path: "M5 2h14v20H5zM5 10h14M9 5v2m0 6v4",
        tip: "Keep door seals in good condition and avoid blocking ventilation.",
      },
      screen: {
        tone: "purple",
        path: "M2 3h20v15H2zM7 22l5-4 5 4",
        tip: "Turn off screens when not in use.",
      },
      bulb: {
        tone: "green",
        path: "M9 18h6m-5 4h4M8 15a7 7 0 1 1 8 0c-1 1-1 1-1 3H9c0-2 0-2-1-3Z",
        tip: "Use natural daylight where practical.",
      },
      wash: {
        tone: "blue",
        path: "M4 2h16v20H4zM4 7h16M8 4h1M12 4h1M17 14a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",
        tip: "Use appropriate full loads and efficient cycles when practical.",
      },
      plug: {
        tone: "gray",
        path: "M12 22v-5M9 7V2m6 5V2M7 7h10v4a5 5 0 0 1-10 0zM5 7h14",
        tip: "Review usage hours and turn off unneeded devices.",
      },
    };
    function iconFor(r) {
      const c = r.category.toLowerCase(),
        n = r.name.toLowerCase();
      if (c === "cooling") return /fan/.test(n) ? "fan" : "snow";
      if (c === "kitchen") return "fridge";
      if (c === "entertainment") return "screen";
      if (c === "lighting") return "bulb";
      if (c === "laundry") return "wash";
      return "plug";
    }
    function symbol(key) {
      const info = icons[key],
        wrap = el("span", "kw-appliance-symbol");
      wrap.dataset.tone = info.tone;
      wrap.dataset.motion = key;
      const ns = "http://www.w3.org/2000/svg",
        svg = document.createElementNS(ns, "svg"),
        path = document.createElementNS(ns, "path");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      path.setAttribute("d", info.path);
      svg.append(path);
      wrap.append(svg);
      return wrap;
    }
    function render() {
      const ctx = store?.context(),
        result = store?.load(ctx);
      list.replaceChildren();
      $("[data-kw-du-composition]").replaceChildren();
      $("[data-kw-du-account]").textContent = ctx
        ? ctx.label + " · fictional workspace"
        : "Inventory script unavailable";
      if (!result?.ok || !result.records.length) {
        $("[data-kw-du-total]").textContent = result?.ok ? "0.00 kWh" : "—";
        $("[data-kw-du-count]").textContent = result?.ok
          ? "No registered appliances"
          : "Data unavailable";
        empty.hidden = false;
        empty.textContent = result?.ok
          ? "No appliances registered for this account. Add appliances or load fictional samples in Appliance Audit."
          : result?.message ||
            "Check appliance-store.js before usage-appliances.js.";
        root
          .querySelectorAll(
            "[data-kw-du-controls] select,[data-kw-du-controls] input",
          )
          .forEach((e) => (e.disabled = true));
        return;
      }
      empty.hidden = true;
      root
        .querySelectorAll(
          "[data-kw-du-controls] select,[data-kw-du-controls] input",
        )
        .forEach((e) => (e.disabled = false));
      const days = Number(period.value),
        rows = result.records.map((r) => ({
          ...r,
          kwh: store.daily(r) * days,
          icon: iconFor(r),
        }));
      const total = rows.reduce((s, r) => s + r.kwh, 0),
        top = rows.reduce((a, b) => (b.kwh > a.kwh ? b : a)),
        share = (r) => (total > 0 ? (r.kwh / total) * 100 : 0);
      $("[data-kw-du-total]").textContent = num(total) + " kWh";
      $("[data-kw-du-count]").textContent =
        `Across ${rows.length} inventory records`;
      for (const r of rows) {
        const seg = el("span", "kw-du-segment");
        seg.dataset.tone = icons[r.icon].tone;
        seg.style.flex = `0 0 ${share(r)}%`;
        $("[data-kw-du-composition]").append(seg);
      }
      let shown = rows.slice();
      const small =
        group.checked && total > 0 ? rows.filter((r) => share(r) < 5) : [];
      if (small.length >= 2) {
        const ids = new Set(small.map((r) => r.id));
        shown = shown.filter((r) => !ids.has(r.id));
        shown.push({
          id: "group",
          name: "Other Appliances",
          category: `${small.length} smaller inventory records`,
          icon: "plug",
          kwh: small.reduce((s, r) => s + r.kwh, 0),
          children: small,
        });
      }
      shown.sort((a, b) =>
        sort.value === "name"
          ? a.name.localeCompare(b.name)
          : sort.value === "lowest"
            ? a.kwh - b.kwh
            : b.kwh - a.kwh,
      );
      shown.forEach((r, i) => {
        const item = el("details", "kw-du-item");
        item.dataset.tone = icons[r.icon].tone;
        item.style.setProperty("--kw-du-delay", `${Math.min(i, 9) * 65}ms`);
        const summary = el("summary", "kw-appliance-item");
        const details = el("span", "kw-appliance-details"),
          copy = el("span", "kw-appliance-name");
        copy.append(el("strong", "", r.name), el("span", "", r.category));
        if (!r.children && r.id === top.id && r.kwh > 0)
          copy.append(el("span", "kw-du-top", "Highest estimated usage"));
        details.append(symbol(r.icon), copy);
        const val = el("span", "kw-appliance-value");
        val.append(
          el("strong", "", num(r.kwh) + " kWh"),
          el("span", "", num(share(r)) + "%"),
          el("span", "kw-du-chevron", "⌄"),
        );
        const track = el("span", "kw-appliance-progress"),
          bar = el("span", "kw-progress-fill");
        bar.style.width = share(r) + "%";
        track.append(bar);
        summary.append(details, val, track);
        item.append(summary);
        const panel = el("div", "kw-du-details");
        panel.append(
          el("strong", "", "Estimated cost: " + money(r.kwh * store.rate)),
        );
        if (r.children) {
          for (const child of r.children) {
            const line = el("div", "kw-du-child");
            line.append(
              el("span", "", child.name),
              el("strong", "", num(child.kwh) + " kWh"),
            );
            panel.append(line);
          }
        } else {
          panel.append(
            el(
              "p",
              "",
              `${num(r.watts)} W × ${r.quantity} × ${num(r.hours)} h/day × ${days} day(s).`,
            ),
            el("p", "", icons[r.icon].tip),
          );
        }
        item.append(panel);
        list.append(item);
      });
    }
    [period, sort, group].forEach((e) => e.addEventListener("change", render));
    document.addEventListener("kilowatch:demo-appliances-change", render);
    document.addEventListener("kilowatch:demo-meter-change", render);
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) render();
    });
    render();
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
