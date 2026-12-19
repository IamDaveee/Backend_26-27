/*
 * Admin dashboard.
 * Lists pending customer requests and allows an administrator to approve,
 * assign a mechanic, or reject a request.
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

            if (!data.user || data.user.role !== "admin") {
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

    const tableBody = document.getElementById("requestTableBody");
    const mechanicTableBody = document.getElementById("mechanicTableBody");
    const mechanicForm = document.getElementById("mechanicForm");
    const mechanicMessage = document.getElementById("mechanicMessage");
    const addMechanicButton = document.getElementById("addMechanicButton");
    const toast = document.getElementById("toast");

    let requests = [];
    let mechanics = [];

    document.getElementById("userName").textContent = user.full_name;
    document.getElementById("userAvatar").textContent =
        (user.full_name || "A").charAt(0).toUpperCase();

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

    function formatDate(value) {
        if (!value) return "Not specified";
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? String(value)
            : date.toLocaleString("hu-HU");
    }

    function showToast(message) {
        toast.textContent = message;
        toast.classList.add("show");
        window.setTimeout(() => toast.classList.remove("show"), 2800);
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

    function renderRequests() {
        document.getElementById("pendingCount").textContent = requests.length;
        document.getElementById("mechanicCount").textContent = mechanics.length;
        document.getElementById("requestCount").textContent =
            `${requests.length} pending request${requests.length === 1 ? "" : "s"}`;

        if (requests.length === 0) {
            tableBody.innerHTML =
                '<tr><td colspan="7" class="empty-cell">There are no pending repair requests.</td></tr>';
            return;
        }

        tableBody.innerHTML = requests.map(request => `
            <tr data-request-row="${request.id}">
                <td><strong>#${request.id}</strong></td>
                <td>
                    <div class="vehicle-cell">
                        <strong>${escapeHtml(request.customer_name)}</strong>
                    </div>
                </td>
                <td>
                    <div class="vehicle-cell">
                        <strong>${escapeHtml(request.vehicle_brand)} ${escapeHtml(request.vehicle_model)}</strong>
                        <small>${escapeHtml(request.registration_number || "No registration")}</small>
                    </div>
                </td>
                <td>${escapeHtml(categories[request.service_category] || request.service_category)}</td>
                <td>${escapeHtml(formatDate(request.scheduled_at))}</td>
                <td>
                    <div class="admin-assignment">
                        <select class="assign-mechanic" aria-label="Select mechanic">
                            <option value="">Select mechanic</option>
                            ${mechanics.map(mechanic => `
                                <option value="${mechanic.id}">${escapeHtml(mechanic.full_name)}</option>
                            `).join("")}
                        </select>
                        <input class="assign-date" type="datetime-local"
                            aria-label="Confirmed appointment date"
                            value="${request.scheduled_at
                                ? String(request.scheduled_at).replace(" ", "T").slice(0, 16)
                                : ""}">
                    </div>
                </td>
                <td>
                    <div class="admin-actions">
                        <button class="btn btn-primary btn-small" type="button"
                            data-approve="${request.id}">Accept</button>
                        <button class="btn btn-secondary btn-small" type="button"
                            data-reject="${request.id}">Reject</button>
                    </div>
                </td>
            </tr>
        `).join("");
    }

    function renderMechanics() {
        document.getElementById("mechanicCount").textContent = mechanics.length;
        document.getElementById("mechanicTeamCount").textContent =
            `${mechanics.length} MECHANIC${mechanics.length === 1 ? "" : "S"}`;

        mechanicTableBody.innerHTML = mechanics.length
            ? mechanics.map(mechanic => `
                <tr>
                    <td><strong>${escapeHtml(mechanic.full_name)}</strong></td>
                    <td>${escapeHtml(mechanic.email)}</td>
                    <td>#${mechanic.id}</td>
                </tr>
            `).join("")
            : '<tr><td colspan="3" class="empty-cell">No active mechanics yet. Add the first mechanic above.</td></tr>';
    }

    async function loadRequests() {
        tableBody.innerHTML =
            '<tr><td colspan="7" class="empty-cell">Loading requests...</td></tr>';

        const [requestData, mechanicData] = await Promise.all([
            apiRequest("/api/admin/repairs"),
            apiRequest("/api/admin/mechanics")
        ]);

        requests = Array.isArray(requestData.repairs) ? requestData.repairs : [];
        mechanics = Array.isArray(mechanicData.mechanics) ? mechanicData.mechanics : [];

        renderMechanics();
        renderRequests();
    }

    mechanicForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (!mechanicForm.reportValidity()) return;

        const formData = new FormData(mechanicForm);
        const mechanicData = Object.fromEntries(formData);

        mechanicMessage.textContent = "";
        mechanicMessage.className = "form-message";
        addMechanicButton.disabled = true;

        try {
            const data = await apiRequest("/api/admin/mechanics", {
                method: "POST",
                body: JSON.stringify({
                    ...mechanicData
                })
            });

            mechanicForm.reset();
            mechanicMessage.textContent =
                data.message || "Mechanic account created successfully.";
            mechanicMessage.className = "form-message success";

            await loadRequests();
            showToast("New mechanic added to the team.");
        } catch (error) {
            console.error("Create mechanic error:", error);
            mechanicMessage.textContent = error.message || "Unable to create mechanic.";
            mechanicMessage.className = "form-message error";
        } finally {
            addMechanicButton.disabled = false;
        }
    });

    tableBody.addEventListener("click", async event => {
        const approveButton = event.target.closest("[data-approve]");
        const rejectButton = event.target.closest("[data-reject]");

        if (approveButton) {
            const repairId = Number(approveButton.dataset.approve);
            const row = approveButton.closest("tr");
            const mechanicId = Number(row.querySelector(".assign-mechanic").value);
            const scheduledAt = row.querySelector(".assign-date").value;

            if (!mechanicId) {
                showToast("Please select a mechanic first.");
                return;
            }

            approveButton.disabled = true;

            try {
                const data = await apiRequest(`/api/admin/repairs/${repairId}/assign`, {
                    method: "PATCH",
                    body: JSON.stringify({
                            mechanic_id: mechanicId,
                        scheduled_at: scheduledAt || null
                    })
                });

                showToast(data.message || "Repair accepted and assigned.");
                await loadRequests();
            } catch (error) {
                console.error("Accept repair error:", error);
                showToast(error.message || "Unable to accept this repair.");
                approveButton.disabled = false;
            }
        }

        if (rejectButton) {
            const repairId = Number(rejectButton.dataset.reject);

            if (!confirm("Are you sure you want to reject this repair request?")) {
                return;
            }

            rejectButton.disabled = true;

            try {
                const data = await apiRequest(`/api/admin/repairs/${repairId}/reject`, {
                    method: "PATCH",
                    body: JSON.stringify({})
                });

                showToast(data.message || "Repair request rejected.");
                await loadRequests();
            } catch (error) {
                console.error("Reject repair error:", error);
                showToast(error.message || "Unable to reject this request.");
                rejectButton.disabled = false;
            }
        }
    });

    document.getElementById("refreshRequests").addEventListener("click", async () => {
        try {
            await loadRequests();
            showToast("Requests refreshed.");
        } catch (error) {
            console.error("Refresh requests error:", error);
            tableBody.innerHTML =
                `<tr><td colspan="7" class="empty-cell">${escapeHtml(error.message)}</td></tr>`;
            showToast(error.message || "Unable to refresh requests.");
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
            await loadRequests();
        } catch (error) {
            console.error("Admin dashboard error:", error);
            tableBody.innerHTML =
                `<tr><td colspan="7" class="empty-cell">${escapeHtml(error.message)}</td></tr>`;
            showToast(error.message || "Could not load requests.");
        }
    }

    init();
})();
