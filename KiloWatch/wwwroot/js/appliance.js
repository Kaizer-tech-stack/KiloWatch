// KiloWatch – Appliance Audit page
// Appliances are stored in SQL Server through ApplianceController (Create / Edit / Delete).
document.addEventListener("DOMContentLoaded", function () {

    const page = document.getElementById("appliancePage");
    if (!page) return;

    const RATE = Number(page.dataset.rate);
    const accountId = page.dataset.accountId;
    const DAYS_PER_MONTH = 30;
    const urls = {
        create: page.dataset.createUrl,
        update: page.dataset.updateUrl,
        remove: page.dataset.deleteUrl
    };
    const antiForgeryToken =
        page.querySelector('input[name="__RequestVerificationToken"]').value;

    let appliances = JSON.parse(document.getElementById("applianceData").textContent);

    // Typical wattages (approximate – check the label on your own appliance)
    const PRESETS = [
        { label: "Air conditioner, 1.0 HP window type", name: "Air Conditioner", category: "Cooling", watts: 900, hours: 8 },
        { label: "Air conditioner, 1.5 HP inverter", name: "Air Conditioner (Inverter)", category: "Cooling", watts: 1100, hours: 8 },
        { label: "Refrigerator", name: "Refrigerator", category: "Kitchen", watts: 150, hours: 24 },
        { label: "Electric fan", name: "Electric Fan", category: "Cooling", watts: 60, hours: 10 },
        { label: "LED television (43\")", name: "Television", category: "Entertainment", watts: 100, hours: 5 },
        { label: "LED bulb", name: "LED Light", category: "Lighting", watts: 10, hours: 6 },
        { label: "Washing machine", name: "Washing Machine", category: "Laundry", watts: 500, hours: 1 },
        { label: "Rice cooker", name: "Rice Cooker", category: "Kitchen", watts: 700, hours: 1 },
        { label: "Microwave oven", name: "Microwave Oven", category: "Kitchen", watts: 1000, hours: 0.5 },
        { label: "Electric iron", name: "Electric Iron", category: "Laundry", watts: 1000, hours: 0.5 },
        { label: "Laptop", name: "Laptop", category: "Other", watts: 65, hours: 8 },
        { label: "Water dispenser", name: "Water Dispenser", category: "Kitchen", watts: 100, hours: 24 }
    ];

    // ---------- ELEMENTS ----------
    const tableBody = document.getElementById("applianceTableBody");
    const searchInput = document.getElementById("applianceSearch");
    const emptyState = document.getElementById("emptyState");
    const emptyTitle = document.getElementById("emptyTitle");
    const emptyText = document.getElementById("emptyText");

    const modal = document.getElementById("applianceModal");
    const form = document.getElementById("applianceForm");
    const modalTitle = document.getElementById("applianceModalTitle");
    const modalSubtitle = document.getElementById("applianceModalSubtitle");
    const presetField = document.getElementById("presetField");
    const presetSelect = document.getElementById("appliancePreset");
    const nameInput = document.getElementById("applianceName");
    const categoryInput = document.getElementById("applianceCategory");
    const wattsInput = document.getElementById("applianceWatts");
    const quantityInput = document.getElementById("applianceQuantity");
    const hoursInput = document.getElementById("applianceHours");
    const formError = document.getElementById("applianceFormError");
    const saveButton = document.getElementById("saveApplianceButton");

    const previewEmpty = document.getElementById("previewEmpty");
    const previewValues = document.getElementById("previewValues");

    const deleteModal = document.getElementById("deleteModal");
    const deleteModalMessage = document.getElementById("deleteModalMessage");
    const confirmDeleteButton = document.getElementById("confirmDelete");
    const cancelDeleteButton = document.getElementById("cancelDelete");

    let editingId = null;      // null = adding a new appliance
    let pendingDeleteId = null;

    // ---------- FORMATTING ----------
    const money = value =>
        "₱" + value.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const number = value =>
        value.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // ---------- CALCULATIONS ----------
    const dailyKwh = a => (a.watts * a.quantity * a.hours) / 1000;
    const monthlyKwh = a => dailyKwh(a) * DAYS_PER_MONTH;
    const monthlyCost = a => monthlyKwh(a) * RATE;

    // ---------- SERVER CALLS ----------
    async function send(url, body) {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "RequestVerificationToken": antiForgeryToken
            },
            body: body ? JSON.stringify(body) : undefined
        });

        // Session expired: the server redirected us to the login page
        if (response.redirected) {
            window.location.href = response.url;
            throw new Error("Your session expired. Log in again.");
        }

        if (!response.ok) {
            let message = "Something went wrong. Try again.";
            if (response.status === 400) {
                try {
                    const errors = await response.json();
                    message = Object.values(errors).flat().join(" ");
                } catch { /* keep default message */ }
            } else if (response.status === 404) {
                message = "That appliance no longer exists. Refresh the page.";
            } else if (response.status === 403) {
                message = "Your session expired. Refresh the page and try again.";
            }
            throw new Error(message);
        }

        return response.status === 204 ? null : response.json();
    }

    // ---------- PRESETS ----------
    PRESETS.forEach((preset, index) => {
        const option = document.createElement("option");
        option.value = index;
        option.textContent = `${preset.label} (${preset.watts} W)`;
        presetSelect.appendChild(option);
    });

    presetSelect.addEventListener("change", function () {
        if (presetSelect.value === "") return;

        const preset = PRESETS[Number(presetSelect.value)];
        nameInput.value = preset.name;
        categoryInput.value = preset.category;
        wattsInput.value = preset.watts;
        hoursInput.value = preset.hours;
        updatePreview();
    });

    // ---------- LIVE COST PREVIEW ----------
    function readForm() {
        return {
            name: nameInput.value.trim(),
            category: categoryInput.value,
            watts: Number(wattsInput.value),
            quantity: Number(quantityInput.value),
            hours: Number(hoursInput.value)
        };
    }

    function isValid(a) {
        return a.name !== "" &&
            a.category !== "" &&
            Number.isFinite(a.watts) && a.watts >= 1 && a.watts <= 100000 &&
            Number.isInteger(a.quantity) && a.quantity >= 1 && a.quantity <= 100 &&
            Number.isFinite(a.hours) && a.hours >= 0.1 && a.hours <= 24;
    }

    function updatePreview() {
        const a = readForm();
        const canPreview =
            a.watts >= 1 && a.quantity >= 1 && a.hours > 0 && a.hours <= 24;

        previewEmpty.hidden = canPreview;
        previewValues.hidden = !canPreview;
        if (!canPreview) return;

        document.getElementById("previewDaily").textContent = number(dailyKwh(a)) + " kWh";
        document.getElementById("previewMonthly").textContent = number(monthlyKwh(a)) + " kWh";
        document.getElementById("previewCost").textContent = money(monthlyCost(a));
    }

    [wattsInput, quantityInput, hoursInput].forEach(input =>
        input.addEventListener("input", updatePreview));

    // ---------- ADD / EDIT MODAL ----------
    function showFormError(message) {
        formError.textContent = message;
        formError.hidden = !message;
    }

    function openModal(appliance) {
        editingId = appliance ? appliance.id : null;
        form.reset();
        presetSelect.value = "";
        showFormError("");

        if (appliance) {
            modalTitle.textContent = "Edit Appliance";
            modalSubtitle.textContent = "Update the appliance information below.";
            saveButton.textContent = "Save Changes";
            presetField.hidden = true;

            nameInput.value = appliance.name;
            categoryInput.value = appliance.category;
            wattsInput.value = appliance.watts;
            quantityInput.value = appliance.quantity;
            hoursInput.value = appliance.hours;
        } else {
            modalTitle.textContent = "Add Appliance";
            modalSubtitle.textContent = "Pick a common appliance or enter your own details.";
            saveButton.textContent = "Save Appliance";
            presetField.hidden = false;
            quantityInput.value = 1;
        }

        updatePreview();
        modal.hidden = false;
        (appliance ? nameInput : presetSelect).focus();
    }

    function closeModal() {
        modal.hidden = true;
        editingId = null;
        form.reset();
    }

    document.getElementById("showAddForm").addEventListener("click", () => openModal(null));
    document.getElementById("closeApplianceModal").addEventListener("click", closeModal);
    document.getElementById("cancelApplianceModal").addEventListener("click", closeModal);
    modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const input = readForm();
        if (!isValid(input)) {
            showFormError("Fill in every field. Watts must be 1 or more, quantity 1–100, and hours 0.1–24.");
            return;
        }

        saveButton.disabled = true;
        showFormError("");

        const payload = {
            name: input.name,
            category: input.category,
            watts: input.watts,
            quantity: input.quantity,
            hours: input.hours
        };

        try {
            if (editingId === null) {
                const created = await send(`${urls.create}?accountId=${accountId}`, payload);
                appliances.push(created);
            } else {
                const updated = await send(`${urls.update}?id=${editingId}&accountId=${accountId}`, payload);
                const index = appliances.findIndex(a => a.id === editingId);
                if (index !== -1) appliances[index] = updated;
            }

            closeModal();
            updateDashboard();
        } catch (error) {
            showFormError(error.message);
        } finally {
            saveButton.disabled = false;
        }
    });

    // ---------- DELETE MODAL ----------
    function closeDeleteModal() {
        deleteModal.hidden = true;
        pendingDeleteId = null;
    }

    cancelDeleteButton.addEventListener("click", closeDeleteModal);
    document.getElementById("closeDeleteModal").addEventListener("click", closeDeleteModal);
    deleteModal.addEventListener("click", e => { if (e.target === deleteModal) closeDeleteModal(); });

    confirmDeleteButton.addEventListener("click", async function () {
        if (pendingDeleteId === null) return;

        confirmDeleteButton.disabled = true;
        try {
            await send(`${urls.remove}?id=${pendingDeleteId}&accountId=${accountId}`);
            appliances = appliances.filter(a => a.id !== pendingDeleteId);
            closeDeleteModal();
            updateDashboard();
        } catch (error) {
            deleteModalMessage.textContent = error.message;
        } finally {
            confirmDeleteButton.disabled = false;
        }
    });

    document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;
        if (!modal.hidden) closeModal();
        if (!deleteModal.hidden) closeDeleteModal();
    });

    // ---------- TABLE ----------
    function renderTable() {
        const term = searchInput.value.trim().toLowerCase();

        const filtered = appliances.filter(a =>
            a.name.toLowerCase().includes(term) ||
            a.category.toLowerCase().includes(term));

        tableBody.innerHTML = "";

        filtered.forEach(appliance => {
            const row = document.createElement("tr");

            const cells = [
                { className: "appliance-name-cell", text: appliance.name },
                { text: appliance.watts.toLocaleString("en-PH") + " W" },
                { text: appliance.quantity },
                { text: number(appliance.hours) + " hrs" },
                { className: "appliance-usage-cell", text: number(dailyKwh(appliance)) + " kWh" },
                { className: "appliance-cost-cell", text: money(monthlyCost(appliance)) }
            ];

            cells.forEach(data => {
                const cell = document.createElement("td");
                cell.textContent = data.text;
                if (data.className) cell.className = data.className;
                row.appendChild(cell);
            });

            const actionCell = document.createElement("td");

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "appliance-edit-button";
            editButton.textContent = "Edit";
            editButton.setAttribute("aria-label", "Edit " + appliance.name);
            editButton.addEventListener("click", () => openModal(appliance));

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "appliance-delete-button";
            deleteButton.textContent = "Remove";
            deleteButton.setAttribute("aria-label", "Remove " + appliance.name);
            deleteButton.addEventListener("click", function () {
                pendingDeleteId = appliance.id;
                deleteModalMessage.textContent =
                    `Are you sure you want to remove "${appliance.name}"? This action cannot be undone.`;
                deleteModal.hidden = false;
                cancelDeleteButton.focus();
            });

            actionCell.append(editButton, deleteButton);
            row.appendChild(actionCell);
            tableBody.appendChild(row);
        });

        const noAppliances = appliances.length === 0;
        emptyState.hidden = filtered.length !== 0;
        emptyTitle.textContent = noAppliances ? "No appliances yet" : "No appliances found";
        emptyText.textContent = noAppliances
            ? "Add your first appliance to see how it affects your bill."
            : "Try another search or add a new appliance."; 

        document.getElementById("recordCount").textContent =
            term
                ? `${filtered.length} of ${appliances.length} appliances`
                : `${appliances.length} ${appliances.length === 1 ? "appliance" : "appliances"}`;
    }

    // ---------- BREAKDOWN ----------
    function renderBreakdown() {
        const breakdown = document.getElementById("consumptionBreakdown");
        breakdown.innerHTML = "";

        const totalDaily = appliances.reduce((sum, a) => sum + dailyKwh(a), 0);

        if (appliances.length === 0 || totalDaily === 0) {
            breakdown.textContent = "Add appliances to see your consumption analysis.";
            return;
        }

        [...appliances]
            .sort((a, b) => dailyKwh(b) - dailyKwh(a))
            .forEach(appliance => {
                const usage = dailyKwh(appliance);
                const percentage = (usage / totalDaily) * 100;

                const item = document.createElement("div");
                item.className = "appliance-breakdown-item";

                const header = document.createElement("div");
                header.className = "appliance-breakdown-header";

                const name = document.createElement("strong");
                name.textContent = appliance.name;

                const value = document.createElement("span");
                value.textContent = number(usage) + " kWh";

                header.append(name, value);

                const track = document.createElement("div");
                track.className = "appliance-progress-track";

                const bar = document.createElement("div");
                bar.className = "appliance-progress-bar";
                bar.style.width = percentage + "%";
                track.appendChild(bar);

                const detail = document.createElement("p");
                detail.textContent = number(percentage) + "% of total daily usage";

                item.append(header, track, detail);
                breakdown.appendChild(item);
            });
    }

    // ---------- OVERVIEW CARDS ----------
    function updateOverview() {
        const totalDaily = appliances.reduce((sum, a) => sum + dailyKwh(a), 0);
        const totalMonthly = totalDaily * DAYS_PER_MONTH;

        document.getElementById("totalAppliances").textContent = appliances.length;
        document.getElementById("dailyConsumption").innerHTML = number(totalDaily) + " <small>kWh</small>";
        document.getElementById("monthlyConsumption").innerHTML = number(totalMonthly) + " <small>kWh</small>";
        document.getElementById("monthlyCost").textContent = money(totalMonthly * RATE);

        const top = [...appliances].sort((a, b) => dailyKwh(b) - dailyKwh(a))[0];

        document.getElementById("topApplianceName").textContent = top ? top.name : "No appliances yet";
        document.getElementById("topApplianceUsage").textContent =
            top ? number(dailyKwh(top)) + " kWh per day" : "Add an appliance to begin";
        document.getElementById("topApplianceMonthly").textContent =
            top ? number(monthlyKwh(top)) + " kWh" : "0.00 kWh";
    }

    function updateDashboard() {
        updateOverview();
        renderTable();
        renderBreakdown();
    }

    searchInput.addEventListener("input", renderTable);

    updateDashboard();
});