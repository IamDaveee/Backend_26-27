/*
 * Customer portal.
 * Loads the customer's vehicles and reservations from the Express API.
 * The customer identity is loaded from the server-side Express session.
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

            if (!data.user || data.user.role !== "customer") {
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

const form = document.getElementById("bookingForm");
    const message = document.getElementById("bookingMessage");
    const list = document.getElementById("customerBookings");
    const toast = document.getElementById("toast");
    const vehicleSelect = document.getElementById("savedVehicle");
    const vehicleWrap = document.getElementById("savedVehicleWrap");
    const vehicleFields = document.getElementById("vehicleFields");
    const submitButton = document.getElementById("bookingSubmit");

    let vehicles = [];
    let bookings = [];

    document.getElementById("customerName").textContent = user.full_name;
    document.getElementById("customerAvatar").textContent = user.full_name.charAt(0).toUpperCase();
    document.getElementById("fullName").value = user.full_name || "";
    document.getElementById("customerEmail").value = user.email || "";
    document.getElementById("phone").value = user.phone || "";
    document.getElementById("currentYear").textContent = new Date().getFullYear();

    document.getElementById("fullName").readOnly = true;
    document.getElementById("customerEmail").readOnly = true;

    const today = new Date();
    document.getElementById("requestedDate").min =
        `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

    const statusText = status =>
        String(status || "").replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());

    function showToast(text) {
        toast.textContent = text;
        toast.classList.add("show");
        window.setTimeout(() => toast.classList.remove("show"), 2800);
    }

    function showMessage(text, type = "error") {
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

    function renderVehicles() {
        vehicleSelect.innerHTML =
            '<option value="">Enter a new vehicle instead</option>' +
            vehicles.map(vehicle => `
                <option value="${vehicle.id}">
                    ${escapeHtml(vehicle.brand)} ${escapeHtml(vehicle.model)}
                    · ${escapeHtml(vehicle.registration_number || vehicle.vin)}
                </option>
            `).join("");

        vehicleWrap.hidden = vehicles.length === 0;
        vehicleFields.hidden = false;
        setVehicleFieldsRequired(true);
    }

    function setVehicleFieldsRequired(required) {
        ["brand", "model", "vin"].forEach(id => {
            document.getElementById(id).required = required;
        });
    }

    function renderBookings() {
        list.innerHTML = bookings.length ? bookings.map(item => {
            const date = item.scheduled_at
                ? new Date(item.scheduled_at).toLocaleString("hu-HU")
                : "Date to be confirmed";

            const canCancel = ["pending", "confirmed"].includes(item.status);

            return `
                <div class="booking-row">
                    <div>
                        <strong>#${item.id} · ${escapeHtml(item.vehicle_brand)} ${escapeHtml(item.vehicle_model)}</strong>
                        <small>${escapeHtml(item.service_category.replaceAll("_", " "))} · Preferred: ${escapeHtml(date)}</small>
                        <small>${escapeHtml(item.customer_description)}</small>
                        ${item.status === "pending"
                            ? "<small>Awaiting workshop confirmation</small>"
                            : ""}
                    </div>
                    <div class="booking-row-actions">
                        <span class="status-pill status-${escapeHtml(item.status)}">${escapeHtml(statusText(item.status))}</span>
                        ${canCancel
                            ? `<button class="text-button" type="button" data-cancel-repair="${item.id}">Cancel</button>`
                            : ""}
                    </div>
                </div>
            `;
        }).join("") : '<div class="empty-state">You have not submitted any reservations yet.</div>';
    }

    async function loadVehicles() {
        const data = await apiRequest("/api/vehicles");
        vehicles = data.vehicles || [];
        renderVehicles();
    }

    async function loadBookings() {
        list.innerHTML = '<div class="empty-state">Loading your reservations...</div>';
        const data = await apiRequest("/api/repairs");
        bookings = data.repairs || [];
        renderBookings();
    }

    async function saveNewVehicle() {
        const vehicle = {
            brand: document.getElementById("brand").value.trim(),
            model: document.getElementById("model").value.trim(),
            year: document.getElementById("year").value,
            mileage: document.getElementById("mileage").value,
            vin: document.getElementById("vin").value.trim().toUpperCase(),
            registration_number: document.getElementById("registration").value.trim(),
            engine_type: document.getElementById("engineType").value.trim()
        };

        if (vehicle.vin.length !== 17) {
            throw new Error("The VIN must contain exactly 17 characters.");
        }

        const data = await apiRequest("/api/vehicles", {
            method: "POST",
            body: JSON.stringify(vehicle)
        });

        return data.vehicle;
    }

    vehicleSelect.addEventListener("change", () => {
        const selected = vehicleSelect.value !== "";
        vehicleFields.hidden = selected;
        setVehicleFieldsRequired(!selected);
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        if (!form.reportValidity()) return;

        showMessage("");
        submitButton.disabled = true;

        try {
            let vehicleId;

            if (vehicleSelect.value) {
                vehicleId = Number(vehicleSelect.value);
            } else {
                const newVehicle = await saveNewVehicle();
                vehicles.push(newVehicle);
                vehicleId = newVehicle.id;
                renderVehicles();
                vehicleSelect.value = String(vehicleId);
                vehicleFields.hidden = true;
                setVehicleFieldsRequired(false);
            }

            const date = document.getElementById("requestedDate").value;
            const time = document.getElementById("requestedTime").value;
            const serviceCategory = form.querySelector('input[name="serviceCategory"]:checked')?.value;
            const description = document.getElementById("description").value.trim();

            if (!date || !time || !serviceCategory) {
                throw new Error("Please choose a service category, preferred date and preferred time.");
            }

            const data = await apiRequest("/api/repairs", {
                method: "POST",
                body: JSON.stringify({
                            vehicle_id: vehicleId,
                    service_category: serviceCategory,
                    customer_description: description,
                    scheduled_at: `${date}T${time}`
                })
            });

            showMessage(data.message || "Reservation request submitted successfully.", "success");
            showToast("Reservation request submitted.");

            form.reset();
            document.getElementById("fullName").value = user.full_name || "";
            document.getElementById("customerEmail").value = user.email || "";
            document.getElementById("phone").value = user.phone || "";
            vehicleSelect.value = "";
            vehicleFields.hidden = false;
            setVehicleFieldsRequired(true);

            await loadBookings();
            document.getElementById("myBookings").scrollIntoView({ behavior: "smooth" });
        } catch (error) {
            console.error("Reservation error:", error);
            showMessage(error.message || "Unable to submit reservation.");
        } finally {
            submitButton.disabled = false;
        }
    });

    list.addEventListener("click", async (e) => {
        const button = e.target.closest("[data-cancel-repair]");
        if (!button) return;

        if (!confirm("Are you sure you want to cancel this reservation?")) return;

        button.disabled = true;

        try {
            const repairId = button.dataset.cancelRepair;

            const data = await apiRequest(`/api/repairs/${repairId}/cancel`, {
                method: "PATCH",
                body: JSON.stringify({})
            });

            showToast(data.message || "Reservation cancelled.");
            await loadBookings();
        } catch (error) {
            console.error("Cancel reservation error:", error);
            showToast(error.message || "Unable to cancel reservation.");
            button.disabled = false;
        }
    });

    document.getElementById("refreshBookings").addEventListener("click", async () => {
        try {
            await Promise.all([loadVehicles(), loadBookings()]);
            showToast("Your reservations have been refreshed.");
        } catch (error) {
            console.error("Refresh error:", error);
            showToast(error.message || "Unable to refresh data.");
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
            await Promise.all([loadVehicles(), loadBookings()]);
        } catch (error) {
            console.error("Customer page loading error:", error);
            list.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
            showToast("Could not load customer data.");
        }
    }

    init();
})();
