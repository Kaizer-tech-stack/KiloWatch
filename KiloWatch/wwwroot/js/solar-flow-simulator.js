/* Local, fictional single-interval model. No network, storage, or telemetry writes. */
(() => {
  "use strict";
  const presets = Object.freeze({
    sunny: [185, 142],
    cloudy: [50, 142],
    balanced: [120, 120],
    night: [0, 80],
  });
  const kwh = (tenths) => (tenths / 10).toFixed(1) + " kWh";

  function initialize(root) {
    const generationInput = root.querySelector(
      '[data-kw-solar-input="generation"]',
    );
    const demandInput = root.querySelector('[data-kw-solar-input="demand"]');
    const bar = root.querySelector("[data-kw-solar-coverage-bar]");
    const insight = root.querySelector("[data-kw-solar-insight]");
    const buttons = Array.from(root.querySelectorAll("[data-kw-solar-preset]"));
    const reset = root.querySelector("[data-kw-solar-reset]");
    if (!generationInput || !demandInput || !bar || !insight || !reset) return;
    // Native dialog is rendered in the top layer, without resizing the solar grid.
    const openers = Array.from(
      document.querySelectorAll("[data-kw-solar-open]"),
    ).filter((button) => button.getAttribute("aria-controls") === root.id);
    const closers = Array.from(root.querySelectorAll("[data-kw-solar-close]"));
    let opener = null;
    let backdropPointer = false;
    function setExpanded(expanded) {
      openers.forEach((button) =>
        button.setAttribute("aria-expanded", String(expanded)),
      );
    }
    if (typeof root.showModal === "function") {
      openers.forEach((button) =>
        button.addEventListener("click", () => {
          if (root.open) return;
          opener = button;
          root.showModal();
          document.addEventListener("wheel", preventBackgroundScroll, {
            passive: false,
            capture: true,
          });
          document.addEventListener("touchmove", preventBackgroundScroll, {
            passive: false,
            capture: true,
          });
          setExpanded(true);
        }),
      );
      closers.forEach((button) =>
        button.addEventListener("click", () => root.close()),
      );
      root.addEventListener("close", () => {
        document.removeEventListener("wheel", preventBackgroundScroll, true);
        document.removeEventListener(
          "touchmove",
          preventBackgroundScroll,
          true,
        );
        setExpanded(false);
        backdropPointer = false;
        if (opener && opener.isConnected) opener.focus({ preventScroll: true });
        opener = null;
      });
      function isBackdrop(event) {
        if (event.target !== root) return false;
        const bounds = root.getBoundingClientRect();
        return (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        );
      }
      // Prevent scrolling the page behind the dialog, without changing document
      // overflow or scrollbar width. The modal body remains independently scrollable.
      const scrollBody = root.querySelector(".kw-solar-sim-body");
      function preventBackgroundScroll(event) {
        if (!root.open) return;
        if (
          !scrollBody ||
          !scrollBody.contains(event.target) ||
          scrollBody.scrollHeight <= scrollBody.clientHeight
        ) {
          if (event.cancelable) event.preventDefault();
        }
      }
      root.addEventListener("keydown", (event) => {
        if (
          !scrollBody ||
          event.target instanceof HTMLInputElement ||
          event.ctrlKey ||
          event.altKey ||
          event.metaKey ||
          event.shiftKey
        )
          return;
        const directions = {
          PageDown: scrollBody.clientHeight * 0.8,
          PageUp: -scrollBody.clientHeight * 0.8,
          ArrowDown: 40,
          ArrowUp: -40,
          Home: -scrollBody.scrollHeight,
          End: scrollBody.scrollHeight,
        };
        if (Object.hasOwn(directions, event.key)) {
          event.preventDefault();
          scrollBody.scrollBy({
            top: directions[event.key],
            behavior: "instant",
          });
        }
      });
      root.addEventListener("pointerdown", (event) => {
        backdropPointer = isBackdrop(event);
      });
      root.addEventListener("click", (event) => {
        if (backdropPointer && isBackdrop(event)) root.close();
        backdropPointer = false;
      });
    } else {
      openers.forEach((button) => {
        button.disabled = true;
        button.title = "This browser does not support the simulator dialog.";
      });
    }
    // Use tenths of kWh (integers) to conserve energy without floating-point drift.
    const read = (input) =>
      Math.min(300, Math.max(0, Math.round(Number(input.value) * 10) || 0));
    function setText(key, value) {
      const el = root.querySelector('[data-kw-solar-value="' + key + '"]');
      if (el) el.textContent = value;
    }
    function render() {
      const g = read(generationInput);
      const d = read(demandInput);
      const direct = Math.min(g, d);
      const imported = d - direct;
      const exported = g - direct;
      const coverage = d > 0 ? (100 * direct) / d : 0;

      setText("generation", kwh(g));
      setText("demand", kwh(d));
      setText("direct", kwh(direct));
      setText("import", kwh(imported));
      setText("export", kwh(exported));
      setText(
        "coverage",
        d ? coverage.toFixed(1).replace(/\.0$/, "") + "%" : "N/A",
      );
      generationInput.setAttribute("aria-valuetext", kwh(g));
      demandInput.setAttribute("aria-valuetext", kwh(d));
      bar.style.width = coverage + "%";
      bar.parentElement.dataset.empty = String(d === 0);
      [
        ["direct", direct],
        ["import", imported],
        ["export", exported],
      ].forEach(([name, amount]) => {
        const route = root.querySelector(
          '[data-kw-solar-route="' + name + '"]',
        );
        if (route) route.dataset.active = String(amount > 0);
      });
      buttons.forEach((button) => {
        const preset = presets[button.dataset.kwSolarPreset];
        button.setAttribute(
          "aria-pressed",
          String(Boolean(preset && preset[0] === g && preset[1] === d)),
        );
      });
      let message;
      if (!d && !g)
        message = "No generation or consumption in this fictional interval.";
      else if (!d)
        message =
          "No household demand. All simulated generation is available for export.";
      else if (!g)
        message =
          "No solar generation. The grid supplies all fictional household demand.";
      else if (imported)
        message =
          "Solar covers part of the fictional demand; the grid supplies the rest.";
      else if (exported)
        message =
          "Solar fully covers the fictional demand. Excess generation can be exported.";
      else
        message =
          "Solar generation exactly matches fictional demand. No grid exchange is needed.";
      if (insight.textContent !== message) insight.textContent = message;
    }
    function apply(preset) {
      if (!preset) return;
      generationInput.value = String(preset[0] / 10);
      demandInput.value = String(preset[1] / 10);
      render();
    }
    [generationInput, demandInput].forEach((input) =>
      input.addEventListener("input", render),
    );
    buttons.forEach((button) =>
      button.addEventListener("click", () =>
        apply(presets[button.dataset.kwSolarPreset]),
      ),
    );
    reset.addEventListener("click", () => apply(presets.sunny));
    render();
  }
  function start() {
    document.querySelectorAll("[data-kw-solar-simulator]").forEach(initialize);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
