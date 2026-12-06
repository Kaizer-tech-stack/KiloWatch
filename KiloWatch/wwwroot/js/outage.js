// @ts-nocheck
// KiloWatch – Outage Advisories page (search, filter, refresh and demo report modal)
document.addEventListener("DOMContentLoaded", function () {

    const historyBody = document.getElementById("outageHistoryBody");
    const searchInput = document.getElementById("outageSearch");
    const typeFilter = document.getElementById("outageTypeFilter");
    const emptyState = document.getElementById("outageEmptyState");
    const reportModal = document.getElementById("reportOutageModal");
    const reportForm = document.getElementById("reportOutageForm");

    // SEARCH AND FILTER (rows are rendered by the server)
    function applyFilters() {

        const term = searchInput.value.trim().toLowerCase();
        const type = typeFilter.value;
        const rows = Array.from(historyBody.querySelectorAll("tr"));
        let visible = 0;

        rows.forEach(function (row) {

            const matchesSearch = (row.dataset.search || "").includes(term);
            const matchesType = type === "All" || row.dataset.type === type;
            const show = matchesSearch && matchesType;

            row.hidden = !show;

            if (show) {
                visible++;
            }

        });

        emptyState.hidden = visible !== 0;

        document.getElementById("historyRecordCount").textContent =
            "Showing " + visible + " of " + rows.length + " records";

    }

    searchInput.addEventListener("input", applyFilters);
    typeFilter.addEventListener("change", applyFilters);

    // REFRESH: load the advisories from the server again
    document.getElementById("refreshAdvisories")
        .addEventListener("click", function () {

            this.disabled = true;
            this.innerHTML = "<span>↻</span> Refreshing...";
            window.location.reload();

        });

    // REPORT MODAL (demonstration only, nothing is saved)
    function formatDate(dateString) {

        const date = new Date(dateString + "T00:00:00");

        if (Number.isNaN(date.getTime())) {
            return dateString;
        }

        return date.toLocaleDateString("en-PH", {
            month: "short",
            day: "numeric",
            year: "numeric"
        });

    }

    function closeReportModal() {
        reportModal.hidden = true;
        reportForm.reset();
    }

    document.getElementById("openReportModal")
        .addEventListener("click", function () {
            reportModal.hidden = false;
            document.getElementById("reportArea").focus();
        });

    document.getElementById("closeReportModal").addEventListener("click", closeReportModal);
    document.getElementById("cancelReport").addEventListener("click", closeReportModal);

    reportModal.addEventListener("click", function (event) {
        if (event.target === reportModal) {
            closeReportModal();
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !reportModal.hidden) {
            closeReportModal();
        }
    });

    reportForm.addEventListener("submit", function (event) {

        event.preventDefault();

        const area = document.getElementById("reportArea").value.trim();
        const date = document.getElementById("reportDate").value;
        const time = document.getElementById("reportTime").value;
        const description = document.getElementById("reportDescription").value.trim();

        if (!area || !date || !time || !description) {
            alert("Please complete all required fields.");
            return;
        }

        const row = document.createElement("tr");
        row.dataset.type = "Reported";
        row.dataset.search = (area + " " + description + " reported").toLowerCase();

        const dateCell = document.createElement("td");
        dateCell.textContent = formatDate(date) + " · " + time;

        const durationCell = document.createElement("td");
        durationCell.textContent = "Pending";

        const typeCell = document.createElement("td");
        const typeBadge = document.createElement("span");
        typeBadge.className = "outage-type-badge outage-type-reported";
        typeBadge.textContent = "Reported";
        typeCell.appendChild(typeBadge);

        const areaCell = document.createElement("td");
        const areaName = document.createElement("strong");
        areaName.className = "outage-area-name";
        areaName.textContent = area;
        const note = document.createElement("small");
        note.className = "outage-area-note";
        note.textContent = description;
        areaCell.append(areaName, note);

        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");
        statusBadge.className = "outage-history-status";
        statusBadge.textContent = "Pending Review";
        statusCell.appendChild(statusBadge);

        row.append(dateCell, durationCell, typeCell, areaCell, statusCell);
        historyBody.prepend(row);

        closeReportModal();

        searchInput.value = "";
        typeFilter.value = "All";
        applyFilters();

        alert("Your sample report was added to this page. It is not saved and disappears when you refresh.");

    });

});