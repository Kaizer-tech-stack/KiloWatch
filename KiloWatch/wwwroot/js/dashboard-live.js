(() => {
  "use strict";

  const root = document.querySelector("[data-dashboard-root][data-live-url]");
  if (!root) return;

  const intervalMs = Math.max(1000, Number(root.dataset.refreshSeconds || 60) * 1000);
  const money = new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const number = (value) => Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  function updateBill(billing) {
    const card = root.querySelector("[data-live-bill-card]");
    if (!card || !billing) return;

    card.querySelector(".kw-bill-value").textContent = money.format(billing.totalCost);
    card.querySelector(".kw-bill-formula").textContent =
      `${number(billing.totalKwh)} kWh × ${money.format(billing.ratePerKwh)}/kWh`;

    const budgetSection = card.querySelector(".kw-bill-budget");
    const budgetRow = budgetSection?.querySelector(".kw-bill-row strong");
    if (budgetRow) budgetRow.textContent = money.format(billing.monthlyBudget);

    const used = Number(billing.budgetUsedPercent || 0);
    const projected = Number(billing.projectedPercent || 0);
    const track = budgetSection?.querySelector(".kw-bill-track");
    if (track) {
      const usedWidth = Math.min(used, 100);
      const forecastWidth = Math.max(0, Math.min(projected, 100) - usedWidth);
      track.setAttribute("aria-valuenow", number(used, 1));
      track.setAttribute(
        "aria-valuetext",
        `${number(used, 1)} percent used; projected total ${number(projected, 1)} percent`,
      );
      track.querySelector(".kw-bill-track-current").style.width = `${usedWidth}%`;
      track.querySelector(".kw-bill-track-forecast").style.width = `${forecastWidth}%`;
    }

    const legend = budgetSection?.querySelectorAll(".kw-bill-legend > span");
    if (legend?.[0]?.lastChild) legend[0].lastChild.textContent = `${number(used, 1)}% used`;
    if (legend?.[1]?.lastChild) legend[1].lastChild.textContent = `${number(projected, 1)}% projected`;

    const headroom = card.querySelector(".kw-bill-headroom");
    if (headroom) headroom.textContent = `${money.format(billing.budgetRemaining)} remaining in budget`;

    const forecast = card.querySelector(".kw-bill-forecast");
    const forecastTotal = forecast?.querySelector(".kw-bill-row strong");
    if (forecastTotal) forecastTotal.textContent = money.format(billing.projectedCost);
    const forecastNote = forecast?.querySelector("p");
    if (forecastNote) {
      forecastNote.textContent = `${money.format(billing.monthlyBudget - billing.projectedCost)} below budget if the forecast holds.`;
    }

    const details = card.querySelectorAll(".kw-bill-details > div > dd");
    if (details[0]) details[0].textContent = billing.periodText;
    if (details[1]) details[1].textContent = `${number(billing.totalKwh)} kWh`;
    if (details[2]) details[2].textContent = `${money.format(billing.ratePerKwh)} / kWh`;
  }

  function updateLiveValues(data) {
    updateBill(data.billing);
    const chart = window.KiloWatchDashboardChart;
    chart?.update?.("daily", data.daily);
    chart?.update?.("weekly", data.weekly);
    chart?.updateMonthly({
      labels: data.comparison.labels,
      current: data.comparison.current,
      previous: data.comparison.previous,
      period: `${data.comparison.currentLabel} vs ${data.comparison.previousLabel}`,
      average: "Daily average",
    });
    window.dispatchEvent(new CustomEvent("kilowatch:dashboard-live-update", { detail: data }));
    if (data.latestReadingToken && data.latestReadingToken === root.dataset.lastReadingToken) {
      return;
    }

    root.dataset.lastReadingToken = data.latestReadingToken || "";

    const cumulative = root.querySelector("[data-live-cumulative]");
    if (cumulative) cumulative.textContent = `${number(data.latestCumulativeKwh)} kWh`;

    const readingTime = root.querySelector("[data-live-reading-time]");
    if (readingTime && data.latestReadingDate) {
      // Same format as the server-rendered value: Philippine time.
      readingTime.textContent = `${new Date(data.latestReadingDate).toLocaleString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        timeZone: "Asia/Manila",
      })} (PH time)`;
    }

    const alertList = root.querySelector("[data-live-alert-list]");
    if (alertList) {
      const alerts = data.alerts || [];
      const alertsKey = JSON.stringify(alerts);
      if (alertList.dataset.alertsKey !== alertsKey) {
        const items = alerts.map((alert) => {
          const item = document.createElement("div");
          item.className = `usage-alert ${alert.level}`;
          const title = document.createElement("strong");
          title.textContent = `${alert.level === "exceeded" ? "⛔" : "⚠"} ${alert.title}`;
          const message = document.createElement("p");
          message.textContent = alert.message;
          item.append(title, message);
          return item;
        });
        alertList.replaceChildren(...items);
        alertList.dataset.alertsKey = alertsKey;
      }
    }
  }

  async function poll() {
    if (!document.hidden) {
      try {
        const response = await fetch(root.dataset.liveUrl, {
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        if (response.ok && response.status !== 204) {
          updateLiveValues(await response.json());
        }
      } catch {
        // Keep the last rendered readings visible; retry on the next interval.
      }
    }

    window.setTimeout(poll, intervalMs);
  }

  poll();
})();
