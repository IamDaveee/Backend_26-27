const API_BASE = "http://localhost:3000/api";

const state = {
  customers: [],
  packages: [],
  activePackage: null,
  activeUpdates: [],
  customersLoaded: false
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));
}

function prettyStatus(status = "") {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusBadge(status = "") {
  const safe = ["registered", "processing", "in_transit", "delivered", "cancelled"].includes(status)
    ? status : "registered";
  return `<span class="status status-${safe}">${escapeHtml(prettyStatus(status))}</span>`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(String(value).replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? escapeHtml(value) :
    date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

function toast(message, type = "success") {
  const element = document.createElement("div");
  element.className = `toast ${type === "error" ? "error" : ""}`;
  element.textContent = message;
  $("#toastRegion").appendChild(element);
  setTimeout(() => element.remove(), 3500);
}

async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
  } catch {
    throw new Error("Cannot reach the API. Check that your Express server is running and CORS is configured.");
  }

  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; }
  catch { data = text; }

  if (!response.ok) {
    const message = data?.message || data?.error || (typeof data === "string" ? data : `Request failed (${response.status})`);
    throw new Error(message);
  }
  return data;
}

function unwrapList(data, key) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function customerName(customerId) {
  const customer = state.customers.find(item => Number(item.id) === Number(customerId));
  return customer?.full_name || `Customer #${customerId ?? "—"}`;
}

function packageRow(item) {
  const tracking = item.tracking_number || `Package #${item.id}`;
  return `<tr>
    <td><span class="tracking">${escapeHtml(tracking)}</span></td>
    <td><span class="customer-name">${escapeHtml(customerName(item.customer_id))}</span></td>
    <td>${escapeHtml(item.destination || "—")}</td>
    <td>${statusBadge(item.status)}</td>
    <td>${formatDate(item.created_at)}</td>
    <td><button class="row-action" data-package-id="${escapeHtml(item.id)}" aria-label="Open shipment">↗</button></td>
  </tr>`;
}

function renderPackages() {
  const sorted = [...state.packages].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const recent = sorted.slice(0, 6);
  $("#recentShipmentsBody").innerHTML = recent.length
    ? recent.map(packageRow).join("")
    : `<tr><td colspan="6" class="empty-cell">No shipments found. Create your first shipment to get started.</td></tr>`;

  const query = ($("#shipmentSearch")?.value || "").trim().toLowerCase();
  const status = $("#statusFilter")?.value || "";
  const filtered = sorted.filter(item => {
    const matchesText = !query ||
      String(item.tracking_number || "").toLowerCase().includes(query) ||
      String(item.destination || "").toLowerCase().includes(query) ||
      customerName(item.customer_id).toLowerCase().includes(query);
    return matchesText && (!status || item.status === status);
  });

  $("#shipmentsBody").innerHTML = filtered.length
    ? filtered.map(packageRow).join("")
    : `<tr><td colspan="6" class="empty-cell">No shipments match these filters.</td></tr>`;
  $("#shipmentResultCount").textContent = `${filtered.length} shipment${filtered.length === 1 ? "" : "s"}`;
  $("#shipmentNavCount").textContent = state.packages.length;

  const count = (value) => state.packages.filter(item => item.status === value).length;
  $("#metricTotal").textContent = state.packages.length;
  $("#metricTransit").textContent = count("in_transit");
  $("#metricDelivered").textContent = count("delivered");
  $("#metricAttention").textContent = count("registered") + count("processing");
}

