/* Goal progress only: not a household efficiency benchmark. */
(() => {
  "use strict";
  const SAMPLE_GOAL = 10;
  function calculate(period, target) {
    const valid = (values) =>
      Array.isArray(values) &&
      values.length === 7 &&
      values.every(
        (v) => typeof v === "number" && Number.isFinite(v) && v >= 0,
      );
    if (
      !period ||
      !valid(period.current) ||
      !valid(period.previous) ||
      !Number.isFinite(target) ||
      target <= 0 ||
      target > 100
    )
      return null;
    const sum = (values) => values.reduce((a, b) => a + b, 0);
    const current = sum(period.current),
      previous = sum(period.previous);
    if (
      !Number.isFinite(current) ||
      !Number.isFinite(previous) ||
      previous <= 0
    )
      return null;
    const reduction = ((previous - current) / previous) * 100;
    const score = Math.round(
      Math.min(100, Math.max(0, (reduction / target) * 100)),
    );
    return { current, previous, reduction, target, score };
  }
  function init() {
    const summary = document.querySelector("[data-kw-goal-score]");
    const analysis = document.querySelector("[data-kw-goal-analysis]");
    if (!summary && !analysis) return;
    const result = calculate(
      window.KiloWatchDashboardData?.consumption?.daily,
      SAMPLE_GOAL,
    );
    const fmt = (v) =>
      v.toLocaleString("en-PH", {
        maximumFractionDigits: 1,
        minimumFractionDigits: 1,
      });
    const set = (root, attr, value) => {
      const el = root.querySelector(`[data-kw-goal-${attr}]`);
      if (el) el.textContent = value;
    };
    if (summary) {
      summary.dataset.level = "unavailable";
      if (result) {
        const { score, reduction, target } = result;
        summary.dataset.level =
          score >= 75 ? "good" : score > 0 ? "partial" : "low";
        set(
          summary,
          "status",
          reduction >= target
            ? "Goal achieved"
            : score >= 75
              ? "Good progress"
              : score > 0
                ? "Progress underway"
                : "No reduction progress recorded",
        );
        set(
          summary,
          "summary",
          `${fmt(Math.abs(reduction))}% ${reduction < 0 ? "increase" : "reduction"} compared with the previous 7 days · ${target}% sample goal.`,
        );
        set(summary, "accessible", `Energy goal score ${score} out of 100.`);
        const number = summary.querySelector("[data-kw-goal-number]");
        const ring = summary.querySelector(".kw-goal-ring");
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        let started = false;
        const draw = (v) => {
          number.textContent = String(Math.round(v));
          ring.style.strokeDasharray = `${v} 100`;
        };
        const play = () => {
          if (started) return;
          started = true;
          if (motion.matches || !window.requestAnimationFrame) {
            draw(score);
            return;
          }
          summary.classList.add("is-charging");
          const start = performance.now();
          const tick = (now) => {
            const t = motion.matches
              ? 1
              : Math.max(0, Math.min(1, (now - start) / 1250));
            draw(score * (1 - (1 - t) ** 3));
            if (t < 1) requestAnimationFrame(tick);
            else {
              draw(score);
              summary.classList.remove("is-charging");
            }
          };
          requestAnimationFrame(tick);
        };
        if (motion.matches || !("IntersectionObserver" in window)) play();
        else {
          const observer = new IntersectionObserver(
            (entries) => {
              if (entries.some((e) => e.isIntersecting)) {
                observer.disconnect();
                play();
              }
            },
            { threshold: 0.12 },
          );
          observer.observe(summary);
        }
      }
    }
    if (analysis && result) {
      set(analysis, "previous", `${fmt(result.previous)} kWh`);
      set(analysis, "current", `${fmt(result.current)} kWh`);
      set(analysis, "reduction", `${fmt(result.reduction)}%`);
      set(analysis, "target", `${result.target}%`);
      set(analysis, "result", `${result.score}/100`);
      set(
        analysis,
        "analysis-message",
        result.reduction >= result.target
          ? "The sample goal was reached. Review the habits that supported this change."
          : result.reduction > 0
            ? "Progress toward the sample goal is visible. Review usage patterns and avoid unnecessary consumption where practical."
            : "No reduction was recorded in this comparison. Review changes in household needs and usage patterns before adjusting goals.",
      );
    }
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
