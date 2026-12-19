/*
 * Mechanic dashboard.
 * Loads assigned repairs from the Express API and saves repair updates to MySQL.
 * The mechanic identity is loaded from the server-side Express session.
 */
(async () => {
    async function getCurrentUser() {
        try {
            const response = await fetch("/api/me", {
                credentials: "same-origin"
            });

            if (!response.ok) {
                window.location.href = "/login.html";
                return null;
            }

            const data = await response.json();

            if (!data.user || data.user.role !== "mechanic") {
                window.location.href = "/login.html";
                return null;
            }

            return data.user;
        } catch (error) {
            console.error("Session check failed:", error);
            window.location.href = "/login.html";
            return null;
        }
    }

    const user = await getCurrentUser();
    if (!user) return;

    let repairs = [];
    let completed = [];
    let activeRepair = null;

    const categories = {
        engine: "Engine",
        electronics: "Electronics",
        diagnostics: "Diagnostics",
        general_service: "General service",
        brakes: "Brakes",
        suspension: "Suspension",
        other: "Other"
    };

    const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

    const statusText = status =>
        String(status || "").replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());

    const money = value =>
        `${Number(value || 0).toLocaleString("hu-HU")} HUF`;

    const formatDate = value => {
        if (!value) return "Not scheduled";
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("hu-HU");
    };

    const body = document.getElementById("repairTableBody");
    const completedList = document.getElementById("completedList");
    const modal = document.getElementById("repairModal");
    const toast = document.getElementById("toast");
    const updateForm = document.getElementById("repairUpdateForm");

    document.getElementById("userName").textContent = user.full_name;
    document.getElementById("userAvatar").textContent = user.full_name.charAt(0).toUpperCase();

    const hour = new Date().getHours();
    document.getElementById("greeting").textContent =
        hour < 12 ? "Good morning." : hour < 18 ? "Good afternoon." : "Good evening.";

    function showToast(text) {
        toast.textContent = text;
        toast.classList.add("show");
        window.setTimeout(() => toast.classList.remove("show"), 2600);
    }

    function showModalMessage(text, type = "error") {
        const message = document.getElementById("modalMessage");
        message.textContent = text;
        message.className = `form-message ${type}`;
    }

    async function apiRequest(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {})
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "The request failed.");
        }

        return data;
    }

    function render() {
        const search = document.getElementById("repairSearch").value.toLowerCase();
        const filter = document.getElementById("statusFilter").value;

        const active = repairs.filter(item =>
            ["confirmed", "in_progress", "waiting_for_parts"].includes(
                String(item.status || "").toLowerCase()
            )
        );

        const today = new Date().toDateString();

        document.getElementById("statToday").textContent =
            active.filter(item => item.scheduled_at &&
                new Date(item.scheduled_at).toDateString() === today).length;

        document.getElementById("statProgress").textContent =
            active.filter(item => item.status === "in_progress").length;

        document.getElementById("statWaiting").textContent =
            active.filter(item => item.status === "waiting_for_parts").length;

        document.getElementById("statCompleted").textContent = completed.length;

        const filtered = active.filter(item => {
            const text = [
                item.vehicle_brand,
                item.vehicle_model,
                item.registration_number,
                item.vehicle_vin,
                item.customer_name
            ].join(" ").toLowerCase();

            return text.includes(search) &&
                (filter === "all" || String(item.status).toLowerCase() === filter);
        });

        body.innerHTML = filtered.length ? filtered.map(item => `
            <tr>
                <td>
                    <div class="date-cell">
                        <strong>${escapeHtml(formatDate(item.scheduled_at))}</strong>
                    </div>
                </td>
                <td>
                    <div class="vehicle-cell">
                        <strong>${escapeHtml(item.vehicle_brand)} ${escapeHtml(item.vehicle_model)}</strong>
                        <small>${escapeHtml(item.registration_number || item.vehicle_vin)}</small>
                    </div>
                </td>
                <td>${escapeHtml(categories[item.service_category] || item.service_category)}</td>
                <td>
                    <span class="status-pill status-${escapeHtml(item.status)}">
                        ${escapeHtml(statusText(item.status))}
                    </span>
                </td>
                <td><button class="table-action" data-open-repair="${item.id}">View details →</button></td>
            </tr>
        `).join("") : '<tr><td colspan="5" class="empty-cell">No repairs match your filters.</td></tr>';

        document.getElementById("repairCount").textContent =
            `${filtered.length} assigned repair${filtered.length === 1 ? "" : "s"}`;
    }

    function renderCompleted() {
        completedList.innerHTML = completed.length ? completed.map(item => `
            <div class="completed-item">
                <div>
                    <strong>${escapeHtml(item.vehicle_brand)} ${escapeHtml(item.vehicle_model)} · #${item.id}</strong>
                    <small>${escapeHtml(item.work_performed || "Repair completed")} · ${escapeHtml(formatDate(item.completed_at))}</small>
                </div>
                <span class="completed-cost">${money(item.final_cost)}</span>
            </div>
        `).join("") : '<div class="empty-state">No recently completed repairs.</div>';
    }

    async function loadRepairs() {
        body.innerHTML = '<tr><td colspan="5" class="empty-cell">Loading assigned repairs...</td></tr>';
        const data = await apiRequest("/api/mechanic/repairs");

        // The API returns { repairs: [...], completed: [...] }.
        // Keep the page defensive in case the server returns an unexpected shape.
        repairs = Array.isArray(data.repairs) ? data.repairs : [];
        completed = Array.isArray(data.completed) ? data.completed : [];

        // MySQL JSON columns may arrive as parsed objects or strings.
        repairs.forEach(item => {
            if (typeof item.parts_used === "string") {
                try {
                    item.parts_used = JSON.parse(item.parts_used);
                } catch {
                    item.parts_used = [];
                }
            }
            if (!Array.isArray(item.parts_used)) item.parts_used = [];
        });

        render();
        renderCompleted();

        // Log the received records to make database/API mismatches easier to diagnose.
        console.log("Mechanic repairs loaded:", repairs.length);
        console.log("Recently completed repairs loaded:", completed.length);
    }

    function renderParts(parts) {
        const container = document.getElementById("partsContainer");
        container.innerHTML = "";
        parts.forEach(addPartRow);
    }

    function addPartRow(part = {}) {
        const row = document.createElement("div");
        row.className = "part-row";

        row.innerHTML = `
            <input class="part-name" aria-label="Part name"
                placeholder="Part name" value="${escapeHtml(part.name || "")}">
            <input class="part-number" aria-label="Part number"
                placeholder="Part no." value="${escapeHtml(part.part_number || "")}">
            <input class="part-quantity" aria-label="Quantity"
                type="number" min="1" value="${Number(part.quantity || 1)}">
            <input class="part-price" aria-label="Unit price"
                type="number" min="0" step="0.01"
                value="${part.unit_price ?? ""}" placeholder="Unit price">
            <button type="button" class="remove-part" aria-label="Remove part">×</button>
        `;

        row.querySelector(".remove-part").addEventListener("click", () => row.remove());
        document.getElementById("partsContainer").appendChild(row);
    }

    function openRepair(id) {
        activeRepair = repairs.find(item => item.id === Number(id));
        if (!activeRepair) return;

        const parts = Array.isArray(activeRepair.parts_used)
            ? activeRepair.parts_used
            : [];

        document.getElementById("modalTitle").textContent = `Repair #${activeRepair.id}`;
        document.getElementById("modalRepairId").value = activeRepair.id;
        document.getElementById("diagnosis").value = activeRepair.diagnosis || "";
        document.getElementById("workPerformed").value = activeRepair.work_performed || "";
        document.getElementById("finalCost").value =
            activeRepair.final_cost === null ? "" : activeRepair.final_cost;
        document.getElementById("newStatus").value = "";

        const statusSelect = document.getElementById("newStatus");
        [...statusSelect.options].forEach(option => {
            if (option.value === "confirmed") option.remove();
        });

        showModalMessage("");

        document.getElementById("repairDetails").innerHTML = `
            <div class="detail-grid">
                <div class="detail-block">
                    <small>Vehicle</small>
                    <strong>${escapeHtml(activeRepair.vehicle_brand)} ${escapeHtml(activeRepair.vehicle_model)}</strong>
                </div>
                <div class="detail-block">
                    <small>Registration</small>
                    <strong>${escapeHtml(activeRepair.registration_number || "—")}</strong>
                </div>
                <div class="detail-block">
                    <small>VIN</small>
                    <strong>${escapeHtml(activeRepair.vehicle_vin || "—")}</strong>
                </div>
                <div class="detail-block">
                    <small>Customer</small>
                    <strong>${escapeHtml(activeRepair.customer_name)}</strong>
                </div>
                <div class="detail-block">
                    <small>Appointment</small>
                    <strong>${escapeHtml(formatDate(activeRepair.scheduled_at))}</strong>
                </div>
                <div class="detail-block">
                    <small>Service</small>
                    <strong>${escapeHtml(categories[activeRepair.service_category] || activeRepair.service_category)}</strong>
                </div>
            </div>
            <div class="detail-description">
                <small>Customer description</small>
                <p>${escapeHtml(activeRepair.customer_description)}</p>
            </div>
        `;

        renderParts(parts);
        modal.hidden = false;
    }

    body.addEventListener("click", event => {
        const button = event.target.closest("[data-open-repair]");
        if (button) openRepair(button.dataset.openRepair);
    });

    document.getElementById("repairSearch").addEventListener("input", render);
    document.getElementById("statusFilter").addEventListener("change", render);

    document.getElementById("refreshRepairs").addEventListener("click", async () => {
        try {
            await loadRepairs();
            showToast("Repairs refreshed.");
        } catch (error) {
            console.error("Refresh repairs error:", error);
            showToast(error.message || "Unable to refresh repairs.");
        }
    });

    document.getElementById("addPart").addEventListener("click", () => addPartRow());

    document.querySelectorAll("[data-close-modal]").forEach(button => {
        button.addEventListener("click", () => {
            modal.hidden = true;
        });
    });

    modal.addEventListener("click", event => {
        if (event.target === modal) modal.hidden = true;
    });

    updateForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!activeRepair) return;

        const parts = [...document.querySelectorAll(".part-row")].map(row => ({
            name: row.querySelector(".part-name").value.trim(),
            part_number: row.querySelector(".part-number").value.trim(),
            quantity: Number(row.querySelector(".part-quantity").value),
            unit_price: Number(row.querySelector(".part-price").value || 0)
        })).filter(part => part.name);

        if (parts.some(part =>
            !Number.isInteger(part.quantity) ||
            part.quantity < 1 ||
            !Number.isFinite(part.unit_price) ||
            part.unit_price < 0
        )) {
            showModalMessage("Please check the part quantities and prices.");
            return;
        }

        const status = document.getElementById("newStatus").value;
        const workPerformed = document.getElementById("workPerformed").value.trim();
        const finalCostValue = document.getElementById("finalCost").value;

        if (status === "completed" && (!workPerformed || finalCostValue === "")) {
            showModalMessage("Enter the work performed and final cost before completing the repair.");
            return;
        }

        const saveButton = updateForm.querySelector('button[type="submit"]');
        saveButton.disabled = true;

        try {
            const data = await apiRequest(`/api/mechanic/repairs/${activeRepair.id}`, {
                method: "PATCH",
                body: JSON.stringify({
                    diagnosis: document.getElementById("diagnosis").value.trim(),
                    work_performed: workPerformed,
                    parts_used: parts,
                    status: status || undefined,
                    final_cost: finalCostValue === "" ? undefined : Number(finalCostValue)
                })
            });

            modal.hidden = true;
            await loadRepairs();
            showToast(data.message || "Repair update saved.");
        } catch (error) {
            console.error("Save repair error:", error);
            showModalMessage(error.message || "Unable to save repair.");
        } finally {
            saveButton.disabled = false;
        }
    });

    document.querySelectorAll("[data-logout]").forEach(button => {
        button.addEventListener("click", async () => {
            try {
                await apiRequest("/api/logout", { method: "POST" });
            } catch (error) {
                console.error("Logout error:", error);
            }
            window.location.href = "/login.html";
        });
    });

    async function init() {
        try {
            await loadRepairs();
        } catch (error) {
            console.error("Mechanic dashboard error:", error);
            body.innerHTML = `<tr><td colspan="5" class="empty-cell">${escapeHtml(error.message)}</td></tr>`;
            completedList.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
            showToast("Could not load mechanic data.");
        }
    }

    init();
})();
