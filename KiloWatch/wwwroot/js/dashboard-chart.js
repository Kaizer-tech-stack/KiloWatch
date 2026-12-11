/* KiloWatch — consumption chart. Uses database readings when the page provides them, otherwise sample data (labelled as such). */
(() => {
  "use strict";
  const chart = document.querySelector("[data-consumption-chart]");
  if (!chart) return;
  const data = window.KiloWatchDashboardData?.consumption;
  if (!data) return;
  if (!data.monthly) chart.querySelector('[data-period="monthly"]')?.remove();
  let period = data.monthly ? "monthly" : "daily";
  const get = (name) => chart.querySelector(`[data-chart-${name}]`);
  const compare = get("compare");
  const plot = get("plot");
  const axis = get("axis");
  const detail = get("detail");
  const sum = (values) => values.reduce((a, b) => a + b, 0);
  // The simulator advances fractional usage every few seconds. Show enough
  // precision for those small live changes to be visible in chart values.
  const fmt = (value) => Number(value).toLocaleString(undefined, { maximumFractionDigits: 8 });
  function render() {
    const d = data[period];
    const showPrevious = compare.checked;
    const total = sum(d.current),
      previous = sum(d.previous);
    const delta = previous === 0 ? 0 : ((total - previous) / previous) * 100;
    get("total").textContent = fmt(total);
    get("period-label").textContent = d.isSample === false ? d.period : `${d.period} · Sample data`;
    get("average-label").textContent = d.average;
    get("average").textContent = `${fmt(total / d.current.length)} kWh`;
    const change = get("change");
    change.classList.remove("is-lower", "is-higher");
    if (showPrevious) {
      change.textContent = `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${fmt(Math.abs(delta))}% vs. previous period`;
      if (delta !== 0)
        change.classList.add(delta < 0 ? "is-lower" : "is-higher");
    } else change.textContent = "Current period only";
    chart.querySelector("[data-comparison-legend]").hidden = !showPrevious;
    chart
      .querySelectorAll("[data-period]")
      .forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.period === period),
        ),
      );
    const max = Math.max(...d.current, ...(showPrevious ? d.previous : []));
    const step = period === "weekly" ? 20 : 4;
    // At least one step, so an all-zero period doesn't divide by zero.
    const scale = Math.max(step, Math.ceil(max / step) * step);
    axis.replaceChildren();
    plot.replaceChildren();
    plot.style.setProperty("--kw-chart-count", d.labels.length);
    for (let i = 0; i <= 4; i++) {
      const tick = document.createElement("span");
      tick.style.top = `${i * 25}%`;
      tick.textContent = String((scale * (4 - i)) / 4);
      axis.append(tick);
    }
    d.labels.forEach((label, i) => {
      const group = document.createElement("div");
      group.className = "kw-chart-group";
      const bars = document.createElement("div");
      bars.className = "kw-chart-bars";
      function addBar(value, isPrevious) {
        const bar = document.createElement("button");
        bar.type = "button";
        bar.className = "kw-chart-bar" + (isPrevious ? " is-previous" : "");
        bar.style.setProperty("--kw-bar-height", `${(value / scale) * 100}%`);
        const description = `${label} · ${isPrevious ? "Previous" : "Current"}: ${fmt(value)} kWh`;
        bar.title = description;
        bar.setAttribute("aria-label", description);
        const show = () => {
          detail.textContent = description;
        };
        ["mouseenter", "focus", "click"].forEach((event) =>
          bar.addEventListener(event, show),
        );
        bars.append(bar);
      }
      if (showPrevious) addBar(d.previous[i], true);
      addBar(d.current[i], false);
      const caption = document.createElement("span");
      caption.className = "kw-chart-day";
      caption.textContent = label;
      group.append(bars, caption);
      plot.append(group);
    });
    // Offer an exact-value table as an alternative to small chart bars.
    const table = get("table");
    const dataView = get("data-view");
    if (table && dataView) {
      const previousHeading = get("previous-heading");
      if (previousHeading) previousHeading.hidden = !showPrevious;
      const rows = d.labels.map((label, i) => {
        const row = document.createElement("tr");
        const heading = document.createElement("th");
        heading.scope = "row";
        heading.textContent = label;
        const currentCell = document.createElement("td");
        currentCell.textContent = fmt(d.current[i]);
        const previousCell = document.createElement("td");
        previousCell.textContent = fmt(d.previous[i]);
        previousCell.hidden = !showPrevious;
        row.append(heading, currentCell, previousCell);
        return row;
      });
      table.replaceChildren(...rows);
      dataView.hidden = false;
    }
    const peak = Math.max(...d.current);
    detail.textContent = `Peak usage: ${d.labels[d.current.indexOf(peak)]} · ${fmt(peak)} kWh. Select a bar for details.`;
  }
  chart.querySelectorAll("[data-period]").forEach((button) =>
    button.addEventListener("click", () => {
      period = button.dataset.period;
      render();
    }),
  );
  compare.addEventListener("change", render);
  render();

  // Live updates from dashboard-live.js. name is "daily", "weekly" or "monthly".
  function updatePeriod(name, next) {
    if (!next || !next.labels?.length || !data[name]) return;
    data[name] = { ...data[name], ...next, isSample: false };
    if (period === name) render();
  }

  window.KiloWatchDashboardChart = {
    update: updatePeriod,
    updateMonthly(next) {
      updatePeriod("monthly", next);
    },
  };
})();
