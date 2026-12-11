/* KiloWatch — budget planner. Uses the account's readings and saved budget when the
   Billing page provides them (billing.isSample === false), otherwise sample values.
   Changing the scenario budget here never saves anything. */
(() => {
  "use strict";
  const min = 500,
    max = 20000;
  const money = (n) =>
    new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
    }).format(n);
  const validBudget = (n) => Number.isInteger(n) && n >= min && n <= max;
  function calculate(current, projected, budget, remainingDays) {
    const headroom = budget - projected;
    return {
      headroom,
      remaining: budget - current,
      utilization: (projected / budget) * 100,
      allowance:
        remainingDays > 0
          ? Math.max(0, budget - current) / remainingDays
          : null,
      tone: headroom < 0 ? "over" : projected / budget >= 0.9 ? "near" : "safe",
    };
  }
  function init() {
    const root = document.querySelector("[data-kw-budget-forecast]");
    if (!root || root.dataset.bfInitialized) return;
    root.dataset.bfInitialized = "true";
    const el = (key) => root.querySelector(`[data-bf-${key}]`);
    const write = (key, value) => {
      el(key).textContent = value;
    };
    const bill = window.KiloWatchDashboardData?.billing;
    const isLive = bill?.isSample === false;
    const current = bill?.monthlyConsumption * bill?.averageRate;
    const projected = bill?.projectedBill;
    // Real data: the actual length of the month and how far into it the readings go.
    // Sample data: an illustrative day 27 of a 30-day period.
    const periodDays = isLive ? Number(bill.periodDays) : 30;
    const elapsedDays = isLive
      ? Math.min(periodDays, Math.max(0, Number(bill.elapsedDays)))
      : 27;
    const remainingDays = Math.max(0, periodDays - elapsedDays);
    const dayText = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
    // The planner accepts whole pesos from ₱500 to ₱20,000; a saved budget outside that is clamped.
    const baseline = Number.isFinite(bill?.monthlyBudget)
      ? Math.min(max, Math.max(min, Math.round(bill.monthlyBudget)))
      : NaN;
    if (
      !Number.isFinite(current) ||
      current < 0 ||
      !Number.isFinite(projected) ||
      projected < current ||
      !validBudget(baseline)
    ) {
      write(
        "unavailable",
        "Sample forecast unavailable. Check that dashboard-data.js loads first.",
      );
      return;
    }
    let budget = baseline,
      lastTone = null;
    const amount = el("amount"),
      slider = el("slider"),
      result = el("result");
    const plot = el("plot");
    const NS = "http://www.w3.org/2000/svg";
    const draw = (tag, attrs, text) => {
      const node = document.createElementNS(NS, tag);
      for (const [key, value] of Object.entries(attrs))
        node.setAttribute(key, String(value));
      if (text != null) node.textContent = text;
      plot.append(node);
      return node;
    };
    function chart() {
      // A schematic straight line, not fabricated observed daily data.
      const ceiling = Math.max(
        1000,
        Math.ceil(Math.max(projected, budget) / 1000) * 1000,
      );
      const x = (day) => 62 + (day / periodDays) * 450;
      const y = (cost) => 184 - (cost / ceiling) * 162;
      plot.replaceChildren();
      for (let i = 0; i <= 4; i++) {
        const cost = (ceiling * i) / 4,
          yy = y(cost);
        draw("line", {
          x1: 62,
          x2: 512,
          y1: yy,
          y2: yy,
          class: "kw-bf-gridline",
        });
        draw(
          "text",
          { x: 55, y: yy + 4, "text-anchor": "end", class: "kw-bf-axis" },
          "₱" +
            (cost / 1000).toLocaleString("en-PH", {
              maximumFractionDigits: 2,
            }) +
            "k",
        );
      }
      for (const [day, label] of [
        [0, "Start"],
        [10, "Day 10"],
        [20, "Day 20"],
        [periodDays, `Day ${periodDays}`],
      ]) {
        draw(
          "text",
          {
            x: x(day),
            y: 207,
            "text-anchor": day === 0 ? "start" : day === periodDays ? "end" : "middle",
            class: "kw-bf-axis",
          },
          label,
        );
      }
      draw("line", {
        x1: 62,
        x2: 512,
        y1: y(budget),
        y2: y(budget),
        class: "kw-bf-budget-line",
      });
      draw("path", {
        d: `M${x(0)} ${y(0)} L${x(elapsedDays)} ${y(current)}`,
        pathLength: 1,
        class: "kw-bf-cost",
      });
      draw("path", {
        d: `M${x(elapsedDays)} ${y(current)} L${x(periodDays)} ${y(projected)}`,
        class: "kw-bf-projection",
      });
      draw("circle", {
        cx: x(elapsedDays),
        cy: y(current),
        r: 4,
        class: "kw-bf-marker",
      });
      draw("circle", {
        cx: x(periodDays),
        cy: y(projected),
        r: 4,
        class: "kw-bf-marker",
      });
      write(
        "description",
        isLive
          ? `Cost path from zero to ${money(current)} on day ${dayText(elapsedDays)} of ${bill.monthLabel || "this month"}, with projected ${money(projected)} on day ${periodDays}. Scenario budget ${money(budget)}.`
          : `Illustrative cost path from zero to ${money(current)} on assumed day ${elapsedDays}, with projected ${money(projected)} on day ${periodDays}. Scenario budget ${money(budget)}. No observed daily readings.`,
      );
    }
    function render() {
      const calc = calculate(
        current,
        projected,
        budget,
        remainingDays,
      );
      write("current", money(current));
      write("projected", money(projected));
      write("budget", money(budget));
      write("utilization", calc.utilization.toFixed(1) + "%");
      write("remaining", money(calc.remaining));
      write(
        "allowance",
        calc.allowance === null
          ? "Not available"
          : money(calc.allowance) + "/day",
      );
      write(
        "status",
        calc.tone === "over"
          ? "Projected over budget"
          : calc.tone === "near"
            ? "Close to budget limit"
            : "Projected within budget",
      );
      write(
        "headroom",
        money(Math.abs(calc.headroom)) +
          (calc.headroom < 0 ? " over budget" : " projected headroom"),
      );
      write(
        "message",
        calc.headroom < 0
          ? "If the forecast holds, your estimated bill would exceed this scenario budget."
          : calc.headroom === 0
            ? "The forecast exactly matches your scenario budget."
            : "If the forecast holds, your estimated bill stays within this scenario budget.",
      );
      result.dataset.tone = calc.tone;
      if (lastTone !== null && lastTone !== calc.tone) {
        result.classList.remove("kw-bf-pulse");
        void result.offsetWidth;
        result.classList.add("kw-bf-pulse");
      }
      lastTone = calc.tone;
      plot.classList.remove("kw-bf-draw");
      chart();
    }
    function setBudget(n) {
      budget = n;
      amount.value = String(n);
      slider.value = String(n);
      amount.removeAttribute("aria-invalid");
      el("error").hidden = true;
      render();
    }
    amount.addEventListener("input", () => {
      if (!validBudget(amount.valueAsNumber) || !amount.validity.valid) {
        amount.setAttribute("aria-invalid", "true");
        el("error").hidden = false;
        return;
      }
      budget = amount.valueAsNumber;
      slider.value = String(budget);
      amount.removeAttribute("aria-invalid");
      el("error").hidden = true;
      render();
    });
    slider.addEventListener("input", () => setBudget(slider.valueAsNumber));
    el("reset").addEventListener("click", () => setBudget(baseline));
    write(
      "period",
      isLive
        ? `Day ${dayText(elapsedDays)} of ${periodDays} · ${dayText(remainingDays)} days remaining in ${bill.monthLabel || "this month"}.`
        : `Assumed day ${elapsedDays} of ${periodDays} · ${periodDays - elapsedDays} days remaining.`,
    );
    root.dataset.bfSource = isLive ? "live" : "sample";
    setBudget(baseline);
    el("unavailable").hidden = true;
    el("content").hidden = false;
    const enter = () => {
      root.classList.add("kw-bf-enter");
      plot.classList.add("kw-bf-draw");
    };
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            enter();
            observer.disconnect();
          }
        },
        { threshold: 0.08 },
      );
      observer.observe(root);
    } else {
      enter();
    }
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
