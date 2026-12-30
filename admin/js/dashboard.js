document.addEventListener("DOMContentLoaded", () => {
  const LOCAL_API_BASE = "http://localhost:5000/api";
  const PROD_API_BASE = "https://backend-theta-eight-18.vercel.app/api";

  const isLocalHost =
    window.location.protocol === "file:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  let activeApiBase =
    window.ZSA_API_BASE || (isLocalHost ? LOCAL_API_BASE : PROD_API_BASE);
  let authToken = sessionStorage.getItem("zsa_admin_token");
  let adminEmail = sessionStorage.getItem("zsa_admin_email") || "Administrator";

  if (!authToken) {
    window.location.href = "../index.html";
    return;
  }

  const sidebar = document.getElementById("sidebar");
  const sidebarOverlay = document.getElementById("sidebar-overlay");
  const sidebarToggle = document.getElementById("sidebar-toggle");
  const navItems = document.querySelectorAll(".nav-item");
  const viewSections = document.querySelectorAll(".view-section");
  const pageTitle = document.getElementById("page-title");

  const notifBtn = document.getElementById("notif-btn");
  const notifDropdown = document.getElementById("notif-dropdown");

  const expenseModal = document.getElementById("expense-modal");
  const openExpenseBtn = document.getElementById("open-expense-modal");
  const closeExpenseBtn = document.getElementById("close-expense-modal");
  const cancelExpenseBtn = document.getElementById("cancel-expense-modal");
  const expenseForm = document.getElementById("expense-form");

  const uiToast = document.getElementById("ui-toast");
  let toastTimer = null;

  /* ================= HELPERS ================= */
  const showToast = (message) => {
    if (!uiToast) return;
    uiToast.textContent = message;
    uiToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      uiToast.classList.remove("show");
    }, 3200);
  };

  const escapeHtml = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const formatDate = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const apiFetch = async (path, options = {}) => {
    const requestInit = {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
        ...(options.headers || {}),
      },
    };

    let res;
    try {
      res = await fetch(`${activeApiBase}${path}`, requestInit);
    } catch (err) {
      if (!window.ZSA_API_BASE && activeApiBase === LOCAL_API_BASE) {
        activeApiBase = PROD_API_BASE;
        res = await fetch(`${activeApiBase}${path}`, requestInit);
      } else {
        throw err;
      }
    }

    if (res.status === 401) {
      sessionStorage.removeItem("zsa_admin_token");
      sessionStorage.removeItem("zsa_admin_email");
      window.location.href = "../index.html";
      throw new Error("Session expired");
    }

    const payload = await res.json();
    if (!res.ok || !payload.success) {
      throw new Error(payload.message || "Request failed");
    }
    return payload.data;
  };

  // Update sidebar profile label
  const profileNameEl = document.querySelector(".profile-name");
  const profileRoleEl = document.querySelector(".profile-role");
  if (profileNameEl) profileNameEl.textContent = adminEmail;
  if (profileRoleEl) profileRoleEl.textContent = "Authenticated Admin";

  /* ================= MOBILE SIDEBAR ================= */
  const closeSidebar = () => {
    sidebar?.classList.remove("open");
    sidebarOverlay?.classList.remove("show");
  };

  sidebarToggle?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
    sidebarOverlay?.classList.toggle("show");
  });

  sidebarOverlay?.addEventListener("click", closeSidebar);

  window.addEventListener("resize", () => {
    if (window.innerWidth > 992) closeSidebar();
  });

  /* ================= VIEW NAVIGATION ================= */
  const sectionTitles = {
    overview: "Overview",
    messages: "Contact Messages",
    inventory: "Inventory Records",
    expenses: "Expenses",
    reports: "Reports",
    compliance: "Compliance Documents",
    activity: "Activity Logs",
    settings: "Settings",
  };

  navItems.forEach((item) => {
    item.addEventListener("click", () => {
      const targetKey = item.getAttribute("data-section");
      if (!targetKey) return;

      navItems.forEach((btn) => btn.classList.remove("active"));
      item.classList.add("active");

      viewSections.forEach((sec) => {
        sec.classList.toggle("active", sec.id === `section-${targetKey}`);
      });

      if (pageTitle && sectionTitles[targetKey]) {
        pageTitle.textContent = sectionTitles[targetKey];
      }

      closeSidebar();
    });
  });

  /* ================= NOTIFICATIONS DROPDOWN ================= */
  notifBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = notifDropdown?.classList.toggle("open");
    notifBtn.setAttribute("aria-expanded", String(Boolean(isOpen)));
  });

  document.addEventListener("click", (e) => {
    if (
      notifDropdown?.classList.contains("open") &&
      !notifDropdown.contains(e.target) &&
      e.target !== notifBtn
    ) {
      notifDropdown.classList.remove("open");
      notifBtn?.setAttribute("aria-expanded", "false");
    }
  });

  /* ================= OVERVIEW & STOCK ALERTS ================= */
  const dbStatusText = document.getElementById("db-status-text");
  const stockAlertsList = document.getElementById("stock-alerts-list");
  let isPreviewMode = false;

  const renderStockAlerts = (lowStockItems = [], outOfStockItems = []) => {
    if (!stockAlertsList) return;
    if (lowStockItems.length === 0 && outOfStockItems.length === 0) {
      stockAlertsList.innerHTML = `
        <div class="empty-state compact">
          <i class="fa-solid fa-circle-check"></i>
          <h3>No stock alerts</h3>
          <p>All documented items are currently adequately stocked.</p>
        </div>`;
      return;
    }

    const outRows = outOfStockItems.map(
      (item) => `
      <div class="alert-row alert-row-danger">
        <div>
          <div class="alert-row-title">${escapeHtml(item.record_id)} — ${escapeHtml(
        item.item_name
      )}</div>
          <div class="alert-row-sub">${escapeHtml(item.category)} &bull; Quantity: ${
        item.qty
      }</div>
        </div>
        <span class="inv-badge badge-out">Out of Stock</span>
      </div>`
    );

    const lowRows = lowStockItems.map(
      (item) => `
      <div class="alert-row alert-row-warn">
        <div>
          <div class="alert-row-title">${escapeHtml(item.record_id)} — ${escapeHtml(
        item.item_name
      )}</div>
          <div class="alert-row-sub">${escapeHtml(item.category)} &bull; Remaining: ${
        item.qty
      }</div>
        </div>
        <span class="inv-badge badge-lowstock">Low Stock (${item.qty})</span>
      </div>`
    );

    stockAlertsList.innerHTML = [...outRows, ...lowRows].join("");
  };

  const applyOverviewData = (data, hintText = "Live database count") => {
    const summaryValues = document.querySelectorAll(
      "#section-overview .summary-value"
    );
    if (summaryValues[0]) summaryValues[0].textContent = String(data.totalMessages);
    if (summaryValues[1]) summaryValues[1].textContent = String(data.unreadMessages);
    if (summaryValues[2]) {
      summaryValues[2].textContent = String(data.inventoryRecords);
    }
    if (summaryValues[3]) {
      summaryValues[3].textContent =
        data.recordedExpensesCount > 0
          ? `PKR ${Number(data.recordedExpensesTotal).toLocaleString()}`
          : "0";
    }

    document.querySelectorAll("#section-overview .summary-hint").forEach((h) => {
      h.textContent = hintText;
    });

    renderStockAlerts(data.lowStockItems || [], data.outOfStockItems || []);

    const recentPanel = document.querySelector(
      "#section-overview > .panel:last-of-type"
    );
    if (recentPanel) {
      const target =
        recentPanel.querySelector(".log-list") ||
        recentPanel.querySelector(".empty-state");
      if (data.recentActivity?.length > 0 && target) {
        const listHtml = data.recentActivity
          .map(
            (log) => `
            <div class="log-entry">
              <div class="log-entry-top">
                <span>${escapeHtml(log.action)}</span>
                <span class="log-entry-meta">${escapeHtml(formatDate(log.created_at))}</span>
              </div>
              <div class="log-entry-meta">${escapeHtml(log.module)} &bull; ${escapeHtml(
              log.actor_email
            )}${log.details ? ` &bull; ${escapeHtml(log.details)}` : ""}</div>
            </div>`
          )
          .join("");
        target.outerHTML = `<div class="log-list">${listHtml}</div>`;
      }
    }
  };

  const loadOverview = async () => {
    if (isPreviewMode) return;
    try {
      const data = await apiFetch("/dashboard/overview");
      if (dbStatusText) {
        dbStatusText.textContent =
          "Connected — Live Supabase database & admin authentication active.";
      }
      applyOverviewData(data, "Live database count");
    } catch (err) {
      if (dbStatusText) {
        dbStatusText.textContent = `Database pending: ${err.message}`;
      }
    }
  };

  /* ================= CONTACT MESSAGES & NOTIFICATIONS ================= */
  let allMessages = [];
  let activeMessageFilter = "All";
  let activeModalMessage = null;

  const notifBadge = document.getElementById("notif-badge");
  const navMsgBadge = document.getElementById("nav-msg-badge");
  const notifList = document.getElementById("notif-list");

  const messageModal = document.getElementById("message-modal");
  const closeMessageModalBtn = document.getElementById("close-message-modal");
  const closeMessageModalFooterBtn = document.getElementById(
    "close-message-modal-btn"
  );
  const msgDetailName = document.getElementById("msg-detail-name");
  const msgDetailEmail = document.getElementById("msg-detail-email");
  const msgDetailSubject = document.getElementById("msg-detail-subject");
  const msgDetailDate = document.getElementById("msg-detail-date");
  const msgDetailBody = document.getElementById("msg-detail-body");
  const msgDetailActionBtn = document.getElementById("msg-detail-action-btn");

  const closeMessageModal = () => {
    messageModal?.classList.remove("open");
    messageModal?.setAttribute("aria-hidden", "true");
    activeModalMessage = null;
  };

  const openMessageModal = (msg) => {
    if (!messageModal || !msg) return;
    activeModalMessage = msg;
    if (msgDetailName) msgDetailName.textContent = msg.name;
    if (msgDetailEmail) msgDetailEmail.textContent = msg.email;
    if (msgDetailSubject) msgDetailSubject.textContent = msg.subject;
    if (msgDetailDate) msgDetailDate.textContent = formatDate(msg.created_at);
    if (msgDetailBody) msgDetailBody.textContent = msg.message;
    if (msgDetailActionBtn) {
      msgDetailActionBtn.textContent =
        msg.status === "unread" ? "Mark as Read" : "Archive";
    }
    messageModal.classList.add("open");
    messageModal.setAttribute("aria-hidden", "false");
  };

  closeMessageModalBtn?.addEventListener("click", closeMessageModal);
  closeMessageModalFooterBtn?.addEventListener("click", closeMessageModal);
  messageModal?.addEventListener("click", (e) => {
    if (e.target === messageModal) closeMessageModal();
  });

  msgDetailActionBtn?.addEventListener("click", async () => {
    if (!activeModalMessage) return;
    const nextStatus =
      activeModalMessage.status === "unread" ? "read" : "archived";
    try {
      await apiFetch(`/contact/${activeModalMessage.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      closeMessageModal();
      showToast(`Message marked as ${nextStatus}.`);
      await Promise.all([loadMessages(), loadOverview(), loadActivityLogs()]);
    } catch (err) {
      showToast(err.message);
    }
  });

  const renderNotifications = () => {
    const unread = allMessages.filter((m) => m.status === "unread");
    const count = unread.length;

    if (notifBadge) {
      notifBadge.textContent = String(count);
      notifBadge.hidden = count === 0;
    }
    if (navMsgBadge) {
      navMsgBadge.textContent = String(count);
      navMsgBadge.hidden = count === 0;
    }
    if (!notifList) return;

    if (count === 0) {
      notifList.innerHTML = `
        <div class="notif-empty">
          <i class="fa-regular fa-bell-slash"></i>
          <p>No unread messages.</p>
        </div>`;
      return;
    }

    notifList.innerHTML = unread
      .slice(0, 6)
      .map(
        (m) => `
        <button type="button" class="notif-item" data-notif-id="${escapeHtml(m.id)}">
          <span class="notif-item-title">${escapeHtml(m.name)} sent a message</span>
          <span class="notif-item-sub">${escapeHtml(m.subject)}</span>
        </button>`
      )
      .join("");

    notifList.querySelectorAll("[data-notif-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-notif-id");
        const found = allMessages.find((m) => m.id === id);
        notifDropdown?.classList.remove("open");
        notifBtn?.setAttribute("aria-expanded", "false");
        document.querySelector('[data-section="messages"]')?.click();
        if (found) openMessageModal(found);
      });
    });
  };

  const renderMessages = () => {
    const tbody = document.querySelector("#section-messages tbody");
    if (!tbody) return;

    const filtered = allMessages.filter((msg) => {
      if (activeMessageFilter === "All") return true;
      if (activeMessageFilter === "New") return msg.status === "unread";
      if (activeMessageFilter === "Read") return msg.status === "read";
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="table-empty-cell">
            <div class="empty-state compact">
              <i class="fa-regular fa-envelope"></i>
              <h3>No contact messages yet.</h3>
              <p>Messages submitted via the website contact form will appear here.</p>
            </div>
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (msg) => `
        <tr>
          <td><strong>${escapeHtml(msg.name)}</strong></td>
          <td>${escapeHtml(msg.email)}</td>
          <td>${escapeHtml(formatDate(msg.created_at))}</td>
          <td><span class="inv-badge ${
            msg.status === "unread" ? "badge-pending" : "badge-available"
          }">${escapeHtml(msg.status)}</span></td>
          <td>
            <button type="button" class="table-action-btn" data-view-msg="${escapeHtml(
              msg.id
            )}">
              <i class="fa-regular fa-eye"></i> View
            </button>
            <button type="button" class="table-action-btn" data-toggle-msg="${escapeHtml(
              msg.id
            )}" data-next-status="${msg.status === "unread" ? "read" : "archived"}">
              ${msg.status === "unread" ? "Mark Read" : "Archive"}
            </button>
          </td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("[data-view-msg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-view-msg");
        const found = allMessages.find((m) => m.id === id);
        if (found) openMessageModal(found);
      });
    });

    tbody.querySelectorAll("[data-toggle-msg]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-toggle-msg");
        const nextStatus = btn.getAttribute("data-next-status");
        try {
          await apiFetch(`/contact/${id}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status: nextStatus }),
          });
          showToast(`Message marked as ${nextStatus}.`);
          await Promise.all([loadMessages(), loadOverview(), loadActivityLogs()]);
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  };

  const loadMessages = async () => {
    try {
      allMessages = await apiFetch("/contact");
      renderMessages();
      renderNotifications();
    } catch {
      // Keep empty state
    }
  };

  const filterPills = document.querySelectorAll(".filter-pill");
  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      filterPills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      activeMessageFilter = pill.textContent.trim();
      renderMessages();
    });
  });

  /* ================= INTERNAL INVENTORY RECORDS ================= */
  let inventoryRecords = [];
  let statusHistory = [];
  let inventoryActivity = [];
  let activeInvFilter = "All";

  const inventoryModal = document.getElementById("inventory-modal");
  const inventoryModalTitle = document.getElementById("inventory-modal-title");
  const openInventoryBtn = document.getElementById("open-inventory-modal");
  const closeInventoryBtn = document.getElementById("close-inventory-modal");
  const cancelInventoryBtn = document.getElementById("cancel-inventory-modal");
  const inventoryForm = document.getElementById("inventory-form");
  const invEditIndexInput = document.getElementById("inv-edit-index");

  const invTotalCount = document.getElementById("inv-total-count");
  const invAvailableCount = document.getElementById("inv-available-count");
  const invLowStockCount = document.getElementById("inv-lowstock-count");
  const invAttentionCount = document.getElementById("inv-attention-count");
  const overviewInventoryCount = document.getElementById(
    "overview-inventory-count"
  );

  const inventoryTableBody = document.getElementById("inventory-table-body");
  const inventoryHistoryList = document.getElementById(
    "inventory-history-list"
  );
  const inventoryActivityList = document.getElementById(
    "inventory-activity-list"
  );
  const invFilterPills = document.querySelectorAll(".inv-filter-pill");

  const getStatusClass = (status) => {
    switch (status) {
      case "Available":
        return "badge-available";
      case "Out of Stock":
        return "badge-out";
      case "Pending Verification":
        return "badge-pending";
      default:
        return "badge-archived";
    }
  };

  const openInventoryModal = (editIndex = null) => {
    if (!inventoryModal || !inventoryForm) return;
    if (editIndex !== null && inventoryRecords[editIndex]) {
      const rec = inventoryRecords[editIndex];
      inventoryModalTitle.textContent = "Edit Inventory Record Metadata";
      invEditIndexInput.value = rec.id;
      document.getElementById("inv-record-id").value = rec.record_id;
      document.getElementById("inv-category").value = rec.category;
      document.getElementById("inv-item-name").value = rec.item_name;
      document.getElementById("inv-serial").value = rec.serial;
      document.getElementById("inv-qty").value = rec.qty;
      document.getElementById("inv-status").value = rec.status;
      document.getElementById("inv-notes").value = rec.notes || "";
    } else {
      inventoryModalTitle.textContent = "Add Inventory Record";
      invEditIndexInput.value = "";
      inventoryForm.reset();
      document.getElementById("inv-qty").value = "0";
      document.getElementById("inv-status").value = "Available";
    }
    inventoryModal.classList.add("open");
    inventoryModal.setAttribute("aria-hidden", "false");
  };

  const closeInventoryModal = () => {
    inventoryModal?.classList.remove("open");
    inventoryModal?.setAttribute("aria-hidden", "true");
  };

  const renderInventorySummaries = () => {
    const total = inventoryRecords.length;
    const available = inventoryRecords.filter(
      (r) => r.status === "Available"
    ).length;
    const lowStock = inventoryRecords.filter(
      (r) => r.qty > 0 && r.qty <= 3 && r.status !== "Archived"
    ).length;
    const attention = inventoryRecords.filter(
      (r) => r.status === "Pending Verification" || r.status === "Out of Stock"
    ).length;

    if (invTotalCount) invTotalCount.textContent = String(total);
    if (invAvailableCount) invAvailableCount.textContent = String(available);
    if (invLowStockCount) invLowStockCount.textContent = String(lowStock);
    if (invAttentionCount) invAttentionCount.textContent = String(attention);
    if (overviewInventoryCount) {
      overviewInventoryCount.textContent = String(total);
    }
  };

  const renderInventoryTable = () => {
    if (!inventoryTableBody) return;

    const filtered = inventoryRecords
      .map((rec, idx) => ({ rec, idx }))
      .filter(
        ({ rec }) => activeInvFilter === "All" || rec.status === activeInvFilter
      );

    if (filtered.length === 0) {
      inventoryTableBody.innerHTML = `
        <tr>
          <td colspan="8" class="table-empty-cell">
            <div class="empty-state compact">
              <i class="fa-solid fa-boxes-stacked"></i>
              <h3>${
                inventoryRecords.length === 0
                  ? "No inventory records yet."
                  : `No records with status "${escapeHtml(activeInvFilter)}".`
              }</h3>
              <p>Click "Add Record" to add internal documentation to the database.</p>
            </div>
          </td>
        </tr>`;
      return;
    }

    inventoryTableBody.innerHTML = filtered
      .map(({ rec, idx }) => {
        const isLowStock =
          rec.qty > 0 && rec.qty <= 3 && rec.status !== "Archived";
        const lowStockBadge = isLowStock
          ? `<span class="inv-badge badge-lowstock">Low Stock</span>`
          : "";
        return `
          <tr>
            <td><strong>${escapeHtml(rec.record_id)}</strong></td>
            <td>${escapeHtml(rec.item_name)}</td>
            <td>${escapeHtml(rec.serial)}</td>
            <td>${escapeHtml(rec.category)}</td>
            <td>${rec.qty}${lowStockBadge}</td>
            <td><span class="inv-badge ${getStatusClass(
              rec.status
            )}">${escapeHtml(rec.status)}</span></td>
            <td>${escapeHtml(formatDate(rec.created_at))}</td>
            <td>
              <button type="button" class="table-action-btn" data-edit-inv="${idx}">
                <i class="fa-solid fa-pen"></i> Edit
              </button>
            </td>
          </tr>`;
      })
      .join("");

    inventoryTableBody.querySelectorAll("[data-edit-inv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openInventoryModal(Number(btn.getAttribute("data-edit-inv")));
      });
    });
  };

  const renderStatusHistory = () => {
    if (!inventoryHistoryList) return;
    if (statusHistory.length === 0) {
      inventoryHistoryList.innerHTML = `
        <div class="empty-state compact">
          <i class="fa-solid fa-clock-rotate-left"></i>
          <h3>No status history yet.</h3>
          <p>Status updates will be tracked here.</p>
        </div>`;
      return;
    }

    inventoryHistoryList.innerHTML = statusHistory
      .map(
        (entry) => `
        <div class="log-entry">
          <div class="log-entry-top">
            <span>${escapeHtml(entry.record_id)} — ${escapeHtml(entry.item_name)}</span>
            <span class="inv-badge ${getStatusClass(entry.to_status)}">${escapeHtml(
          entry.to_status
        )}</span>
          </div>
          <div class="log-entry-meta">
            ${
              entry.from_status
                ? `${escapeHtml(entry.from_status)} → ${escapeHtml(entry.to_status)}`
                : `Initial status: ${escapeHtml(entry.to_status)}`
            } &bull; ${escapeHtml(formatDate(entry.created_at))}
          </div>
        </div>`
      )
      .join("");
  };

  const renderInventoryActivity = () => {
    if (!inventoryActivityList) return;
    if (inventoryActivity.length === 0) {
      inventoryActivityList.innerHTML = `
        <div class="empty-state compact">
          <i class="fa-solid fa-user-shield"></i>
          <h3>No administrator activity yet.</h3>
          <p>Record creation and metadata edits will appear here.</p>
        </div>`;
      return;
    }

    inventoryActivityList.innerHTML = inventoryActivity
      .map(
        (log) => `
        <div class="log-entry">
          <div class="log-entry-top">
            <span>${escapeHtml(log.action)}</span>
            <span class="log-entry-meta">${escapeHtml(formatDate(log.created_at))}</span>
          </div>
          <div class="log-entry-meta">
            ${escapeHtml(log.actor_email)} &bull; ${escapeHtml(log.details)}
          </div>
        </div>`
      )
      .join("");
  };

  const loadRecords = async () => {
    try {
      const data = await apiFetch("/records");
      inventoryRecords = data.records || [];
      statusHistory = data.statusHistory || [];
      inventoryActivity = data.activityLogs || [];
      renderInventorySummaries();
      renderInventoryTable();
      renderStatusHistory();
      renderInventoryActivity();
    } catch {
      // Keep empty state
    }
  };

  openInventoryBtn?.addEventListener("click", () => openInventoryModal(null));
  closeInventoryBtn?.addEventListener("click", closeInventoryModal);
  cancelInventoryBtn?.addEventListener("click", closeInventoryModal);
  inventoryModal?.addEventListener("click", (e) => {
    if (e.target === inventoryModal) closeInventoryModal();
  });

  invFilterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      invFilterPills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      activeInvFilter = pill.getAttribute("data-inv-filter") || "All";
      renderInventoryTable();
    });
  });

  inventoryForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      recordId: document.getElementById("inv-record-id").value.trim(),
      category: document.getElementById("inv-category").value,
      itemName: document.getElementById("inv-item-name").value.trim(),
      serial: document.getElementById("inv-serial").value.trim(),
      qty: Math.max(
        0,
        parseInt(document.getElementById("inv-qty").value, 10) || 0
      ),
      status: document.getElementById("inv-status").value,
      notes: document.getElementById("inv-notes").value.trim(),
    };
    const editRecordUuid = invEditIndexInput.value;

    try {
      if (editRecordUuid) {
        await apiFetch(`/records/${editRecordUuid}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        showToast("Inventory record metadata updated.");
      } else {
        await apiFetch("/records", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast("Inventory record saved.");
      }
      closeInventoryModal();
      await Promise.all([loadRecords(), loadOverview(), loadActivityLogs()]);
    } catch (err) {
      showToast(err.message);
    }
  });

  /* ================= EXPENSES ================= */
  const openExpenseModal = () => {
    expenseModal?.classList.add("open");
    expenseModal?.setAttribute("aria-hidden", "false");
  };

  const closeExpenseModal = () => {
    expenseModal?.classList.remove("open");
    expenseModal?.setAttribute("aria-hidden", "true");
  };

  let allExpenses = [];

  const loadExpenses = async () => {
    try {
      const expenses = await apiFetch("/expenses");
      allExpenses = expenses || [];
      const tbody = document.querySelector("#section-expenses tbody");
      if (!tbody) return;

      if (expenses.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="4" class="table-empty-cell">
              <div class="empty-state compact">
                <i class="fa-solid fa-receipt"></i>
                <h3>No expenses recorded yet.</h3>
                <p>Recorded business expenses will appear here.</p>
              </div>
            </td>
          </tr>`;
        return;
      }

      tbody.innerHTML = expenses
        .map(
          (exp) => `
          <tr>
            <td><strong>${escapeHtml(exp.category)}</strong></td>
            <td>${escapeHtml(exp.expense_date)}</td>
            <td>${escapeHtml(exp.description)}</td>
            <td>PKR ${Number(exp.amount).toLocaleString()}</td>
          </tr>`
        )
        .join("");
    } catch {
      // Keep empty state
    }
  };

  openExpenseBtn?.addEventListener("click", openExpenseModal);
  closeExpenseBtn?.addEventListener("click", closeExpenseModal);
  cancelExpenseBtn?.addEventListener("click", closeExpenseModal);

  expenseModal?.addEventListener("click", (e) => {
    if (e.target === expenseModal) closeExpenseModal();
  });

  expenseForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      category: document.getElementById("exp-category").value,
      expenseDate: document.getElementById("exp-date").value,
      description: document.getElementById("exp-desc").value.trim(),
      amount: Number(document.getElementById("exp-amount").value),
    };

    try {
      await apiFetch("/expenses", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      closeExpenseModal();
      expenseForm.reset();
      showToast("Expense recorded.");
      await Promise.all([loadExpenses(), loadOverview(), loadActivityLogs()]);
    } catch (err) {
      showToast(err.message);
    }
  });

  /* ================= REPORTS & ANALYTICS ================= */
  const repMonthSelect = document.getElementById("rep-filter-month");
  const repYearSelect = document.getElementById("rep-filter-year");
  const repYearlySelect = document.getElementById("rep-yearly-select");
  const repStartDateInput = document.getElementById("rep-start-date");
  const repEndDateInput = document.getElementById("rep-end-date");
  const repFilterForm = document.getElementById("report-filter-form");
  const repClearDatesBtn = document.getElementById("rep-clear-dates-btn");
  const repLoadingEl = document.getElementById("rep-loading");
  const repErrorEl = document.getElementById("rep-error");
  const repPdfBtn = document.getElementById("rep-pdf-btn");
  const repCsvBtn = document.getElementById("rep-csv-btn");
  const repPrintBtn = document.getElementById("rep-print-btn");

  let currentReportData = null;
  const chartInstances = {
    expenseBar: null,
    expenseDoughnut: null,
    inventoryStatus: null,
    yearlyTrend: null,
  };

  // Populate year selectors
  (() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    if (repMonthSelect) repMonthSelect.value = String(curMonth);

    [repYearSelect, repYearlySelect].forEach((sel) => {
      if (!sel) return;
      sel.innerHTML = "";
      for (let y = curYear + 1; y >= 2023; y -= 1) {
        const opt = document.createElement("option");
        opt.value = String(y);
        opt.textContent = String(y);
        if (y === curYear) opt.selected = true;
        sel.appendChild(opt);
      }
    });
  })();

  const renderDeltaBadge = (elId, cmp, isCurrency = false) => {
    const el = document.getElementById(elId);
    if (!el || !cmp) return;

    const deltaVal = cmp.delta ?? 0;
    const prefix = deltaVal > 0 ? "+" : "";
    const formattedDelta = isCurrency
      ? `${prefix}PKR ${Number(deltaVal).toLocaleString()}`
      : `${prefix}${deltaVal}`;

    if (cmp.percentChange === null || cmp.percentChange === undefined) {
      el.className = `delta-badge ${deltaVal > 0 ? "up" : "neutral"}`;
      el.textContent =
        deltaVal === 0 ? "No change (0)" : `${formattedDelta} (N/A %)`;
      return;
    }

    const dir = deltaVal > 0 ? "up" : deltaVal < 0 ? "down" : "neutral";
    const arrow = deltaVal > 0 ? "▲" : deltaVal < 0 ? "▼" : "•";
    el.className = `delta-badge ${dir}`;
    el.textContent = `${arrow} ${prefix}${cmp.percentChange}% (${formattedDelta})`;
  };

  const renderCharts = (rep) => {
    if (typeof Chart === "undefined") return;

    const chartTextColor = "#B8C0CA";
    const gridColor = "rgba(197, 164, 109, 0.12)";
    const palette = [
      "#C5A46D",
      "#4F86C6",
      "#6FD18B",
      "#E2A84B",
      "#9B7EDE",
      "#F08A8A",
    ];

    // Destroy previous charts cleanly
    Object.keys(chartInstances).forEach((k) => {
      if (chartInstances[k]) {
        chartInstances[k].destroy();
        chartInstances[k] = null;
      }
    });

    const categories = rep.expenses?.categoryBreakdown || [];
    const barLabels =
      categories.length > 0 ? categories.map((c) => c.category) : ["No Data"];
    const barValues =
      categories.length > 0 ? categories.map((c) => c.total) : [0];

    // 1. Monthly Expense Bar Chart
    const barCanvas = document.getElementById("chart-expense-bar");
    if (barCanvas) {
      chartInstances.expenseBar = new Chart(barCanvas, {
        type: "bar",
        data: {
          labels: barLabels,
          datasets: [
            {
              label: "Expenses (PKR)",
              data: barValues,
              backgroundColor: "rgba(197, 164, 109, 0.75)",
              borderColor: "#C5A46D",
              borderWidth: 1,
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: chartTextColor } },
          },
          scales: {
            x: { ticks: { color: chartTextColor }, grid: { color: gridColor } },
            y: {
              beginAtZero: true,
              ticks: { color: chartTextColor },
              grid: { color: gridColor },
            },
          },
        },
      });
    }

    // 2. Expense Category Doughnut Chart
    const doughnutCanvas = document.getElementById("chart-expense-doughnut");
    if (doughnutCanvas) {
      chartInstances.expenseDoughnut = new Chart(doughnutCanvas, {
        type: "doughnut",
        data: {
          labels: barLabels,
          datasets: [
            {
              data: categories.length > 0 ? barValues : [1],
              backgroundColor:
                categories.length > 0 ? palette : ["rgba(184, 192, 202, 0.18)"],
              borderColor: "#101722",
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: { color: chartTextColor, padding: 14 },
            },
            tooltip: {
              callbacks: {
                label: (ctx) =>
                  categories.length > 0
                    ? `${ctx.label}: PKR ${Number(ctx.raw).toLocaleString()}`
                    : "No expenses recorded",
              },
            },
          },
        },
      });
    }

    // 3. Internal Record Status Distribution
    const invCanvas = document.getElementById("chart-inventory-status");
    if (invCanvas) {
      const inv = rep.inventory || {};
      const invValues = [
        inv.available || 0,
        inv.outOfStock || 0,
        inv.pendingVerification || 0,
        inv.archived || 0,
      ];
      const hasInv = invValues.some((v) => v > 0);

      chartInstances.inventoryStatus = new Chart(invCanvas, {
        type: "doughnut",
        data: {
          labels: [
            "Available",
            "Out of Stock",
            "Pending Verification",
            "Archived",
          ],
          datasets: [
            {
              data: hasInv ? invValues : [1],
              backgroundColor: hasInv
                ? ["#6FD18B", "#F08A8A", "#C5A46D", "#8B95A5"]
                : ["rgba(184, 192, 202, 0.18)"],
              borderColor: "#101722",
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: { color: chartTextColor, padding: 14 },
            },
            tooltip: {
              callbacks: {
                label: (ctx) =>
                  hasInv
                    ? `${ctx.label}: ${ctx.raw} records`
                    : "No inventory records",
              },
            },
          },
        },
      });
    }

    // 4. Yearly Overview Trend Line Chart
    const yearlyCanvas = document.getElementById("chart-yearly-trend");
    if (yearlyCanvas) {
      const months = rep.yearly?.months || [];
      chartInstances.yearlyTrend = new Chart(yearlyCanvas, {
        type: "line",
        data: {
          labels: months.map((m) => m.monthLabel),
          datasets: [
            {
              label: "Expenses (PKR)",
              data: months.map((m) => m.expensesTotal),
              borderColor: "#C5A46D",
              backgroundColor: "rgba(197, 164, 109, 0.15)",
              tension: 0.3,
              fill: true,
              yAxisID: "y",
            },
            {
              label: "Messages",
              data: months.map((m) => m.messagesCount),
              borderColor: "#4F86C6",
              tension: 0.3,
              yAxisID: "y1",
            },
            {
              label: "Records Added",
              data: months.map((m) => m.recordsCount),
              borderColor: "#6FD18B",
              tension: 0.3,
              yAxisID: "y1",
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: { color: chartTextColor, padding: 12 },
            },
          },
          scales: {
            x: { ticks: { color: chartTextColor }, grid: { color: gridColor } },
            y: {
              type: "linear",
              position: "left",
              beginAtZero: true,
              ticks: { color: chartTextColor },
              grid: { color: gridColor },
            },
            y1: {
              type: "linear",
              position: "right",
              beginAtZero: true,
              ticks: { color: chartTextColor, stepSize: 1 },
              grid: { drawOnChartArea: false },
            },
          },
        },
      });
    }
  };

  const applyReportsData = (rep) => {
    currentReportData = rep;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    if (rep.monthLabel) {
      setText(
        "reports-month-label",
        `Reporting Period: ${rep.monthLabel} • Generated ${formatDate(
          rep.period?.generatedAt || new Date().toISOString()
        )}`
      );
    }

    // Month-to-Month Comparison
    const cmpExp = rep.comparison?.expenses || { current: 0, previous: 0, delta: 0 };
    const cmpMsg = rep.comparison?.messages || { current: 0, previous: 0, delta: 0 };
    const cmpRec = rep.comparison?.records || { current: 0, previous: 0, delta: 0 };

    setText(
      "cmp-exp-current",
      `PKR ${Number(cmpExp.current || 0).toLocaleString()}`
    );
    setText(
      "cmp-exp-prev",
      `Prev (${rep.period?.previousMonthLabel || "Last Month"}): PKR ${Number(
        cmpExp.previous || 0
      ).toLocaleString()}`
    );
    renderDeltaBadge("cmp-exp-delta", cmpExp, true);

    setText("cmp-msg-current", cmpMsg.current ?? 0);
    setText("cmp-msg-prev", `Prev: ${cmpMsg.previous ?? 0}`);
    renderDeltaBadge("cmp-msg-delta", cmpMsg, false);

    setText("cmp-rec-current", cmpRec.current ?? 0);
    setText("cmp-rec-prev", `Prev: ${cmpRec.previous ?? 0}`);
    renderDeltaBadge("cmp-rec-delta", cmpRec, false);

    // Module Summaries
    setText("rep-msg-total", rep.inquiries?.total ?? 0);
    setText("rep-msg-unread", rep.inquiries?.unread ?? 0);
    setText("rep-msg-read", rep.inquiries?.read ?? 0);
    setText("rep-msg-archived", rep.inquiries?.archived ?? 0);
    setText("rep-msg-month", `Selected Period: ${rep.inquiries?.thisMonth ?? 0}`);

    setText("rep-inv-total", rep.inventory?.total ?? 0);
    setText("rep-inv-avail", rep.inventory?.available ?? 0);
    setText("rep-inv-low", rep.inventory?.lowStock ?? 0);
    setText("rep-inv-out", rep.inventory?.outOfStock ?? 0);
    setText("rep-inv-archived", rep.inventory?.archived ?? 0);
    setText(
      "rep-inv-month",
      `Added: ${rep.inventory?.thisMonth ?? 0} • Updated: ${
        rep.inventory?.updatedInPeriod ?? 0
      }`
    );

    setText(
      "rep-exp-month",
      `PKR ${Number(rep.expenses?.thisMonthAmount ?? 0).toLocaleString()}`
    );
    setText("rep-exp-month-count", rep.expenses?.thisMonthCount ?? 0);
    setText(
      "rep-exp-total",
      `Overall Total: PKR ${Number(rep.expenses?.totalAmount ?? 0).toLocaleString()}`
    );

    setText("rep-doc-total", rep.documents?.total ?? 0);
    setText("rep-doc-active", rep.documents?.active ?? 0);
    setText("rep-doc-month", `Selected Period: ${rep.documents?.thisMonth ?? 0}`);

    // Yearly Totals Label
    const yTotals = rep.yearly?.totals || {};
    setText(
      "yearly-totals-label",
      `${rep.yearly?.year || ""} Totals — Expenses: PKR ${Number(
        yTotals.expensesTotal || 0
      ).toLocaleString()} • Messages: ${yTotals.messagesCount || 0} • Records: ${
        yTotals.recordsCount || 0
      }`
    );

    // Expense Category Breakdown Table
    const expTbody = document.getElementById("rep-expense-tbody");
    const breakdown = rep.expenses?.categoryBreakdown || [];
    if (expTbody) {
      if (breakdown.length === 0) {
        expTbody.innerHTML = `
          <tr>
            <td colspan="3" class="table-empty-cell">
              <div class="empty-state compact">
                <i class="fa-solid fa-receipt"></i>
                <h3>No expenses in this period</h3>
                <p>Recorded expenses for the selected month or date range will appear here.</p>
              </div>
            </td>
          </tr>`;
      } else {
        expTbody.innerHTML = breakdown
          .map(
            (row) => `
            <tr>
              <td><strong>${escapeHtml(row.category)}</strong></td>
              <td>${row.count}</td>
              <td>PKR ${Number(row.total).toLocaleString()}</td>
            </tr>`
          )
          .join("");
      }
    }

    // Activity History Table
    const actTbody = document.getElementById("rep-activity-tbody");
    const logs = rep.activityLogs || [];
    if (actTbody) {
      if (logs.length === 0) {
        actTbody.innerHTML = `
          <tr>
            <td colspan="5" class="table-empty-cell">
              <div class="empty-state compact">
                <i class="fa-solid fa-clock-rotate-left"></i>
                <h3>No activity logs yet</h3>
                <p>Authorized admin actions will appear here.</p>
              </div>
            </td>
          </tr>`;
      } else {
        actTbody.innerHTML = logs
          .map(
            (log) => `
            <tr>
              <td>${escapeHtml(formatDate(log.created_at))}</td>
              <td>${escapeHtml(log.actor_email)}</td>
              <td>${escapeHtml(log.action)}</td>
              <td>${escapeHtml(log.module)}</td>
              <td>${escapeHtml(log.details || "—")}</td>
            </tr>`
          )
          .join("");
      }
    }

    renderCharts(rep);
  };

  const loadReports = async () => {
    if (isPreviewMode) return;
    if (repErrorEl) repErrorEl.textContent = "";
    if (repLoadingEl) repLoadingEl.hidden = false;

    const params = new URLSearchParams();
    if (repMonthSelect?.value) params.set("month", repMonthSelect.value);
    if (repYearSelect?.value) params.set("year", repYearSelect.value);
    if (repYearlySelect?.value) params.set("yearlyYear", repYearlySelect.value);

    const startVal = repStartDateInput?.value || "";
    const endVal = repEndDateInput?.value || "";
    if (startVal || endVal) {
      if (!startVal || !endVal) {
        if (repLoadingEl) repLoadingEl.hidden = true;
        if (repErrorEl) {
          repErrorEl.textContent =
            "Please select both Start Date and End Date for a custom range.";
        }
        return;
      }
      if (startVal > endVal) {
        if (repLoadingEl) repLoadingEl.hidden = true;
        if (repErrorEl) {
          repErrorEl.textContent = "Start Date cannot be after End Date.";
        }
        return;
      }
      params.set("startDate", startVal);
      params.set("endDate", endVal);
    }

    try {
      const rep = await apiFetch(`/dashboard/reports?${params.toString()}`);
      applyReportsData(rep);
    } catch (err) {
      if (repErrorEl) repErrorEl.textContent = err.message;
    } finally {
      if (repLoadingEl) repLoadingEl.hidden = true;
    }
  };

  repFilterForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    loadReports();
  });

  repYearlySelect?.addEventListener("change", () => {
    loadReports();
  });

  repClearDatesBtn?.addEventListener("click", () => {
    if (repStartDateInput) repStartDateInput.value = "";
    if (repEndDateInput) repEndDateInput.value = "";
    loadReports();
  });

  // PDF Download
  repPdfBtn?.addEventListener("click", () => {
    if (!currentReportData) {
      showToast("No report data loaded yet.");
      return;
    }
    if (!window.jspdf?.jsPDF) {
      showToast("PDF library not loaded. Please check your internet connection.");
      return;
    }

    const rep = currentReportData;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

    // Header
    doc.setFillColor(16, 23, 34);
    doc.rect(0, 0, 210, 32, "F");
    doc.setTextColor(197, 164, 109);
    doc.setFontSize(18);
    doc.text("Zain Sons Arms", 14, 14);
    doc.setTextColor(245, 241, 232);
    doc.setFontSize(11);
    doc.text("Business Analytics & Monthly Report", 14, 21);
    doc.setFontSize(9);
    doc.setTextColor(184, 192, 202);
    doc.text(
      `Period: ${rep.monthLabel || "Current Month"}  |  Generated: ${new Date().toLocaleString()}`,
      14,
      27
    );

    let cursorY = 40;

    // Factual Summary
    doc.setTextColor(20, 20, 20);
    doc.setFontSize(11);
    doc.text("Executive Summary", 14, cursorY);
    cursorY += 5;
    doc.setFontSize(9.5);
    doc.setTextColor(60, 60, 60);
    const summaryText = `During ${rep.monthLabel}, Zain Sons Arms recorded ${
      rep.expenses?.thisMonthCount || 0
    } business expense entries totaling PKR ${Number(
      rep.expenses?.thisMonthAmount || 0
    ).toLocaleString()}, received ${
      rep.inquiries?.thisMonth || 0
    } contact messages, and logged ${
      rep.inventory?.thisMonth || 0
    } internal documentation records.`;
    const wrappedSummary = doc.splitTextToSize(summaryText, 182);
    doc.text(wrappedSummary, 14, cursorY);
    cursorY += wrappedSummary.length * 5 + 4;

    // Summary Table
    doc.autoTable({
      startY: cursorY,
      head: [["Module", "Selected Period", "Overall / Breakdown"]],
      body: [
        [
          "Expenses",
          `PKR ${Number(rep.expenses?.thisMonthAmount || 0).toLocaleString()} (${
            rep.expenses?.thisMonthCount || 0
          } entries)`,
          `Overall Total: PKR ${Number(
            rep.expenses?.totalAmount || 0
          ).toLocaleString()}`,
        ],
        [
          "Contact Messages",
          `${rep.inquiries?.thisMonth || 0} received`,
          `Total: ${rep.inquiries?.total || 0} (Unread: ${
            rep.inquiries?.unread || 0
          }, Read: ${rep.inquiries?.read || 0}, Archived: ${
            rep.inquiries?.archived || 0
          })`,
        ],
        [
          "Internal Records",
          `${rep.inventory?.thisMonth || 0} added, ${
            rep.inventory?.updatedInPeriod || 0
          } updated`,
          `Total: ${rep.inventory?.total || 0} (Available: ${
            rep.inventory?.available || 0
          }, Out of Stock: ${rep.inventory?.outOfStock || 0}, Archived: ${
            rep.inventory?.archived || 0
          })`,
        ],
        [
          "Compliance Docs",
          `${rep.documents?.thisMonth || 0} uploaded`,
          `Total: ${rep.documents?.total || 0} (Active: ${
            rep.documents?.active || 0
          })`,
        ],
      ],
      theme: "grid",
      headStyles: { fillColor: [16, 23, 34], textColor: [197, 164, 109] },
      styles: { fontSize: 8.5 },
    });

    cursorY = doc.lastAutoTable.finalY + 8;

    // Expense Category Breakdown Table
    const categories = rep.expenses?.categoryBreakdown || [];
    doc.autoTable({
      startY: cursorY,
      head: [["Expense Category", "Entries", "Total Amount (PKR)"]],
      body:
        categories.length > 0
          ? categories.map((c) => [
              c.category,
              String(c.count),
              `PKR ${Number(c.total).toLocaleString()}`,
            ])
          : [["No expenses recorded in this period", "0", "PKR 0"]],
      theme: "grid",
      headStyles: { fillColor: [28, 41, 56], textColor: [245, 241, 232] },
      styles: { fontSize: 8.5 },
    });

    // Embed Charts on Page 2 if space is tight
    const barCanvas = document.getElementById("chart-expense-bar");
    const trendCanvas = document.getElementById("chart-yearly-trend");
    if (barCanvas && trendCanvas) {
      doc.addPage();
      doc.setFontSize(12);
      doc.setTextColor(16, 23, 34);
      doc.text("Visual Analytics", 14, 16);
      doc.addImage(barCanvas.toDataURL("image/png"), "PNG", 14, 22, 180, 75);
      doc.addImage(trendCanvas.toDataURL("image/png"), "PNG", 14, 106, 180, 75);
    }

    const safeFilePeriod = (rep.monthLabel || "report")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    doc.save(`zain-sons-arms-report-${safeFilePeriod}.pdf`);
    showToast("PDF report downloaded.");
  });

  // CSV Export
  repCsvBtn?.addEventListener("click", () => {
    if (!currentReportData) {
      showToast("No report data loaded yet.");
      return;
    }

    const rep = currentReportData;
    const csvEscape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

    const rows = [
      ["Zain Sons Arms - Monthly Business Report"],
      ["Reporting Period", rep.monthLabel || ""],
      ["Generated At", new Date().toISOString()],
      [],
      ["SUMMARY METRICS", "Value"],
      ["Period Expenses (PKR)", rep.expenses?.thisMonthAmount ?? 0],
      ["Period Expense Entries", rep.expenses?.thisMonthCount ?? 0],
      ["Period Contact Messages", rep.inquiries?.thisMonth ?? 0],
      ["Total Unread Messages", rep.inquiries?.unread ?? 0],
      ["Period Internal Records Added", rep.inventory?.thisMonth ?? 0],
      ["Total Internal Records", rep.inventory?.total ?? 0],
      [],
      ["EXPENSE CATEGORY BREAKDOWN", "Entries", "Total Amount (PKR)"],
      ...(rep.expenses?.categoryBreakdown || []).map((c) => [
        c.category,
        c.count,
        c.total,
      ]),
      [],
      ["EXPENSE ITEMS IN PERIOD", "Date", "Description", "Amount (PKR)"],
      ...(rep.expenses?.items || []).map((item) => [
        item.category,
        item.expenseDate,
        item.description,
        item.amount,
      ]),
    ];

    const csvContent = rows
      .map((r) => r.map(csvEscape).join(","))
      .join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeFilePeriod = (rep.monthLabel || "report")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    link.href = url;
    link.download = `zain-sons-arms-report-${safeFilePeriod}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("CSV report exported.");
  });

  // Print Report
  repPrintBtn?.addEventListener("click", () => {
    window.print();
  });

  /* ================= COMPLIANCE DOCUMENTS ================= */
  const docModal = document.getElementById("document-modal");
  const openDocBtn = document.getElementById("open-document-modal");
  const closeDocBtn = document.getElementById("close-document-modal");
  const cancelDocBtn = document.getElementById("cancel-document-modal");
  const docForm = document.getElementById("document-form");
  const complianceTableBody = document.getElementById("compliance-table-body");

  const openDocModal = () => {
    docModal?.classList.add("open");
    docModal?.setAttribute("aria-hidden", "false");
  };

  const closeDocModal = () => {
    docModal?.classList.remove("open");
    docModal?.setAttribute("aria-hidden", "true");
  };

  const renderDocumentsTable = (docs = []) => {
    if (!complianceTableBody) return;
    if (docs.length === 0) {
      complianceTableBody.innerHTML = `
        <tr>
          <td colspan="4" class="table-empty-cell">
            <div class="empty-state compact">
              <i class="fa-solid fa-folder-open"></i>
              <h3>No compliance documents uploaded yet.</h3>
              <p>Authorized business compliance records will be listed here.</p>
            </div>
          </td>
        </tr>`;
      return;
    }

    complianceTableBody.innerHTML = docs
      .map(
        (doc) => `
        <tr>
          <td><strong>${escapeHtml(doc.document_name)}</strong></td>
          <td>${escapeHtml(doc.document_category)}</td>
          <td>${escapeHtml(formatDate(doc.uploaded_at))}</td>
          <td><span class="inv-badge ${
            doc.document_status === "Active"
              ? "badge-available"
              : doc.document_status === "Pending Review"
                ? "badge-pending"
                : "badge-archived"
          }">${escapeHtml(doc.document_status)}</span></td>
        </tr>`
      )
      .join("");
  };

  let allDocuments = [];

  const loadDocuments = async () => {
    if (isPreviewMode) return;
    try {
      const docs = await apiFetch("/documents");
      allDocuments = docs || [];
      renderDocumentsTable(allDocuments);
    } catch {
      // Keep empty state
    }
  };

  openDocBtn?.addEventListener("click", openDocModal);
  closeDocBtn?.addEventListener("click", closeDocModal);
  cancelDocBtn?.addEventListener("click", closeDocModal);
  docModal?.addEventListener("click", (e) => {
    if (e.target === docModal) closeDocModal();
  });

  docForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      documentName: document.getElementById("doc-name").value.trim(),
      documentCategory: document.getElementById("doc-category").value,
      documentStatus: document.getElementById("doc-status").value,
      storagePath: document.getElementById("doc-ref").value.trim(),
    };

    try {
      await apiFetch("/documents", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      closeDocModal();
      docForm.reset();
      showToast("Compliance document saved.");
      await Promise.all([
        loadDocuments(),
        loadReports(),
        loadOverview(),
        loadActivityLogs(),
      ]);
    } catch (err) {
      showToast(err.message);
    }
  });

  /* ================= ACTIVITY LOGS ================= */
  const loadActivityLogs = async () => {
    if (isPreviewMode) return;
    try {
      const logs = await apiFetch("/admin/activity");
      const tbody = document.querySelector("#section-activity tbody");
      if (!tbody || logs.length === 0) return;

      tbody.innerHTML = logs
        .map(
          (log) => `
          <tr>
            <td>${escapeHtml(formatDate(log.created_at))}</td>
            <td>${escapeHtml(log.actor_email)}</td>
            <td>${escapeHtml(log.action)}</td>
            <td>${escapeHtml(log.module)}</td>
          </tr>`
        )
        .join("");
    } catch {
      // Keep empty state
    }
  };

  /* ================= SAMPLE PREVIEW MODE TOGGLE ================= */
  const togglePreviewBtn = document.getElementById("toggle-preview-btn");

  const enableSamplePreview = () => {
    isPreviewMode = true;
    togglePreviewBtn?.classList.add("active");
    if (togglePreviewBtn) {
      togglePreviewBtn.innerHTML =
        '<i class="fa-solid fa-rotate-left"></i><span>Exit Sample Preview</span>';
    }
    if (dbStatusText) {
      dbStatusText.textContent =
        "Sample Preview Mode — Showing UI layout preview (not saved to database).";
    }

    const nowIso = new Date().toISOString();
    const sampleRecords = [
      {
        id: "demo-1",
        record_id: "INV-101",
        item_name: "Glock 19 Gen 5",
        serial: "LOT-A901",
        category: "Handguns",
        qty: 8,
        status: "Available",
        created_at: nowIso,
      },
      {
        id: "demo-2",
        record_id: "INV-102",
        item_name: "Tisas PX-9 Carry",
        serial: "LOT-T412",
        category: "Handguns",
        qty: 2,
        status: "Available",
        created_at: nowIso,
      },
      {
        id: "demo-3",
        record_id: "INV-103",
        item_name: "Kral Arms Kr19",
        serial: "LOT-K208",
        category: "Handguns",
        qty: 0,
        status: "Out of Stock",
        created_at: nowIso,
      },
      {
        id: "demo-4",
        record_id: "INV-104",
        item_name: "9x19mm POF Box (50)",
        serial: "LOT-AM55",
        category: "Ammunition",
        qty: 3,
        status: "Pending Verification",
        created_at: nowIso,
      },
    ];

    allMessages = [
      {
        id: "msg-demo-1",
        name: "Tariq Mehmood",
        email: "tariq@example.com",
        subject: "Documentation Inquiry",
        message: "Assalam-o-Alaikum, what documents are required for verification?",
        status: "unread",
        created_at: nowIso,
      },
      {
        id: "msg-demo-2",
        name: "Bilal Khan",
        email: "bilal@example.com",
        subject: "Showroom Timings",
        message: "Is the Peshawar showroom open on Saturday afternoon?",
        status: "read",
        created_at: nowIso,
      },
    ];

    inventoryRecords = sampleRecords;
    statusHistory = [
      {
        record_id: "INV-103",
        item_name: "Kral Arms Kr19",
        from_status: "Available",
        to_status: "Out of Stock",
        created_at: nowIso,
      },
      {
        record_id: "INV-102",
        item_name: "Tisas PX-9 Carry",
        from_status: null,
        to_status: "Available",
        created_at: nowIso,
      },
    ];
    inventoryActivity = [
      {
        action: "Updated status (INV-103)",
        actor_email: adminEmail,
        details: "Marked Out of Stock (Sample Preview)",
        created_at: nowIso,
      },
    ];

    applyOverviewData(
      {
        totalMessages: 2,
        unreadMessages: 1,
        inventoryRecords: 4,
        recordedExpensesCount: 2,
        recordedExpensesTotal: 42500,
        lowStockItems: sampleRecords.filter((r) => r.qty > 0 && r.qty <= 3),
        outOfStockItems: sampleRecords.filter((r) => r.qty === 0),
        recentActivity: inventoryActivity.map((a) => ({
          ...a,
          module: "Inventory Records",
        })),
      },
      "Sample preview (not real data)"
    );

    applyReportsData({
      monthLabel: "Current Month (Sample Preview)",
      inquiries: { total: 2, unread: 1, read: 1, thisMonth: 2 },
      inventory: {
        total: 4,
        available: 2,
        lowStock: 2,
        outOfStock: 1,
        thisMonth: 4,
      },
      expenses: { count: 2, totalAmount: 42500, thisMonthCount: 2, thisMonthAmount: 42500 },
      documents: { total: 2, active: 2, thisMonth: 2 },
    });

    renderMessages();
    renderNotifications();
    renderInventorySummaries();
    renderInventoryTable();
    renderStatusHistory();
    renderInventoryActivity();
    renderDocumentsTable([
      {
        document_name: "Annual Showroom Inspection Record",
        document_category: "Inspection",
        uploaded_at: nowIso,
        document_status: "Active",
      },
      {
        document_name: "Import Documentation Filing",
        document_category: "Tax & Import",
        uploaded_at: nowIso,
        document_status: "Active",
      },
    ]);

    showToast("Sample preview loaded (UI only).");
  };

  togglePreviewBtn?.addEventListener("click", async () => {
    if (!isPreviewMode) {
      enableSamplePreview();
    } else {
      isPreviewMode = false;
      togglePreviewBtn.classList.remove("active");
      togglePreviewBtn.innerHTML =
        '<i class="fa-solid fa-eye"></i><span>Preview Sample Data</span>';
      allMessages = [];
      inventoryRecords = [];
      statusHistory = [];
      inventoryActivity = [];
      renderMessages();
      renderNotifications();
      renderInventorySummaries();
      renderInventoryTable();
      renderStatusHistory();
      renderInventoryActivity();
      renderDocumentsTable([]);
      await Promise.all([
        loadOverview(),
        loadMessages(),
        loadRecords(),
        loadExpenses(),
        loadReports(),
        loadDocuments(),
        loadActivityLogs(),
      ]);
      showToast("Returned to live database mode.");
    }
  });

  /* ================= GLOBAL DASHBOARD SEARCH ================= */
  const dashboardSearchInput = document.getElementById("dashboard-search");
  const searchDropdown = document.getElementById("search-dropdown");

  const filterVisibleTableRows = (query) => {
    const q = query.toLowerCase();
    document.querySelectorAll(".view-section .data-table tbody").forEach((tbody) => {
      const rows = tbody.querySelectorAll("tr");
      rows.forEach((row) => {
        if (row.querySelector(".table-empty-cell")) return;
        const text = (row.textContent || "").toLowerCase();
        row.style.display = !q || text.includes(q) ? "" : "none";
      });
    });
  };

  const renderGlobalSearchResults = (query) => {
    if (!searchDropdown) return;
    const q = query.trim().toLowerCase();
    if (!q) {
      searchDropdown.hidden = true;
      searchDropdown.innerHTML = "";
      return;
    }

    const matches = [];

    inventoryRecords.forEach((rec, idx) => {
      const hay = `${rec.record_id} ${rec.item_name} ${rec.serial} ${rec.category} ${rec.status}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          title: `${rec.record_id} — ${rec.item_name}`,
          meta: `Inventory • ${rec.category} • ${rec.status}`,
          section: "inventory",
          onSelect: () => openInventoryModal(idx),
        });
      }
    });

    allMessages.forEach((msg) => {
      const hay = `${msg.name} ${msg.email} ${msg.subject} ${msg.message}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          title: `${msg.name} — ${msg.subject}`,
          meta: `Message • ${msg.email} • ${msg.status}`,
          section: "messages",
          onSelect: () => openMessageModal(msg),
        });
      }
    });

    allExpenses.forEach((exp) => {
      const hay = `${exp.category} ${exp.description} ${exp.expense_date}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          title: `${exp.category} — PKR ${Number(exp.amount || 0).toLocaleString()}`,
          meta: `Expense • ${exp.expense_date} • ${exp.description}`,
          section: "expenses",
        });
      }
    });

    allDocuments.forEach((doc) => {
      const hay = `${doc.document_name} ${doc.document_category} ${doc.document_status}`.toLowerCase();
      if (hay.includes(q)) {
        matches.push({
          title: doc.document_name,
          meta: `Document • ${doc.document_category} • ${doc.document_status}`,
          section: "compliance",
        });
      }
    });

    if (matches.length === 0) {
      searchDropdown.innerHTML =
        '<div class="search-empty">No matching records found.</div>';
      searchDropdown.hidden = false;
      return;
    }

    searchDropdown.innerHTML = matches
      .slice(0, 8)
      .map(
        (m, idx) => `
        <button type="button" class="search-result-item" data-search-idx="${idx}">
          <span class="search-result-title">${escapeHtml(m.title)}</span>
          <span class="search-result-meta">${escapeHtml(m.meta)}</span>
        </button>`
      )
      .join("");
    searchDropdown.hidden = false;

    searchDropdown.querySelectorAll("[data-search-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = matches[Number(btn.getAttribute("data-search-idx"))];
        if (!item) return;
        searchDropdown.hidden = true;
        document.querySelector(`[data-section="${item.section}"]`)?.click();
        if (typeof item.onSelect === "function") {
          item.onSelect();
        }
      });
    });
  };

  dashboardSearchInput?.addEventListener("input", (e) => {
    const val = e.target.value || "";
    filterVisibleTableRows(val);
    renderGlobalSearchResults(val);
  });

  dashboardSearchInput?.addEventListener("focus", (e) => {
    const val = e.target.value || "";
    if (val.trim()) renderGlobalSearchResults(val);
  });

  document.addEventListener("click", (e) => {
    if (
      searchDropdown &&
      !searchDropdown.hidden &&
      !e.target.closest(".header-search")
    ) {
      searchDropdown.hidden = true;
    }
  });

  /* ================= ESCAPE KEY & LOGOUT ================= */
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeExpenseModal();
      closeInventoryModal();
      closeMessageModal();
      closeDocModal();
      notifDropdown?.classList.remove("open");
      if (searchDropdown) searchDropdown.hidden = true;
    }
  });

  const logoutBtn = document.getElementById("logout-btn");
  logoutBtn?.addEventListener("click", () => {
    sessionStorage.removeItem("zsa_admin_token");
    sessionStorage.removeItem("zsa_admin_email");
    window.location.href = "../index.html";
  });

  document.querySelectorAll("[data-ui-notice]").forEach((btn) => {
    if (btn.id === "logout-btn") return;
    btn.addEventListener("click", () => {
      const msg = btn.getAttribute("data-ui-notice");
      if (msg) showToast(msg);
    });
  });

  document.querySelectorAll("[data-ui-form]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      showToast("Settings endpoint will be enabled in a future update.");
    });
  });

  /* ================= SECURITY SETTINGS (EMAIL & PASSWORD) ================= */
  const secCurrentEmailInput = document.getElementById("sec-current-email");
  const settingEmailInput = document.getElementById("setting-email");
  const refreshEmailBtn = document.getElementById("refresh-email-btn");

  const changeEmailForm = document.getElementById("change-email-form");
  const emailChangeStatus = document.getElementById("email-change-status");
  const emailSubmitBtn = document.getElementById("email-submit-btn");

  const changePasswordForm = document.getElementById("change-password-form");
  const passwordChangeStatus = document.getElementById("password-change-status");
  const passwordSubmitBtn = document.getElementById("password-submit-btn");

  const setSecurityStatus = (el, type, message) => {
    if (!el) return;
    el.className = `security-status ${type}`;
    el.textContent = message;
  };

  const updateDisplayedAdminEmail = (email) => {
    if (!email) return;
    adminEmail = email;
    sessionStorage.setItem("zsa_admin_email", email);
    if (profileNameEl) profileNameEl.textContent = email;
    if (secCurrentEmailInput) secCurrentEmailInput.value = email;
    if (settingEmailInput) settingEmailInput.value = email;
  };

  updateDisplayedAdminEmail(adminEmail);

  const syncAdminIdentity = async (showFeedback = false) => {
    try {
      const profile = await apiFetch("/admin/me");
      if (profile?.email) {
        updateDisplayedAdminEmail(profile.email);
        if (showFeedback) {
          setSecurityStatus(
            emailChangeStatus,
            "success",
            `Session refreshed. Current admin email: ${profile.email}`
          );
          showToast("Admin session refreshed.");
        }
      }
    } catch (err) {
      if (showFeedback) {
        setSecurityStatus(emailChangeStatus, "error", err.message);
      }
    }
  };

  refreshEmailBtn?.addEventListener("click", () => {
    syncAdminIdentity(true);
  });

  changeEmailForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const newEmailInput = document.getElementById("sec-new-email");
    const passwordInput = document.getElementById("sec-email-password");
    const newEmail = newEmailInput?.value.trim().toLowerCase() || "";
    const currentPassword = passwordInput?.value || "";

    if (!newEmail || !currentPassword) {
      setSecurityStatus(
        emailChangeStatus,
        "error",
        "Please enter both the new email address and your current password."
      );
      return;
    }

    if (emailSubmitBtn) emailSubmitBtn.disabled = true;
    setSecurityStatus(emailChangeStatus, "pending", "Verifying and updating email...");

    try {
      const result = await apiFetch("/admin/email", {
        method: "PATCH",
        body: JSON.stringify({ newEmail, currentPassword }),
      });

      if (passwordInput) passwordInput.value = "";

      if (result.confirmationRequired) {
        setSecurityStatus(
          emailChangeStatus,
          "pending",
          `Confirmation email sent for ${
            result.pendingEmail || newEmail
          }. Please click the confirmation link in your inbox, then click "Refresh Session" or sign in again.`
        );
        showToast("Email confirmation required — check your inbox.");
      } else {
        updateDisplayedAdminEmail(result.email || newEmail);
        if (newEmailInput) newEmailInput.value = "";
        setSecurityStatus(
          emailChangeStatus,
          "success",
          `Admin email updated to ${result.email || newEmail}.`
        );
        showToast("Admin email updated.");
      }

      loadActivityLogs();
    } catch (err) {
      if (passwordInput) passwordInput.value = "";
      setSecurityStatus(emailChangeStatus, "error", err.message);
    } finally {
      if (emailSubmitBtn) emailSubmitBtn.disabled = false;
    }
  });

  changePasswordForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const currentPassword = document.getElementById("sec-current")?.value || "";
    const newPassword = document.getElementById("sec-new")?.value || "";
    const confirmPassword = document.getElementById("sec-confirm")?.value || "";

    if (newPassword.length < 8) {
      setSecurityStatus(
        passwordChangeStatus,
        "error",
        "New password must be at least 8 characters long."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setSecurityStatus(
        passwordChangeStatus,
        "error",
        "New password and confirmation do not match."
      );
      return;
    }

    if (passwordSubmitBtn) passwordSubmitBtn.disabled = true;
    setSecurityStatus(passwordChangeStatus, "pending", "Updating password...");

    try {
      const result = await apiFetch("/admin/password", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      if (result?.accessToken) {
        authToken = result.accessToken;
        sessionStorage.setItem("zsa_admin_token", result.accessToken);
      }

      changePasswordForm.reset();
      setSecurityStatus(
        passwordChangeStatus,
        "success",
        "Password updated successfully."
      );
      showToast("Admin password updated.");
      loadActivityLogs();
    } catch (err) {
      setSecurityStatus(passwordChangeStatus, "error", err.message);
    } finally {
      if (passwordSubmitBtn) passwordSubmitBtn.disabled = false;
    }
  });

  /* ================= INITIAL DATA LOAD ================= */
  Promise.all([
    syncAdminIdentity(false),
    loadOverview(),
    loadMessages(),
    loadRecords(),
    loadExpenses(),
    loadReports(),
    loadDocuments(),
    loadActivityLogs(),
  ]);

  // Refresh notifications, overview, and reports every 30 seconds
  setInterval(() => {
    if (!isPreviewMode) {
      loadMessages();
      loadOverview();
      loadReports();
    }
  }, 30000);
});
