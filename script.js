// ==========================================
// AQUABILL - SHARED DATA AND FUNCTIONS
// ==========================================

const MINIMUM_CHARGE = 100;
const FIRST_TIER_LIMIT = 10;
const SECOND_TIER_LIMIT = 20;
const FIRST_TIER_RATE = 15;
const SECOND_TIER_RATE = 20;

function loadData(key) {
    try {
        const savedData = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(savedData) ? savedData : [];
    } catch (error) {
        console.error("Unable to load saved data:", error);
        return [];
    }
}

function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function getBills() {
    return loadData("aquaBills");
}

function getTransactions() {
    return loadData("aquaTransactions");
}

function formatMoney(amount) {
    return Number(amount || 0).toLocaleString("en-PH", {
        style: "currency",
        currency: "PHP"
    });
}

function formatDate(dateString) {
    if (!dateString) return "Not provided";

    const date = new Date(dateString + "T00:00:00");

    if (Number.isNaN(date.getTime())) return dateString;

    return date.toLocaleDateString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

function formatMonth(monthString) {
    if (!monthString) return "Not provided";

    const date = new Date(monthString + "-01T00:00:00");

    if (Number.isNaN(date.getTime())) return monthString;

    return date.toLocaleDateString("en-PH", {
        year: "numeric",
        month: "long"
    });
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function(character) {
        const replacements = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return replacements[character];
    });
}

function calculateBill(consumption) {
    const tier1Units = Math.max(
        0,
        Math.min(consumption, SECOND_TIER_LIMIT) - FIRST_TIER_LIMIT
    );

    const tier2Units = Math.max(
        0,
        consumption - SECOND_TIER_LIMIT
    );

    const tier1Charge = tier1Units * FIRST_TIER_RATE;
    const tier2Charge = tier2Units * SECOND_TIER_RATE;

    return {
        minimumCharge: MINIMUM_CHARGE,
        tier1Charge: tier1Charge,
        tier2Charge: tier2Charge,
        totalBill: MINIMUM_CHARGE + tier1Charge + tier2Charge
    };
}

function getBalance(bill) {
    return Math.max(0, Number(bill.totalBill) - Number(bill.paidAmount || 0));
}

function getBillStatus(bill) {
    const balance = getBalance(bill);

    if (balance <= 0) {
        return "Paid";
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const due = new Date(bill.dueDate + "T00:00:00");

    if (!Number.isNaN(due.getTime()) && due < today) {
        return "Overdue";
    }

    if (Number(bill.paidAmount || 0) > 0) {
        return "Partially Paid";
    }

    const daysUntilDue = Math.ceil((due - today) / (1000 * 60 * 60 * 24));

    if (!Number.isNaN(due.getTime()) && daysUntilDue >= 0 && daysUntilDue <= 3) {
        return "Due Soon";
    }

    return "Unpaid";
}

function statusClass(status) {
    if (status === "Paid") return "status-paid";
    if (status === "Overdue") return "status-overdue";
    if (status === "Partially Paid") return "status-partial";
    if (status === "Due Soon") return "status-due";
    return "status-unpaid";
}

function statusBadge(status) {
    return `<span class="status-badge ${statusClass(status)}">${escapeHTML(status)}</span>`;
}

// ==========================================
// DASHBOARD PAGE
// ==========================================

function initializeDashboard() {
    const bills = getBills();
    const transactions = getTransactions();

    const paidBills = bills.filter(bill => getBillStatus(bill) === "Paid");
    const overdueBills = bills.filter(bill => getBillStatus(bill) === "Overdue");
    const unpaidBills = bills.filter(bill => {
        const status = getBillStatus(bill);
        return status !== "Paid" && status !== "Overdue";
    });

    document.getElementById("dashboardTotalBills").textContent = bills.length;
    document.getElementById("dashboardPaidBills").textContent = paidBills.length;
    document.getElementById("dashboardUnpaidBills").textContent = unpaidBills.length;
    document.getElementById("dashboardOverdueBills").textContent = overdueBills.length;

    const billsTable = document.getElementById("dashboardBillsTable");

    const recentBills = [...bills]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5);

    if (recentBills.length === 0) {
        billsTable.innerHTML = `<tr><td colspan="5" class="empty-cell">No bills yet. Calculate your first bill.</td></tr>`;
    } else {
        billsTable.innerHTML = recentBills.map(bill => {
            const status = getBillStatus(bill);

            return `
                <tr>
                    <td>${escapeHTML(bill.customerName)}</td>
                    <td>${escapeHTML(formatMonth(bill.billingMonth))}</td>
                    <td>${formatMoney(bill.totalBill)}</td>
                    <td>${escapeHTML(formatDate(bill.dueDate))}</td>
                    <td>${statusBadge(status)}</td>
                </tr>
            `;
        }).join("");
    }

    const transactionsTable = document.getElementById("dashboardTransactionsTable");

    const recentTransactions = [...transactions]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5);

    if (recentTransactions.length === 0) {
        transactionsTable.innerHTML = `<tr><td colspan="5" class="empty-cell">No payment transactions yet.</td></tr>`;
    } else {
        transactionsTable.innerHTML = recentTransactions.map(transaction => `
            <tr>
                <td>${escapeHTML(transaction.id)}</td>
                <td>${escapeHTML(transaction.customerName)}</td>
                <td>${formatMoney(transaction.amount)}</td>
                <td>${escapeHTML(transaction.paymentMethod)}</td>
                <td>${escapeHTML(formatDate(transaction.paymentDate))}</td>
            </tr>
        `).join("");
    }
}