function renderCustomers() {
  const query = ($("#customerSearch")?.value || "").trim().toLowerCase();
  const filtered = state.customers.filter(customer =>
    `${customer.full_name || ""} ${customer.email || ""} ${customer.phone || ""}`.toLowerCase().includes(query)
  );
  $("#customerGrid").innerHTML = filtered.length ? filtered.map(customer => {
    const initials = (customer.full_name || "?").split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
    const shipmentCount = state.packages.filter(item => Number(item.customer_id) === Number(customer.id)).length;
    return `<article class="customer-card">
      <div class="customer-card-top">
        <div class="customer-initials">${escapeHtml(initials)}</div>
        <div><strong>${escapeHtml(customer.full_name || "Unnamed customer")}</strong><small>${shipmentCount} shipment${shipmentCount === 1 ? "" : "s"}</small></div>
      </div>
      <div class="customer-contact"><div><span>EMAIL</span> &nbsp;${escapeHtml(customer.email || "—")}</div><div><span>PHONE</span> &nbsp;${escapeHtml(customer.phone || "Not provided")}</div></div>
    </article>`;
  }).join("") : `<div class="panel empty-cell">No customers found.</div>`;

  $("#packageCustomer").innerHTML = `<option value="">Choose a customer</option>` +
    state.customers.map(customer => `<option value="${escapeHtml(customer.id)}">${escapeHtml(customer.full_name)} — ${escapeHtml(customer.email)}</option>`).join("");
}

async function loadCustomers() {
  const data = await api("/customers");
  state.customers = unwrapList(data, "customers");
  renderCustomers();
}

async function loadPackages() {
  const data = await api("/packages");
  state.packages = unwrapList(data, "packages");
  renderPackages();
}

async function refreshAll() {
  try {
    await loadCustomers();
    await loadPackages();
    $("#connectionLabel").textContent = "API connected";
    $(".system-dot").style.background = "#83bd87";
  } catch (error) {
    $("#connectionLabel").textContent = "API unavailable";
    $(".system-dot").style.background = "#d16d5d";
    toast(error.message, "error");
    $("#recentShipmentsBody").innerHTML = `<tr><td colspan="6" class="empty-cell">Could not load data. ${escapeHtml(error.message)}</td></tr>`;
    $("#shipmentsBody").innerHTML = `<tr><td colspan="6" class="empty-cell">Could not load data.</td></tr>`;
    $("#customerGrid").innerHTML = `<div class="panel empty-cell">Could not load customers.</div>`;
  }
}

async function showView(name) {
  $$(".view").forEach(view => view.classList.toggle("active", view.id === `${name}View`));
  $$(".nav-link").forEach(link => link.classList.toggle("active", link.dataset.view === name));

  const labels = { overview: "Overview", shipments: "Shipments", customers: "Customers" };
  $("#breadcrumbCurrent").textContent = labels[name] || "Overview";

  if (name === "customers" && !state.customersLoaded) {
    try {
      await loadCustomers();
      state.customersLoaded = true;
    } catch (error) {
      toast(error.message, "error");
    }
  }
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.showModal();
}
function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal?.open) modal.close();
}

async function openPackageDetails(id) {
  openModal("detailModal");
  $("#detailTracking").textContent = "Loading shipment…";
  $("#detailContent").innerHTML = `<div class="empty-cell">Loading details…</div>`;
  try {
    const [packageData, updateData] = await Promise.all([
      api(`/packages/${encodeURIComponent(id)}`),
      api(`/packages/${encodeURIComponent(id)}/updates`)
    ]);
    const item = packageData?.package || packageData?.data || packageData;
    const updates = unwrapList(updateData, "updates");
    state.activePackage = item;
    state.activeUpdates = updates;
    $("#detailTracking").textContent = item.tracking_number || `Package #${item.id}`;
    $("#detailContent").innerHTML = `
      <div class="detail-meta">
        <div><small>Customer</small><strong>${escapeHtml(customerName(item.customer_id))}</strong></div>
        <div><small>Current status</small><strong>${statusBadge(item.status)}</strong></div>
        <div><small>Destination</small><strong>${escapeHtml(item.destination || "—")}</strong></div>
        <div><small>Registered</small><strong>${formatDate(item.created_at)}</strong></div>
      </div>
      <h3 class="history-title">Delivery history</h3>
      <div class="timeline">${updates.length ? [...updates].sort((a,b) => new Date(a.created_at) - new Date(b.created_at)).map(update => `
        <div class="timeline-item"><strong>${escapeHtml(prettyStatus(update.status))}</strong>
          <p>${escapeHtml(update.description || "No description provided.")}</p>
          <time>${formatDate(update.created_at)}</time></div>`).join("") : `<div class="empty-cell">No delivery updates recorded.</div>`}</div>
      <form class="status-form" id="statusUpdateForm">
        <div><label for="nextStatus">NEW STATUS</label><select id="nextStatus" required>
          <option value="">Choose status</option>
          <option value="processing">Processing</option><option value="in_transit">In transit</option>
          <option value="delivered">Delivered</option><option value="cancelled">Cancelled</option>
        </select></div>
        <div><label for="statusDescription">UPDATE NOTE</label><input id="statusDescription" placeholder="Short delivery update…" required></div>
        <button class="button button-primary" type="submit">Update</button>
      </form>`;
    $("#statusUpdateForm").addEventListener("submit", updatePackageStatus);
  } catch (error) {
    $("#detailContent").innerHTML = `<div class="empty-cell">${escapeHtml(error.message)}</div>`;
    toast(error.message, "error");
  }
}

