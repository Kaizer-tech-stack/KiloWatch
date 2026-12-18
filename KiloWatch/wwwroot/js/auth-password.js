/* KiloWatch ā€” password visibility for authentication forms.
   Only changes the input's type; values are never read, logged or stored. */
(() => {
  "use strict";

  const svgNamespace = "http://www.w3.org/2000/svg";
  function makeIcon(visible) {
    const svg = document.createElementNS(svgNamespace, "svg");
    for (const [name, value] of Object.entries({
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    }))
      svg.setAttribute(name, value);

    const paths = visible
      ? [
          "M2 2l20 20",
          "M10.6 10.7a2 2 0 0 0 2.7 2.7",
          "M9.9 5.2C10.6 5 11.3 5 12 5c5 0 8.6 3.6 10 7a12 12 0 0 1-2.3 3.4",
          "M6.1 6.2A13 13 0 0 0 2 12c1.4 3.4 5 7 10 7 1.7 0 3.2-.4 4.5-1",
        ]
      : [
          "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7",
          "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
        ];
    for (const d of paths) {
      const path = document.createElementNS(svgNamespace, "path");
      path.setAttribute("d", d);
      svg.append(path);
    }
    return svg;
  }

  function init() {
    const inputs = document.querySelectorAll(
      ".auth-form input[type='password']",
    );
    if (!inputs.length) return;
    const controls = [];

    for (const input of inputs) {
      if (input.closest(".auth-password-wrapper")) continue;
      // Keep mobile keyboards from autocorrecting a revealed password.
      input.setAttribute("spellcheck", "false");
      input.setAttribute("autocapitalize", "off");
      input.setAttribute("autocorrect", "off");
      const wrapper = document.createElement("div");
      wrapper.className = "auth-password-wrapper";
      input.parentNode.insertBefore(wrapper, input);
      wrapper.append(input);

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "auth-password-toggle";
      if (input.id) toggle.setAttribute("aria-controls", input.id);
      const field = /confirm/i.test(input.name || input.id || "")
        ? "confirmation password"
        : "password";

      function setVisible(visible) {
        input.type = visible ? "text" : "password";
        const label = (visible ? "Hide " : "Show ") + field;
        toggle.setAttribute("aria-label", label);
        toggle.title = label;
        toggle.replaceChildren(makeIcon(visible));
      }

      setVisible(false);
      wrapper.append(toggle);
      toggle.addEventListener("click", () => {
        setVisible(input.type === "password");
      });
      controls.push({ input, hide: () => setVisible(false) });
    }

    function hideAll() {
      for (const control of controls) {
        if (control.input.type !== "password") control.hide();
      }
    }

    // Re-mask on submit or when leaving the page/tab, without changing values.
    const forms = new Set(
      controls.map((control) => control.input.form).filter(Boolean),
    );
    for (const form of forms) {
      form.addEventListener("submit", hideAll);
      form.addEventListener("reset", hideAll);
    }
    window.addEventListener("pagehide", hideAll);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) hideAll();
    });
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