// ==========================================
// CALCULATOR PAGE
// ==========================================

let currentBillId = null;

function initializeCalculator() {
    const billForm = document.getElementById("billForm");
    const paymentForm = document.getElementById("paymentForm");
    const resetBtn = document.getElementById("resetBtn");
    const printBtn = document.getElementById("printBtn");

    const result = document.getElementById("result");
    const message = document.getElementById("message");
    const paymentMessage = document.getElementById("paymentMessage");

    const paymentDateInput = document.getElementById("paymentDate");

    paymentDateInput.value = getTodayString();

    billForm.addEventListener("submit", function(event) {
        event.preventDefault();

        message.textContent = "";
        paymentMessage.textContent = "";

        const customerName = document.getElementById("customerName").value.trim();
        const billingMonth = document.getElementById("billingMonth").value;
        const dueDate = document.getElementById("dueDate").value;

        const previousInput = document.getElementById("previousReading").value;
        const currentInput = document.getElementById("currentReading").value;

        if (!customerName || !billingMonth || !dueDate || previousInput === "" || currentInput === "") {
            message.textContent = "Please complete all required fields.";
            return;
        }

        const previousReading = Number(previousInput);
        const currentReading = Number(currentInput);

        if (!Number.isFinite(previousReading) || !Number.isFinite(currentReading)) {
            message.textContent = "Please enter valid meter readings.";
            return;
        }

        if (previousReading < 0 || currentReading < 0) {
            message.textContent = "Meter readings cannot be negative.";
            return;
        }

        if (currentReading < previousReading) {
            message.textContent = "Current reading must be higher than or equal to previous reading.";
            return;
        }

        const consumption = currentReading - previousReading;
        const billDetails = calculateBill(consumption);

        const bill = {
            id: "BILL-" + Date.now(),
            customerName: customerName,
            billingMonth: billingMonth,
            previousReading: previousReading,
            currentReading: currentReading,
            consumption: consumption,
            dueDate: dueDate,
            minimumCharge: billDetails.minimumCharge,
            tier1Charge: billDetails.tier1Charge,
            tier2Charge: billDetails.tier2Charge,
            totalBill: billDetails.totalBill,
            paidAmount: 0,
            createdAt: Date.now()
        };

        const bills = getBills();
        bills.push(bill);
        saveData("aquaBills", bills);

        currentBillId = bill.id;
        localStorage.setItem("aquaCurrentBillId", currentBillId);

        displayBill(bill);
        result.classList.remove("hidden");

        billForm.reset();
        paymentDateInput.value = getTodayString();
    });

    paymentForm.addEventListener("submit", function(event) {
        event.preventDefault();

        paymentMessage.textContent = "";

        if (!currentBillId) {
            paymentMessage.textContent = "Please calculate a bill first.";
            return;
        }

        const amount = Number(document.getElementById("paymentAmount").value);
        const paymentMethod = document.getElementById("paymentMethod").value;
        const paymentDate = paymentDateInput.value;

        if (!Number.isFinite(amount) || amount <= 0) {
            paymentMessage.textContent = "Enter a valid payment amount greater than zero.";
            return;
        }

        if (!paymentMethod || !paymentDate) {
            paymentMessage.textContent = "Please select a payment method and date.";
            return;
        }

        const bills = getBills();
        const billIndex = bills.findIndex(bill => bill.id === currentBillId);

        if (billIndex === -1) {
            paymentMessage.textContent = "The selected bill could not be found.";
            return;
        }

        const bill = bills[billIndex];
        const balance = getBalance(bill);

        if (balance <= 0) {
            paymentMessage.textContent = "This bill has already been fully paid.";
            return;
        }

        if (amount > balance + 0.000001) {
            paymentMessage.textContent = "Payment cannot be greater than the remaining balance of " + formatMoney(balance) + ".";
            return;
        }

        bill.paidAmount = Number(bill.paidAmount || 0) + amount;
        bills[billIndex] = bill;

        saveData("aquaBills", bills);

        const transaction = {
            id: "TXN-" + Date.now(),
            billId: bill.id,
            customerName: bill.customerName,
            amount: amount,
            paymentMethod: paymentMethod,
            paymentDate: paymentDate,
            createdAt: Date.now()
        };

        const transactions = getTransactions();
        transactions.push(transaction);
        saveData("aquaTransactions", transactions);

        document.getElementById("paymentAmount").value = "";
        document.getElementById("paymentMethod").value = "";
        paymentDateInput.value = getTodayString();

        paymentMessage.style.color = "#218653";
        paymentMessage.textContent = "Payment transaction saved successfully!";

        displayBill(bill);
    });

    resetBtn.addEventListener("click", function() {
        message.textContent = "";
        paymentMessage.textContent = "";
        result.classList.add("hidden");
        currentBillId = null;
        localStorage.removeItem("aquaCurrentBillId");
        paymentDateInput.value = getTodayString();
    });

    printBtn.addEventListener("click", function() {
        window.print();
    });

    // Restore the latest selected bill when the calculator page is reopened.
    const savedBillId = localStorage.getItem("aquaCurrentBillId");
    const bills = getBills();

    if (savedBillId) {
        const savedBill = bills.find(bill => bill.id === savedBillId);

        if (savedBill) {
            currentBillId = savedBill.id;
            displayBill(savedBill);
            result.classList.remove("hidden");
        }
    }
}

