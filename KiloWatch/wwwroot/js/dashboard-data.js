/* Shared demonstration data. Not live meter or billing data. */
(() => {
  "use strict";
  const consumption = {
    daily: {
      labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      current: [9.2, 11.5, 10.1, 13.8, 12.4, 11.0, 10.6],
      previous: [10.5, 12.1, 11.4, 14.2, 13.0, 12.0, 12.3],
      period: "Last 7 days",
      average: "Daily average",
    },
    weekly: {
      labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
      current: [82.4, 85.1, 96.4, 78.6],
      previous: [88.2, 89.4, 91.2, 85.5],
      period: "Last 4 weeks",
      average: "Weekly average",
    },
  };
  window.KiloWatchDashboardData = {
    consumption,
    billing: {
      monthlyConsumption: 342.5,
      averageRate: 12,
      monthlyBudget: 6000,
      projectedBill: 4520,
    },
  };
})();
