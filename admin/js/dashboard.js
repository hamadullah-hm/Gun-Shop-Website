document.addEventListener("DOMContentLoaded", () => {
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

  /* ================= UI NOTICE TOAST ================= */
  const showToast = (message) => {
    if (!uiToast) return;
    uiToast.textContent = message;
    uiToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      uiToast.classList.remove("show");
    }, 3000);
  };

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
    if (window.innerWidth > 992) {
      closeSidebar();
    }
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

  /* ================= MESSAGE FILTER PILLS (UI ONLY) ================= */
  const filterPills = document.querySelectorAll(".filter-pill");
  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      filterPills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
    });
  });

  /* ================= ADD EXPENSE MODAL (UI ONLY) ================= */
  const openExpenseModal = () => {
    expenseModal?.classList.add("open");
    expenseModal?.setAttribute("aria-hidden", "false");
  };

  const closeExpenseModal = () => {
    expenseModal?.classList.remove("open");
    expenseModal?.setAttribute("aria-hidden", "true");
  };

  openExpenseBtn?.addEventListener("click", openExpenseModal);
  closeExpenseBtn?.addEventListener("click", closeExpenseModal);
  cancelExpenseBtn?.addEventListener("click", closeExpenseModal);

  expenseModal?.addEventListener("click", (e) => {
    if (e.target === expenseModal) {
      closeExpenseModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeExpenseModal();
      closeInventoryModal();
      notifDropdown?.classList.remove("open");
    }
  });

  expenseForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    closeExpenseModal();
    expenseForm.reset();
    showToast("Database connection pending — expense was not saved.");
  });

  /* ================= INTERNAL INVENTORY RECORDS (UI PREVIEW) ================= */
  const inventoryRecords = [];
  const statusHistory = [];
  const inventoryActivity = [];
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

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const getStatusClass = (status) => {
    switch (status) {
      case "Available":
        return "badge-available";
      case "Out of Stock":
        return "badge-out";
      case "Pending Verification":
        return "badge-pending";
      case "Archived":
        return "badge-archived";
      default:
        return "badge-archived";
    }
  };

  const formatTimestamp = () => {
    const now = new Date();
    return now.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const openInventoryModal = (editIndex = null) => {
    if (!inventoryModal || !inventoryForm) return;
    if (editIndex !== null && inventoryRecords[editIndex]) {
      const rec = inventoryRecords[editIndex];
      inventoryModalTitle.textContent = "Edit Inventory Record Metadata";
      invEditIndexInput.value = String(editIndex);
      document.getElementById("inv-record-id").value = rec.recordId;
      document.getElementById("inv-category").value = rec.category;
      document.getElementById("inv-item-name").value = rec.itemName;
      document.getElementById("inv-serial").value = rec.serial;
      document.getElementById("inv-qty").value = rec.qty;
      document.getElementById("inv-status").value = rec.status;
      document.getElementById("inv-notes").value = rec.notes;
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
      (r) =>
        r.status === "Pending Verification" || r.status === "Out of Stock"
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
              <p>Click "Add Record" to preview internal documentation or connect the backend database in the next phase.</p>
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
            <td><strong>${escapeHtml(rec.recordId)}</strong></td>
            <td>${escapeHtml(rec.itemName)}</td>
            <td>${escapeHtml(rec.serial)}</td>
            <td>${escapeHtml(rec.category)}</td>
            <td>${rec.qty}${lowStockBadge}</td>
            <td><span class="inv-badge ${getStatusClass(
              rec.status
            )}">${escapeHtml(rec.status)}</span></td>
            <td>${escapeHtml(rec.dateLogged)}</td>
            <td>
              <button type="button" class="table-action-btn" data-edit-inv="${idx}">
                <i class="fa-solid fa-pen"></i> Edit
              </button>
            </td>
          </tr>`;
      })
      .join("");

    inventoryTableBody
      .querySelectorAll("[data-edit-inv]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          const index = Number(btn.getAttribute("data-edit-inv"));
          openInventoryModal(index);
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
          <p>Status updates (Available, Out of Stock, Pending Verification, Archived) will be tracked here.</p>
        </div>`;
      return;
    }

    inventoryHistoryList.innerHTML = statusHistory
      .map(
        (entry) => `
        <div class="log-entry">
          <div class="log-entry-top">
            <span>${escapeHtml(entry.recordId)} — ${escapeHtml(entry.itemName)}</span>
            <span class="inv-badge ${getStatusClass(entry.toStatus)}">${escapeHtml(
              entry.toStatus
            )}</span>
          </div>
          <div class="log-entry-meta">
            ${
              entry.fromStatus
                ? `${escapeHtml(entry.fromStatus)} → ${escapeHtml(entry.toStatus)}`
                : `Initial status: ${escapeHtml(entry.toStatus)}`
            } &bull; ${escapeHtml(entry.timestamp)}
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
            <span class="log-entry-meta">${escapeHtml(log.timestamp)}</span>
          </div>
          <div class="log-entry-meta">
            Administrator &bull; ${escapeHtml(log.details)}
          </div>
        </div>`
      )
      .join("");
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

  inventoryForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const recordId = document.getElementById("inv-record-id").value.trim();
    const category = document.getElementById("inv-category").value;
    const itemName = document.getElementById("inv-item-name").value.trim();
    const serial = document.getElementById("inv-serial").value.trim();
    const qty = Math.max(
      0,
      parseInt(document.getElementById("inv-qty").value, 10) || 0
    );
    const status = document.getElementById("inv-status").value;
    const notes = document.getElementById("inv-notes").value.trim();
    const editIdx = invEditIndexInput.value;
    const timestamp = formatTimestamp();

    if (editIdx !== "" && inventoryRecords[Number(editIdx)]) {
      const idx = Number(editIdx);
      const prev = inventoryRecords[idx];
      const prevStatus = prev.status;

      inventoryRecords[idx] = {
        ...prev,
        recordId,
        category,
        itemName,
        serial,
        qty,
        status,
        notes,
      };

      if (prevStatus !== status) {
        statusHistory.unshift({
          recordId,
          itemName,
          fromStatus: prevStatus,
          toStatus: status,
          timestamp,
        });
      }

      inventoryActivity.unshift({
        action: `Updated metadata (${recordId})`,
        details: `${itemName} • Qty: ${qty} • Status: ${status}`,
        timestamp,
      });

      showToast("Record metadata updated (UI preview — not saved to DB).");
    } else {
      inventoryRecords.unshift({
        recordId,
        category,
        itemName,
        serial,
        qty,
        status,
        notes,
        dateLogged: timestamp,
      });

      statusHistory.unshift({
        recordId,
        itemName,
        fromStatus: null,
        toStatus: status,
        timestamp,
      });

      inventoryActivity.unshift({
        action: `Added record (${recordId})`,
        details: `${itemName} (${category}) • Qty: ${qty}`,
        timestamp,
      });

      showToast("Inventory record added (UI preview — not saved to DB).");
    }

    closeInventoryModal();
    renderInventorySummaries();
    renderInventoryTable();
    renderStatusHistory();
    renderInventoryActivity();
  });

  /* ================= LOGOUT (UI REDIRECT TO PUBLIC SITE) ================= */
  const logoutBtn = document.getElementById("logout-btn");
  logoutBtn?.addEventListener("click", () => {
    window.location.href = "../index.html";
  });

  /* ================= UI-ONLY ACTION NOTICES ================= */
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
      showToast("Backend integration pending — settings were not saved.");
    });
  });
});