function displayBill(bill) {
    document.getElementById("totalBill").textContent = formatMoney(bill.totalBill);
    document.getElementById("resultCustomer").textContent = "Customer: " + bill.customerName;
    document.getElementById("consumption").textContent = Number(bill.consumption).toFixed(2) + " m³";
    document.getElementById("resultMonth").textContent = formatMonth(bill.billingMonth);
    document.getElementById("resultDueDate").textContent = formatDate(bill.dueDate);
    document.getElementById("resultBillId").textContent = bill.id;

    document.getElementById("minimumCharge").textContent = formatMoney(bill.minimumCharge);
    document.getElementById("tier1Charge").textContent = formatMoney(bill.tier1Charge);
    document.getElementById("tier2Charge").textContent = formatMoney(bill.tier2Charge);
    document.getElementById("breakdownTotal").textContent = formatMoney(bill.totalBill);
    document.getElementById("amountPaid").textContent = formatMoney(bill.paidAmount);
    document.getElementById("remainingBalance").textContent = formatMoney(getBalance(bill));

    const statusElement = document.getElementById("billStatus");
    const status = getBillStatus(bill);

    statusElement.textContent = status;
    statusElement.className = "status-badge " + statusClass(status);
}

// ==========================================
// NOTIFICATIONS PAGE
// ==========================================

