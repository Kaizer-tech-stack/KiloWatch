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
// =========================================================
// KILOWATCH SIDEBAR MANAGEMENT
// =========================================================

document.addEventListener("DOMContentLoaded", function () {
  const app = document.querySelector(".kt-app");
  const sidebar = document.getElementById("ktSidebar");
  const sidebarToggle = document.getElementById("sidebarToggle");
  const sidebarOverlay = document.getElementById("sidebarOverlay");

  if (!app || !sidebar || !sidebarToggle) {
    return;
  }

  const desktopQuery = window.matchMedia("(min-width: 769px)");

  // Restore desktop collapsed preference
  const savedSidebarState = localStorage.getItem("kilowatch-sidebar-collapsed");

  if (desktopQuery.matches && savedSidebarState === "true") {
    app.classList.add("sidebar-collapsed");
  }

  function updateToggleState() {
    const isMobile = !desktopQuery.matches;

    const isOpen = isMobile
      ? sidebar.classList.contains("is-open")
      : !app.classList.contains("sidebar-collapsed");

    sidebarToggle.setAttribute("aria-expanded", isOpen);
  }

  function openMobileSidebar() {
    sidebar.classList.add("is-open");

    if (sidebarOverlay) {
      sidebarOverlay.classList.add("is-visible");
    }

    document.body.style.overflow = "hidden";

    updateToggleState();
  }

  function closeMobileSidebar() {
    sidebar.classList.remove("is-open");

    if (sidebarOverlay) {
      sidebarOverlay.classList.remove("is-visible");
    }

    document.body.style.overflow = "";

    updateToggleState();
  }

  function toggleDesktopSidebar() {
    app.classList.toggle("sidebar-collapsed");

    const isCollapsed = app.classList.contains("sidebar-collapsed");

    localStorage.setItem("kilowatch-sidebar-collapsed", isCollapsed);

    updateToggleState();
  }

  sidebarToggle.addEventListener("click", function () {
    if (desktopQuery.matches) {
      toggleDesktopSidebar();
    } else {
      if (sidebar.classList.contains("is-open")) {
        closeMobileSidebar();
      } else {
        openMobileSidebar();
      }
    }
  });

  // Clicking the overlay closes mobile navigation
  if (sidebarOverlay) {
    sidebarOverlay.addEventListener("click", closeMobileSidebar);
  }

  // Escape key closes mobile sidebar
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
      closeMobileSidebar();
    }
  });

  // Handle resizing between desktop and mobile
  desktopQuery.addEventListener("change", function () {
    closeMobileSidebar();

    if (desktopQuery.matches) {
      const savedState = localStorage.getItem("kilowatch-sidebar-collapsed");

      app.classList.toggle("sidebar-collapsed", savedState === "true");
    } else {
      app.classList.remove("sidebar-collapsed");
    }

    updateToggleState();
  });

  updateToggleState();
});
/* =========================================================
   KILOWATCH — NOTIFICATION CENTER
========================================================= */

