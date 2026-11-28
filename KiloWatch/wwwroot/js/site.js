// Please see documentation at https://learn.microsoft.com/aspnet/core/client-side/bundling-and-minification
// for details on configuring this project to bundle and minify static web assets.

// Write your JavaScript code.
// =========================================================
// KILOWATCH THEME MANAGEMENT
// =========================================================

document.addEventListener("DOMContentLoaded", function () {
  const themeSelect = document.getElementById("themeSelect");

  const savedTheme = localStorage.getItem("kilowatch-theme") || "system";

  const validThemes = ["light", "dark", "system"];

  function applyTheme(theme) {
    if (!validThemes.includes(theme)) {
      theme = "system";
    }

    document.documentElement.setAttribute("data-theme", theme);

    localStorage.setItem("kilowatch-theme", theme);

    const systemDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;

    const isDark = theme === "dark" || (theme === "system" && systemDark);

    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  }

  // Apply saved theme
  applyTheme(savedTheme);

  // Display saved preference in selector
  if (themeSelect) {
    themeSelect.value = savedTheme;

    themeSelect.addEventListener("change", function () {
      applyTheme(this.value);
    });
  }

  // Update when system appearance changes
  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", function () {
      const currentTheme = localStorage.getItem("kilowatch-theme") || "system";

      if (currentTheme === "system") {
        applyTheme("system");
      }
    });
});