function initializeNotifications() {
    const bills = getBills();
    const transactions = getTransactions();

    const notifications = [];

    bills.forEach(bill => {
        const status = getBillStatus(bill);

        if (status === "Overdue") {
            notifications.push({
                icon: "⚠️",
                title: "Overdue Payment",
                message: bill.customerName + "'s bill has an outstanding balance of " + formatMoney(getBalance(bill)) + ".",
                date: bill.createdAt
            });
        } else if (status === "Due Soon") {
            notifications.push({
                icon: "📅",
                title: "Payment Due Soon",
                message: bill.customerName + "'s bill is due on " + formatDate(bill.dueDate) + ". Remaining balance: " + formatMoney(getBalance(bill)) + ".",
                date: bill.createdAt
            });
        } else if (status === "Unpaid") {
            notifications.push({
                icon: "🧾",
                title: "New Bill Recorded",
                message: "A bill for " + bill.customerName + " was recorded. Total amount: " + formatMoney(bill.totalBill) + ".",
                date: bill.createdAt
            });
        } else if (status === "Partially Paid") {
            notifications.push({
                icon: "💳",
                title: "Partial Payment",
                message: bill.customerName + " has a remaining balance of " + formatMoney(getBalance(bill)) + ".",
                date: bill.createdAt
            });
        } else if (status === "Paid") {
            notifications.push({
                icon: "✅",
                title: "Bill Fully Paid",
                message: bill.customerName + "'s bill has been fully paid.",
                date: bill.createdAt
            });
        }
    });

    transactions.forEach(transaction => {
        notifications.push({
            icon: "💰",
            title: "Payment Recorded",
            message: formatMoney(transaction.amount) + " payment received from " + transaction.customerName + " through " + transaction.paymentMethod + ".",
            date: transaction.createdAt
        });
    });

    notifications.sort((a, b) => b.date - a.date);

    const list = document.getElementById("notificationsList");
    const count = document.getElementById("notificationCount");

    count.textContent = notifications.length + (notifications.length === 1 ? " notification" : " notifications");

    if (notifications.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <span>🔔</span>
                <h3>No notifications yet</h3>
                <p>New bill and payment updates will appear here.</p>
            </div>
        `;
        return;
    }

    list.innerHTML = notifications.map(notification => `
        <article class="notification-item">
            <div class="notification-icon">${notification.icon}</div>
            <div>
                <h3>${escapeHTML(notification.title)}</h3>
                <p>${escapeHTML(notification.message)}</p>
                <small>${escapeHTML(new Date(notification.date).toLocaleString("en-PH"))}</small>
            </div>
        </article>
    `).join("");
}

// ==========================================
// DUE DATES PAGE
// ==========================================

function initializeDueDates() {
    const bills = getBills();

    const paid = bills.filter(bill => getBillStatus(bill) === "Paid");
    const overdue = bills.filter(bill => getBillStatus(bill) === "Overdue");
    const dueSoon = bills.filter(bill => getBillStatus(bill) === "Due Soon");

    document.getElementById("dueTotalBills").textContent = bills.length;
    document.getElementById("dueSoonBills").textContent = dueSoon.length;
    document.getElementById("dueOverdueBills").textContent = overdue.length;
    document.getElementById("duePaidBills").textContent = paid.length;

    const table = document.getElementById("dueDatesTable");

    const sortedBills = [...bills].sort((a, b) => {
        return new Date(a.dueDate) - new Date(b.dueDate);
    });

    if (sortedBills.length === 0) {
        table.innerHTML = `<tr><td colspan="6" class="empty-cell">No bills recorded yet.</td></tr>`;
        return;
    }

    table.innerHTML = sortedBills.map(bill => {
        const status = getBillStatus(bill);

        return `
            <tr>
                <td>${escapeHTML(bill.customerName)}</td>
                <td>${escapeHTML(formatMonth(bill.billingMonth))}</td>
                <td>${formatMoney(bill.totalBill)}</td>
                <td>${escapeHTML(formatDate(bill.dueDate))}</td>
                <td>${formatMoney(getBalance(bill))}</td>
                <td>${statusBadge(status)}</td>
            </tr>
        `;
    }).join("");
}

// ==========================================
// PAYMENT TRANSACTIONS PAGE
// ==========================================

function initializeTransactions() {
    const transactions = getTransactions();

    const totalCollected = transactions.reduce((total, transaction) => {
        return total + Number(transaction.amount || 0);
    }, 0);

    document.getElementById("transactionCount").textContent = transactions.length;
    document.getElementById("totalCollected").textContent = formatMoney(totalCollected);

    const table = document.getElementById("transactionsTable");

    const sortedTransactions = [...transactions].sort((a, b) => {
        return b.createdAt - a.createdAt;
    });

    if (sortedTransactions.length === 0) {
        table.innerHTML = `<tr><td colspan="6" class="empty-cell">No payment transactions yet.</td></tr>`;
        return;
    }

    table.innerHTML = sortedTransactions.map(transaction => `
        <tr>
            <td>${escapeHTML(transaction.id)}</td>
            <td>${escapeHTML(transaction.customerName)}</td>
            <td>${escapeHTML(transaction.billId)}</td>
            <td>${formatMoney(transaction.amount)}</td>
            <td>${escapeHTML(transaction.paymentMethod)}</td>
            <td>${escapeHTML(formatDate(transaction.paymentDate))}</td>
        </tr>
    `).join("");
}

// ==========================================
// HELPER: TODAY'S DATE
// ==========================================

function getTodayString() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// ==========================================
// START THE CORRECT PAGE
// ==========================================

document.addEventListener("DOMContentLoaded", function() {
    const currentPage = document.body.dataset.page;

    if (currentPage === "dashboard") {
        initializeDashboard();
    }

    if (currentPage === "calculator") {
        initializeCalculator();
    }

    if (currentPage === "notifications") {
        initializeNotifications();
    }

    if (currentPage === "due-dates") {
        initializeDueDates();
    }

    if (currentPage === "transactions") {
        initializeTransactions();
    }
});