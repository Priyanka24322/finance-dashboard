// ─── State ────────────────────────────────────────────────────────────────────
let currentUser = null;
let editingRecordId = null;
let editingUserId = null;

// ─── API helpers ──────────────────────────────────────────────────────────────
async function api(method, url, body = null) {
  const opts = {
    method,
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const data = res.status !== 204 ? await res.json().catch(() => ({})) : {};
  if (!res.ok) throw new Error(data.detail || "Request failed");
  return data;
}

const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

// ─── Auth ─────────────────────────────────────────────────────────────────────
async function checkSession() {
  try {
    const user = await api("GET", "/api/auth/me");
    setUser(user);
    showPage("dashboard-page");
    loadOverview();
  } catch {
    showPage("login-page");
  }
}

async function login() {
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;
  const err = document.getElementById("login-error");
  err.classList.add("hidden");
  if (!username || !password) { showErr(err, "Please enter username and password."); return; }
  try {
    const data = await api("POST", "/api/auth/login", { username, password });
    currentUser = data;
    setUser(data);
    showPage("dashboard-page");
    loadOverview();
  } catch (e) {
    showErr(err, e.message);
  }
}

async function logout() {
  await api("POST", "/api/auth/logout");
  currentUser = null;
  showPage("login-page");
  document.getElementById("login-password").value = "";
}

function setUser(user) {
  currentUser = user;
  document.getElementById("user-name-display").textContent = user.username;
  document.getElementById("user-role-display").textContent = user.role;
  document.getElementById("user-avatar").textContent = user.username[0].toUpperCase();

  // Role-based UI
  const isAdmin = user.role === "admin";
  const canWrite = user.role === "admin" || user.role === "analyst";
  document.querySelectorAll(".admin-only").forEach(el => el.style.display = isAdmin ? "" : "none");
  document.querySelectorAll(".write-only").forEach(el => el.style.display = canWrite ? "" : "none");
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function showPage(id) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

function showTab(tab) {
  document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
  document.getElementById("tab-" + tab).classList.add("active");
  document.querySelectorAll(".nav-item").forEach(n => {
    n.classList.toggle("active", n.dataset.tab === tab);
  });
  if (tab === "overview") loadOverview();
  if (tab === "records") loadRecords();
  if (tab === "users") loadUsers();
}

// ─── Overview ─────────────────────────────────────────────────────────────────
async function loadOverview() {
  try {
    const [summary, categories, recent] = await Promise.all([
      api("GET", "/api/dashboard/summary"),
      api("GET", "/api/dashboard/by-category"),
      api("GET", "/api/dashboard/recent"),
    ]);

    document.getElementById("stat-income").textContent = fmt(summary.total_income);
    document.getElementById("stat-expense").textContent = fmt(summary.total_expenses);
    const bal = summary.net_balance;
    const balEl = document.getElementById("stat-balance");
    balEl.textContent = fmt(bal);
    balEl.style.color = bal >= 0 ? "var(--balance)" : "var(--expense)";

    // Categories
    const catList = document.getElementById("category-list");
    const cats = Object.entries(categories);
    if (cats.length === 0) {
      catList.innerHTML = '<div class="empty">No data yet</div>';
    } else {
      catList.innerHTML = cats.map(([cat, vals]) => `
        <div class="category-row">
          <span class="category-name">${cat}</span>
          <div class="category-amounts">
            ${vals.income ? `<span class="cat-income">+${fmt(vals.income)}</span>` : ""}
            ${vals.expense ? `<span class="cat-expense">-${fmt(vals.expense)}</span>` : ""}
          </div>
        </div>
      `).join("");
    }

    // Recent
    const recentList = document.getElementById("recent-list");
    if (recent.length === 0) {
      recentList.innerHTML = '<div class="empty">No transactions yet</div>';
    } else {
      recentList.innerHTML = recent.slice(0, 8).map(r => `
        <div class="recent-item">
          <div>
            <div class="recent-cat">${r.category}</div>
            <div class="recent-date">${r.date}</div>
          </div>
          <span class="recent-amount ${r.type}">${r.type === "income" ? "+" : "-"}${fmt(r.amount)}</span>
        </div>
      `).join("");
    }
  } catch (e) {
    console.error("Overview error:", e);
  }
}

// ─── Records ──────────────────────────────────────────────────────────────────
async function loadRecords() {
  const type = document.getElementById("filter-type").value;
  const category = document.getElementById("filter-category").value;
  const from = document.getElementById("filter-from").value;
  const to = document.getElementById("filter-to").value;

  const params = new URLSearchParams();
  if (type) params.append("type", type);
  if (category) params.append("category", category);
  if (from) params.append("date_from", from);
  if (to) params.append("date_to", to);

  const tbody = document.getElementById("records-tbody");
  tbody.innerHTML = '<tr><td colspan="6" class="loading">Loading...</td></tr>';

  try {
    const records = await api("GET", "/api/records/?" + params.toString());
    const canWrite = currentUser?.role === "admin" || currentUser?.role === "analyst";
    const isAdmin = currentUser?.role === "admin";

    if (records.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty">No records found</td></tr>';
      return;
    }

    tbody.innerHTML = records.map(r => `
      <tr>
        <td>${r.date}</td>
        <td><span class="badge badge-${r.type}">${r.type}</span></td>
        <td>${r.category}</td>
        <td class="amount-${r.type}">${r.type === "income" ? "+" : "-"}${fmt(r.amount)}</td>
        <td>${r.notes || "—"}</td>
        <td>
          <div class="action-btns">
            ${canWrite ? `<button class="btn btn-ghost btn-sm" onclick="openRecordModal(${r.id})">Edit</button>` : ""}
            ${isAdmin ? `<button class="btn btn-danger btn-sm" onclick="deleteRecord(${r.id})">Del</button>` : ""}
          </div>
        </td>
      </tr>
    `).join("");
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty">${e.message}</td></tr>`;
  }
}

function clearFilters() {
  document.getElementById("filter-type").value = "";
  document.getElementById("filter-category").value = "";
  document.getElementById("filter-from").value = "";
  document.getElementById("filter-to").value = "";
  loadRecords();
}

function openRecordModal(id = null) {
  editingRecordId = id;
  const title = document.getElementById("record-modal-title");
  document.getElementById("record-form-error").classList.add("hidden");

  if (id) {
    title.textContent = "Edit Record";
    api("GET", `/api/records/${id}`).then(r => {
      document.getElementById("rec-amount").value = r.amount;
      document.getElementById("rec-type").value = r.type;
      document.getElementById("rec-date").value = r.date;
      document.getElementById("rec-category").value = r.category;
      document.getElementById("rec-notes").value = r.notes || "";
    });
  } else {
    title.textContent = "Add Record";
    document.getElementById("rec-amount").value = "";
    document.getElementById("rec-type").value = "income";
    document.getElementById("rec-date").value = new Date().toISOString().slice(0, 10);
    document.getElementById("rec-category").value = "";
    document.getElementById("rec-notes").value = "";
  }

  document.getElementById("record-modal").classList.remove("hidden");
}

async function saveRecord() {
  const err = document.getElementById("record-form-error");
  err.classList.add("hidden");

  const payload = {
    amount: parseFloat(document.getElementById("rec-amount").value),
    type: document.getElementById("rec-type").value,
    date: document.getElementById("rec-date").value,
    category: document.getElementById("rec-category").value.trim(),
    notes: document.getElementById("rec-notes").value.trim() || null,
  };

  if (!payload.amount || payload.amount <= 0) { showErr(err, "Amount must be positive."); return; }
  if (!payload.category) { showErr(err, "Category is required."); return; }
  if (!payload.date) { showErr(err, "Date is required."); return; }

  try {
    if (editingRecordId) {
      await api("PATCH", `/api/records/${editingRecordId}`, payload);
    } else {
      await api("POST", "/api/records/", payload);
    }
    closeModal("record-modal");
    loadRecords();
  } catch (e) {
    showErr(err, e.message);
  }
}

async function deleteRecord(id) {
  if (!confirm("Delete this record?")) return;
  try {
    await api("DELETE", `/api/records/${id}`);
    loadRecords();
  } catch (e) {
    alert(e.message);
  }
}

// ─── Users ────────────────────────────────────────────────────────────────────
async function loadUsers() {
  const tbody = document.getElementById("users-tbody");
  tbody.innerHTML = '<tr><td colspan="5" class="loading">Loading...</td></tr>';
  try {
    const users = await api("GET", "/api/users/");
    tbody.innerHTML = users.map(u => `
      <tr>
        <td>${u.username}</td>
        <td><span class="badge badge-${u.role}">${u.role}</span></td>
        <td><span class="badge badge-${u.is_active ? "active" : "inactive"}">${u.is_active ? "Active" : "Inactive"}</span></td>
        <td>${new Date(u.created_at).toLocaleDateString()}</td>
        <td>
          <div class="action-btns">
            <button class="btn btn-ghost btn-sm" onclick="openUserModal(${u.id}, '${u.role}', ${u.is_active})">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})">Del</button>
          </div>
        </td>
      </tr>
    `).join("");
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty">${e.message}</td></tr>`;
  }
}

function openUserModal(id = null, role = "viewer", isActive = true) {
  editingUserId = null; // reset first
  document.getElementById("user-form-error").classList.add("hidden");

  const credsGroup = document.getElementById("user-creds-group");
  const passGroup = document.getElementById("user-pass-group");
  const statusGroup = document.getElementById("user-status-group");

  if (id) {
    editingUserId = id;
    document.getElementById("user-modal-title").textContent = "Edit User";
    credsGroup.style.display = "none";
    passGroup.style.display = "none";
    statusGroup.style.display = "";
    document.getElementById("usr-role").value = role;
    document.getElementById("usr-active").value = String(isActive);
  } else {
    document.getElementById("user-modal-title").textContent = "Add User";
    credsGroup.style.display = "";
    passGroup.style.display = "";
    statusGroup.style.display = "none";
    document.getElementById("usr-username").value = "";
    document.getElementById("usr-password").value = "";
    document.getElementById("usr-role").value = "viewer";
  }

  document.getElementById("user-modal").classList.remove("hidden");
}

async function saveUser() {
  const err = document.getElementById("user-form-error");
  err.classList.add("hidden");

  try {
    if (editingUserId) {
      const payload = {
        role: document.getElementById("usr-role").value,
        is_active: document.getElementById("usr-active").value === "true",
      };
      await api("PATCH", `/api/users/${editingUserId}`, payload);
    } else {
      const username = document.getElementById("usr-username").value.trim();
      const password = document.getElementById("usr-password").value;
      if (!username || username.length < 3) { showErr(err, "Username must be at least 3 characters."); return; }
      if (!password || password.length < 4) { showErr(err, "Password must be at least 4 characters."); return; }
      const payload = {
        username,
        password,
        role: document.getElementById("usr-role").value,
      };
      await api("POST", "/api/users/", payload);
    }
    closeModal("user-modal");
    loadUsers();
  } catch (e) {
    showErr(err, e.message);
  }
}

async function deleteUser(id) {
  if (!confirm("Delete this user?")) return;
  try {
    await api("DELETE", `/api/users/${id}`);
    loadUsers();
  } catch (e) {
    alert(e.message);
  }
}

// ─── Utilities ────────────────────────────────────────────────────────────────
function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

function showErr(el, msg) {
  el.textContent = msg;
  el.classList.remove("hidden");
}

// Allow Enter key on login
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && document.getElementById("login-page").classList.contains("active")) {
    login();
  }
});

// ─── Boot ─────────────────────────────────────────────────────────────────────
checkSession();