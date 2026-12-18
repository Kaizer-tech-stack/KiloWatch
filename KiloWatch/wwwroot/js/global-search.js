/* KiloWatch feature search. No backend calls, analytics or search-history storage. */
(() => {
  "use strict";

  function init() {
    const dialog = document.getElementById("kwgs-dialog");
    const triggers = [...document.querySelectorAll("[data-kwgs-open]")];
    if (!dialog || !triggers.length || typeof dialog.showModal !== "function")
      return;

    const input = dialog.querySelector("[data-kwgs-query]");
    const results = dialog.querySelector("#kwgs-results");
    const scroll = dialog.querySelector("[data-kwgs-scroll]");
    const heading = dialog.querySelector("[data-kwgs-heading]");
    const count = dialog.querySelector("[data-kwgs-count]");
    const clear = dialog.querySelector("[data-kwgs-clear]");
    const empty = dialog.querySelector("[data-kwgs-empty]");
    if (![input, results, scroll, heading, count, clear, empty].every(Boolean))
      return;

    const normalize = (text) =>
      String(text ?? "")
        .normalize("NFKD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
        .replace(/\s+/g, " ");
    const ignored = new Set([
      "the",
      "a",
      "an",
      "to",
      "how",
      "can",
      "i",
      "my",
      "is",
      "in",
      "of",
      "ang",
      "ng",
      "sa",
      "paano",
      "ko",
      "ba",
      "mga",
    ]);
    const words = (str) => str.split(" ").filter(Boolean);
    const index = [...results.querySelectorAll(".kwgs-result")]
      .map((link, order) => {
        const title = normalize(
          link.querySelector("[data-kwgs-title]")?.textContent,
        );
        const description = normalize(
          link.querySelector("[data-kwgs-description]")?.textContent,
        );
        const keywords = normalize(link.dataset.kwgsKeywords);
        const category = normalize(
          link.querySelector(".kwgs-category")?.textContent,
        );
        const primary = String(link.dataset.kwgsPrimary || "")
          .split("|")
          .map(normalize)
          .filter(Boolean);
        return {
          link,
          row: link.closest("li"),
          order,
          title,
          description,
          keywords,
          category,
          primary,
          titleWords: words(title),
          allWords: [
            ...new Set(
              words([title, description, keywords, category].join(" ")),
            ),
          ],
        };
      })
      .filter(
        (entry) =>
          entry.row && entry.link.id && entry.link.hasAttribute("href"),
      );

    // On longer words, tolerate a single insertion, deletion, substitution or adjacent transposition.
    function near(a, b) {
      if (a.length < 5 || b.length < 4 || Math.abs(a.length - b.length) > 1)
        return false;
      if (a === b) return true;
      if (a.length === b.length) {
        const differing = [];
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) differing.push(i);
        if (differing.length === 1) return true;
        if (differing.length === 2) {
          const [x, y] = differing;
          return y === x + 1 && a[x] === b[y] && a[y] === b[x];
        }
        return false;
      }
      const short = a.length < b.length ? a : b;
      const long = a.length < b.length ? b : a;
      let i = 0,
        j = 0,
        changed = false;
      while (i < short.length && j < long.length) {
        if (short[i] === long[j]) {
          i++;
          j++;
        } else {
          if (changed) return false;
          changed = true;
          j++;
        }
      }
      return true;
    }
    function rank(entry, query, tokens) {
      if (!query || !tokens.length) return 1;
      let score = 0;
      for (const token of tokens) {
        if (entry.titleWords.includes(token)) score += 72;
        else if (entry.titleWords.some((w) => w.startsWith(token))) score += 52;
        else if (entry.title.includes(token)) score += 36;
        else if (entry.allWords.includes(token)) score += 27;
        else if (entry.allWords.some((w) => w.startsWith(token))) score += 18;
        else if (
          token.length >= 3 &&
          entry.allWords.some((w) => w.includes(token))
        )
          score += 8;
        else if (entry.allWords.some((w) => near(token, w))) score += 4;
        else return 0;
      }
      if (entry.primary.includes(query)) score += 180;
      if (entry.title === query) score += 220;
      else if (entry.title.startsWith(query)) score += 105;
      else if (entry.title.includes(query)) score += 70;
      else if (entry.keywords.includes(query)) score += 25;
      return score;
    }

    let matches = [];
    let selected = -1;
    let restoreFocus = null;
    function setActive(position, reveal = false) {
      selected = matches.length
        ? Math.max(0, Math.min(position, matches.length - 1))
        : -1;
      for (const entry of index)
        entry.link.setAttribute("aria-selected", "false");
      if (selected < 0) {
        input.removeAttribute("aria-activedescendant");
        return;
      }
      const current = matches[selected];
      current.link.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", current.link.id);
      if (reveal)
        current.row.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    function render() {
      const query = normalize(input.value);
      const useful = words(query).filter((word) => !ignored.has(word));
      const tokens = useful.length ? useful : words(query);
      matches = index
        .map((entry) => ({ entry, score: rank(entry, query, tokens) }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score || a.entry.order - b.entry.order)
        .map((item) => item.entry);
      const visible = new Set(matches);
      for (const entry of index) entry.row.hidden = !visible.has(entry);
      // Move matching nodes into rank order without recreating or injecting HTML.
      for (const entry of matches) results.append(entry.row);
      heading.textContent = query ? "Search results" : "Quick access";
      count.textContent =
        matches.length === 1 ? "1 feature" : matches.length + " features";
      results.hidden = !matches.length;
      empty.hidden = !!matches.length;
      input.setAttribute("aria-expanded", String(!!matches.length));
      clear.hidden = input.value.length === 0;
      scroll.scrollTop = 0;
      setActive(0);
    }

    function syncViewport() {
      if (window.visualViewport && window.visualViewport.height > 100) {
        dialog.style.setProperty(
          "--kwgs-viewport-height",
          Math.floor(window.visualViewport.height) + "px",
        );
      }
    }
    window.visualViewport?.addEventListener("resize", syncViewport);
    window.addEventListener("resize", syncViewport);

    function openSearch(opener) {
      // Do not stack search above another active native dialog.
      if (!dialog.open && document.querySelector("dialog[open]")) return;
      if (dialog.open) {
        input.focus();
        return;
      }
      restoreFocus =
        opener instanceof HTMLElement && opener !== document.body
          ? opener
          : triggers[0];
      input.value = "";
      render();
      syncViewport();
      dialog.showModal();
      triggers.forEach((trigger) =>
        trigger.setAttribute("aria-expanded", "true"),
      );
      input.focus({ preventScroll: true });
    }
    function closeSearch() {
      if (dialog.open) dialog.close();
    }
    function resetSearch() {
      input.value = "";
      render();
      input.focus({ preventScroll: true });
    }

    const isApple = /Mac|iPhone|iPad|iPod/i.test(
      navigator.userAgentData?.platform || navigator.platform || "",
    );
    for (const trigger of triggers) {
      const badge = trigger.querySelector("kbd");
      if (badge) badge.textContent = isApple ? "⌘ K" : "Ctrl K";
      trigger.setAttribute(
        "aria-keyshortcuts",
        isApple ? "Meta+K" : "Control+K",
      );
      trigger.addEventListener("click", () => openSearch(trigger));
    }
    dialog
      .querySelector("[data-kwgs-close]")
      ?.addEventListener("click", closeSearch);
    clear.addEventListener("click", resetSearch);
    dialog
      .querySelector("[data-kwgs-reset]")
      ?.addEventListener("click", resetSearch);

    let backdropPressed = false;
    dialog.addEventListener("pointerdown", (event) => {
      backdropPressed = event.target === dialog;
    });
    dialog.addEventListener("click", (event) => {
      if (backdropPressed && event.target === dialog) closeSearch();
      backdropPressed = false;
    });
    dialog.addEventListener("close", () => {
      if (dialog.open) return;
      triggers.forEach((trigger) =>
        trigger.setAttribute("aria-expanded", "false"),
      );
      // Do not move focus away from a newly opened dialog.
      const target = restoreFocus;
      restoreFocus = null;
      if (target?.isConnected && !document.querySelector("dialog[open]")) {
        target.focus({ preventScroll: true });
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.isComposing || event.repeat || event.altKey || event.shiftKey)
        return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        if (!dialog.open && document.querySelector("dialog[open]")) return;
        event.preventDefault();
        openSearch(document.activeElement);
      }
    });

    input.addEventListener("input", render);
    input.addEventListener("keydown", (event) => {
      if (event.isComposing || !matches.length) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive(selected + 1 >= matches.length ? 0 : selected + 1, true);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive(selected <= 0 ? matches.length - 1 : selected - 1, true);
      } else if (event.key === "Enter" && selected !== -1) {
        event.preventDefault();
        matches[selected].link.click();
      }
    });
    results.addEventListener("pointermove", (event) => {
      // Hover selects a result, but touch does not accidentally change keyboard focus.
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      const hit = event.target.closest(".kwgs-result");
      const pos = matches.findIndex((entry) => entry.link === hit);
      if (pos >= 0 && pos !== selected) setActive(pos);
    });
    for (const entry of index) {
      entry.link.addEventListener("click", (event) => {
        if (
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        )
          return;
        closeSearch();
        // The anchor itself performs navigation, including verified same-page fragments.
      });
    }
    render();
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