document.addEventListener("DOMContentLoaded", function () {
  const notificationWrapper = document.getElementById("notificationWrapper");
  const notificationToggle = document.getElementById("notificationToggle");
  const notificationPanel = document.getElementById("notificationPanel");
  const notificationBadge = document.getElementById("notificationBadge");
  const notificationCount = document.getElementById("notificationCount");
  const notificationList = document.getElementById("notificationList");
  const notificationEmpty = document.getElementById("notificationEmpty");
  const markAllReadButton = document.getElementById("markAllNotificationsRead");
  const filterButtons = document.querySelectorAll(".kt-notification-filter");

  // Stop if the notification center is not present
  if (!notificationWrapper || !notificationToggle || !notificationPanel) {
    return;
  }

  let currentFilter = "all";

  const notifications = notificationList.querySelectorAll(
    ".kt-notification-item",
  );

  /* =====================================================
       OPEN / CLOSE PANEL
    ===================================================== */

  function openNotifications() {
    notificationPanel.classList.add("is-open");

    notificationToggle.setAttribute("aria-expanded", "true");
    notificationPanel.setAttribute("aria-hidden", "false");
  }

  function closeNotifications() {
    notificationPanel.classList.remove("is-open");

    notificationToggle.setAttribute("aria-expanded", "false");
    notificationPanel.setAttribute("aria-hidden", "true");
  }

  notificationToggle.addEventListener("click", function (event) {
    event.stopPropagation();

    const isOpen = notificationPanel.classList.contains("is-open");

    if (isOpen) {
      closeNotifications();
    } else {
      openNotifications();
    }
  });

  /* =====================================================
       CLICK OUTSIDE TO CLOSE
    ===================================================== */

  document.addEventListener("click", function (event) {
    if (!notificationWrapper.contains(event.target)) {
      closeNotifications();
    }
  });

  /* =====================================================
       ESCAPE KEY TO CLOSE
    ===================================================== */

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeNotifications();
    }
  });

  /* =====================================================
       UPDATE UNREAD COUNT
    ===================================================== */

  function updateUnreadCount() {
    const unreadNotifications = notificationList.querySelectorAll(
      ".kt-notification-item.unread",
    );

    const unreadCount = unreadNotifications.length;

    // Update notification number
    notificationCount.textContent = unreadCount;

    // Update notification badge
    notificationBadge.textContent = unreadCount;

    // Hide badge if no unread notifications
    if (unreadCount === 0) {
      notificationBadge.style.display = "none";
    } else {
      notificationBadge.style.display = "";
    }

    // Update button accessibility label
    notificationToggle.setAttribute(
      "aria-label",
      unreadCount > 0
        ? `Open notifications. ${unreadCount} unread notifications`
        : "Open notifications",
    );

    updateNotificationDisplay();
  }

  /* =====================================================
       FILTER NOTIFICATIONS
    ===================================================== */

  function updateNotificationDisplay() {
    let visibleNotifications = 0;

    notifications.forEach(function (notification) {
      const isUnread = notification.classList.contains("unread");

      let shouldShow = true;

      if (currentFilter === "unread" && !isUnread) {
        shouldShow = false;
      }

      notification.style.display = shouldShow ? "" : "none";

      if (shouldShow) {
        visibleNotifications++;
      }
    });

    // Show empty state if no notifications match
    if (notificationEmpty) {
      if (visibleNotifications === 0) {
        notificationEmpty.style.display = "block";

        if (currentFilter === "unread") {
          notificationEmpty.textContent =
            "You're all caught up! No unread notifications.";
        } else {
          notificationEmpty.textContent = "No notifications available.";
        }
      } else {
        notificationEmpty.style.display = "none";
      }
    }
  }

  /* =====================================================
       FILTER BUTTONS
    ===================================================== */

  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      const selectedFilter = button.dataset.notificationFilter;

      if (!selectedFilter) {
        return;
      }

      currentFilter = selectedFilter;

      // Update active filter button
      filterButtons.forEach(function (filterButton) {
        filterButton.classList.remove("active");
      });

      button.classList.add("active");

      updateNotificationDisplay();
    });
  });

  /* =====================================================
       MARK INDIVIDUAL NOTIFICATION AS READ
    ===================================================== */

  notifications.forEach(function (notification) {
    notification.addEventListener("click", function () {
      if (notification.classList.contains("unread")) {
        notification.classList.remove("unread");

        updateUnreadCount();
      }
    });
  });

  /* =====================================================
       MARK ALL NOTIFICATIONS AS READ
    ===================================================== */

  if (markAllReadButton) {
    markAllReadButton.addEventListener("click", function () {
      notifications.forEach(function (notification) {
        notification.classList.remove("unread");
      });

      updateUnreadCount();
    });
  }

  /* =====================================================
       INITIALIZE NOTIFICATION CENTER
    ===================================================== */

  updateUnreadCount();
});
/* =========================================================
   KILOWATCH — USER PROFILE DROPDOWN
========================================================= */

document.addEventListener("DOMContentLoaded", function () {
  const profileWrapper = document.getElementById("profileWrapper");
  const profileToggle = document.getElementById("profileToggle");
  const profileDropdown = document.getElementById("profileDropdown");

  // Stop if profile elements do not exist
  if (!profileWrapper || !profileToggle || !profileDropdown) {
    return;
  }

  /* =====================================================
       OPEN DROPDOWN
    ===================================================== */

  function openProfile() {
    profileDropdown.classList.add("is-open");

    profileToggle.setAttribute("aria-expanded", "true");
  }

  /* =====================================================
       CLOSE DROPDOWN
    ===================================================== */

  function closeProfile() {
    profileDropdown.classList.remove("is-open");

    profileToggle.setAttribute("aria-expanded", "false");
  }

  /* =====================================================
       TOGGLE DROPDOWN
    ===================================================== */

  profileToggle.addEventListener("click", function (event) {
    event.stopPropagation();

    const isOpen = profileDropdown.classList.contains("is-open");

    if (isOpen) {
      closeProfile();
    } else {
      openProfile();
    }
  });

  /* =====================================================
       CLICK OUTSIDE
    ===================================================== */

  document.addEventListener("click", function (event) {
    if (!profileWrapper.contains(event.target)) {
      closeProfile();
    }
  });

  /* =====================================================
       ESCAPE KEY
    ===================================================== */

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeProfile();
    }
  });

  /* =====================================================
       MENU ITEM CLICK
    ===================================================== */

  const profileMenuItems = profileDropdown.querySelectorAll(
    ".kt-profile-menu-item",
  );

  profileMenuItems.forEach(function (item) {
    item.addEventListener("click", function (event) {
      // Close menu after clicking
      closeProfile();

      // Prevent placeholder links from jumping to the top
      if (item.getAttribute("href") === "#") {
        event.preventDefault();
      }
    });
  });
});
/* =========================================================
   KILOWATCH — LUCIDE ICON INITIALIZATION
========================================================= */

document.addEventListener("DOMContentLoaded", function () {
  if (typeof lucide !== "undefined") {
    lucide.createIcons();

    console.log("KiloWatch: Lucide icons initialized successfully.");
  } else {
    console.error("KiloWatch: Lucide library failed to load.");
  }
});