async function updatePackageStatus(event) {
  event.preventDefault();
  const packageId = state.activePackage?.id;
  const status = $("#nextStatus").value;
  const description = $("#statusDescription").value.trim();
  if (!packageId || !status || !description) return;
  try {
    await api(`/packages/${encodeURIComponent(packageId)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, description })
    });
    toast("Shipment status updated.");
    await loadPackages();
    await openPackageDetails(packageId);
  } catch (error) {
    toast(error.message, "error");
  }
}

async function createCustomer(event) {
  event.preventDefault();
  const payload = {
    full_name: $("#customerName").value.trim(),
    email: $("#customerEmail").value.trim(),
    phone: $("#customerPhone").value.trim() || null
  };
  try {
    await api("/customers", { method: "POST", body: JSON.stringify(payload) });
    closeModal("customerModal");
    event.target.reset();
    await loadCustomers();
    state.customersLoaded = true;
    toast("Customer added successfully.");
  } catch (error) { toast(error.message, "error"); }
}

async function createShipment(event) {
  event.preventDefault();
  const payload = {
    customer_id: Number($("#packageCustomer").value),
    destination: $("#packageDestination").value.trim()
  };
  try {
    await api("/packages", { method: "POST", body: JSON.stringify(payload) });
    closeModal("shipmentModal");
    event.target.reset();
    await loadPackages();
    showView("shipments");
    toast("Shipment created successfully.");
  } catch (error) { toast(error.message, "error"); }
}

function bindEvents() {
  $$(".nav-link").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
  $$("[data-go]").forEach(button => button.addEventListener("click", () => showView(button.dataset.go)));
  $("#overviewCreateButton").addEventListener("click", () => openModal("shipmentModal"));
  $("#shipmentsCreateButton").addEventListener("click", () => openModal("shipmentModal"));
  $("#newCustomerButton").addEventListener("click", () => openModal("customerModal"));
  $$("[data-close]").forEach(button => button.addEventListener("click", () => closeModal(button.dataset.close)));
  $("#shipmentForm").addEventListener("submit", createShipment);
  $("#customerForm").addEventListener("submit", createCustomer);
  $("#shipmentSearch").addEventListener("input", renderPackages);
  $("#statusFilter").addEventListener("change", renderPackages);
  $("#customerSearch").addEventListener("input", renderCustomers);
  $("#refreshShipments").addEventListener("click", async () => { try { await loadPackages(); toast("Shipments refreshed."); } catch(e) { toast(e.message, "error"); } });
  $("#refreshCustomers").addEventListener("click", async () => {
    try {
      await loadCustomers();
      state.customersLoaded = true;
      toast("Customers refreshed.");
    } catch(e) {
      toast(e.message, "error");
    }
  });
  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-package-id]");
    if (trigger) openPackageDetails(trigger.dataset.packageId);
  });
  ["shipmentModal", "customerModal", "detailModal"].forEach(id => {
    const modal = document.getElementById(id);
    modal.addEventListener("click", event => {
      if (event.target === modal) modal.close();
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  $("#todayLabel").textContent = new Date().toLocaleDateString(undefined, { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  bindEvents();
  refreshAll();
});
