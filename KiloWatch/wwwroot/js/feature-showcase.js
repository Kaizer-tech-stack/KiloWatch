(function () {
  function initializeFeatureShowcase() {
    const showcase = document.querySelector("#features");

    if (!showcase) {
      console.error("KiloWatch: #features section not found.");
      return;
    }

    const buttons = showcase.querySelectorAll("[data-feature]");
    const panels = showcase.querySelectorAll("[data-preview]");
    const counter = showcase.querySelector(
      ".kw-showcase-preview-caption span:last-child",
    );

    if (buttons.length === 0 || panels.length === 0) {
      console.error(
        "KiloWatch: Feature buttons or preview panels are missing.",
      );
      return;
    }

    console.log("KiloWatch: Showcase initialized.", {
      buttons: buttons.length,
      panels: panels.length,
    });

    function switchFeature(featureName) {
      const targetPanel = showcase.querySelector(
        `[data-preview="${featureName}"]`,
      );

      const targetButton = showcase.querySelector(
        `[data-feature="${featureName}"]`,
      );

      if (!targetPanel || !targetButton) {
        console.error("KiloWatch: Feature not found:", featureName);
        return;
      }

      // Update selected buttons
      buttons.forEach(function (button) {
        button.classList.remove("active");
        button.setAttribute("aria-pressed", "false");
      });

      targetButton.classList.add("active");
      targetButton.setAttribute("aria-pressed", "true");

      // Switch preview panels
      panels.forEach(function (panel) {
        panel.classList.remove("active");
        panel.classList.remove("is-entering");
        panel.classList.remove("is-leaving");
      });

      targetPanel.classList.add("active");

      // Update counter
      if (counter) {
        const number = targetButton.querySelector(".kw-showcase-number");

        if (number) {
          counter.textContent = number.textContent.trim() + " — 05";
        }
      }

      console.log("KiloWatch: Switched to", featureName);
    }

    // Use event delegation
    showcase.addEventListener("click", function (event) {
      const button = event.target.closest("[data-feature]");

      if (!button || !showcase.contains(button)) {
        return;
      }

      switchFeature(button.dataset.feature);
    });

    // Keyboard support
    showcase.addEventListener("keydown", function (event) {
      const button = event.target.closest("[data-feature]");

      if (!button) {
        return;
      }

      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        switchFeature(button.dataset.feature);
      }
    });

    // Initialize first feature
    switchFeature("usage");
  }

  // Handles scripts loaded before OR after the DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeFeatureShowcase);
  } else {
    initializeFeatureShowcase();
  }
})();
