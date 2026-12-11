/* Shared demonstration data. Not live meter or billing data. */
(() => {
  "use strict";
  const consumption = {
    daily: {
      labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      current: [0, 0, 0, 0, 0, 0, 0],
      previous: [0, 0, 0, 0, 0, 0, 0],
      period: "Last 7 days",
      average: "Daily average",
    },
    weekly: {
      labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
      current: [0, 0, 0, 0],
      previous: [0, 0, 0, 0],
      period: "Last 4 weeks",
      average: "Weekly average",
    },
  };
  window.KiloWatchDashboardData = {
    consumption,
    billing: {
      monthlyConsumption: 0,
      averageRate: 0,
      monthlyBudget: 0,
      projectedBill: 0,
    },
  };
})();
