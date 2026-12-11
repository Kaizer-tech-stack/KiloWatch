/* KiloWatch — rule-based energy insights from the daily chart data (real readings when available). */
(() => {
  "use strict";
  const root = document.querySelector("[data-energy-insights]");
  const data = window.KiloWatchDashboardData;
  if (!root || !data) return;
  let daily = data.consumption.daily;
  let billingData = data.billing;
  const sum = (values) => values.reduce((a, b) => a + b, 0);
  const fmt = (value, digits = 3) =>
    value.toLocaleString("en-PH", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  const money = (value, digits = 0) => `₱${fmt(value, digits)}`;
  const set = (key, value) => {
    root.querySelector(`[data-insight="${key}"]`).textContent = value;
  };
  function render() {
  const { current, previous, labels } = daily;
  const { monthlyConsumption, averageRate, monthlyBudget, projectedBill } = billingData;
  const peak = current.length ? Math.max(...current) : 0;
  const day =
    {
      Mon: "Monday",
      Tue: "Tuesday",
      Wed: "Wednesday",
      Thu: "Thursday",
      Fri: "Friday",
      Sat: "Saturday",
      Sun: "Sunday",
    }[labels[current.indexOf(peak)]] || labels[current.indexOf(peak)];
  set("peak", `${fmt(peak)} kWh`);
  set("peak-day", day);
  set("peak-description", "Highest daily usage in the last 7 days.");
  set("peak-action", `Review which appliances you used on ${day}.`);
  const delta = sum(current) - sum(previous);
  const previousTotal = sum(previous);
  const trend = root.querySelector(".kw-insight-trend");
  const change = previousTotal > 0 ? (delta / previousTotal) * 100 : null;
  const sign = delta < 0 ? "−" : delta > 0 ? "+" : "";
  set("trend", change === null ? "—" : `${sign}${fmt(Math.abs(change))}%`);
  set(
    "trend-status",
    delta < 0
      ? "Lower consumption"
      : delta > 0
        ? "Higher consumption"
        : "Steady consumption",
  );
  set(
    "trend-description",
    `${fmt(Math.abs(delta))} kWh ${delta < 0 ? "less than" : delta > 0 ? "more than" : "difference from"} the previous 7 days.`,
  );
  set(
    "trend-action",
    delta < 0
      ? "Review and maintain your energy-saving habits."
      : delta > 0
        ? "Check for appliances with longer operating hours."
        : "Keep monitoring your daily consumption.",
  );
  trend.classList.toggle("is-higher", delta > 0);
  trend.classList.toggle("is-steady", delta === 0);
  const headroom = monthlyBudget - projectedBill;
  const budget = root.querySelector(".kw-insight-budget");
  const track = root.querySelector("[data-insight-track]");
  const percentage =
    monthlyBudget > 0 ? (projectedBill / monthlyBudget) * 100 : null;
  set("budget", monthlyBudget > 0 ? money(Math.abs(headroom)) : "—");
  set(
    "budget-status",
    monthlyBudget <= 0
      ? "No budget set"
      : headroom < 0
        ? "Projected budget overrun"
        : "Projected budget headroom",
  );
  set(
    "budget-percent",
    percentage === null
      ? "Set a positive budget to calculate utilization."
      : `${fmt(percentage)}% of budget projected`,
  );
  set(
    "budget-action",
    monthlyBudget <= 0
      ? "Review your budget in Billing."
      : headroom < 0
        ? "Review your usage and consider reducing unnecessary consumption."
        : headroom === 0
          ? "Your forecast matches your monthly budget."
          : `Your forecast is within your ${money(monthlyBudget)} budget.`,
  );
  budget.classList.toggle("is-over", monthlyBudget > 0 && headroom < 0);
  track.hidden = percentage === null;
  if (percentage !== null) {
    const clamped = Math.min(100, Math.max(0, percentage));
    track.firstElementChild.style.width = `${clamped}%`;
    track.setAttribute("aria-valuenow", String(clamped));
    track.setAttribute(
      "aria-valuetext",
      `${fmt(percentage)} percent of monthly budget projected`,
    );
  }
  const reduction = root.querySelector("[data-insight-reduction]");
  function updateSavings() {
    const savedKwh = (monthlyConsumption * Number(reduction.value)) / 100;
    set("savings", money(savedKwh * averageRate, 2));
    set(
      "savings-detail",
      `${fmt(savedKwh, 2)} kWh less at ${money(averageRate, 2)}/kWh.`,
    );
  }
  reduction.addEventListener("change", updateSavings);
  updateSavings();
  }
  render();
  window.addEventListener("kilowatch:dashboard-live-update", (event) => {
    const live = event.detail;
    if (live?.daily && live?.billing) {
      daily = live.daily;
      billingData = {
        monthlyConsumption: live.billing.totalKwh,
        averageRate: live.billing.ratePerKwh,
        monthlyBudget: live.billing.monthlyBudget,
        projectedBill: live.billing.projectedCost,
      };
      render();
    }
  });
})();
