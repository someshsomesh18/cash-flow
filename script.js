// ==================================
// 1. APPLICATION STATE
// ==================================

let state = {
    salary: 0,
    expenses: [],
    currency: "INR"
};

let exchangeRate = 1;
let expenseChart = null;

// ==================================
// 2. SELECT HTML ELEMENTS
// ==================================

const salaryForm = document.getElementById("salaryForm");
const salaryInput = document.getElementById("salaryInput");
const salaryError = document.getElementById("salaryError");

const expenseForm = document.getElementById("expenseForm");
const expenseName = document.getElementById("expenseName");
const expenseAmount = document.getElementById("expenseAmount");
const expenseError = document.getElementById("expenseError");

const totalSalaryElement = document.getElementById("totalSalary");
const totalExpensesElement = document.getElementById("totalExpenses");
const remainingBalanceElement = document.getElementById("remainingBalance");

const expenseList = document.getElementById("expenseList");
const alertBanner = document.getElementById("alertBanner");

const currencySelect = document.getElementById("currency");
const currencyStatus = document.getElementById("currencyStatus");

const downloadReportButton = document.getElementById("downloadReport");

// ==================================
// 3. SALARY SUBMISSION
// ==================================

salaryForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const salaryValue = salaryInput.value.trim();
    const salary = Number(salaryValue);

    if (salaryValue === "" || !Number.isFinite(salary) || salary < 0) {
        salaryError.textContent = "Please enter a valid, non-negative salary.";
        return;
    }

    state.salary = salary;
    salaryError.textContent = "";

    renderDashboard();
    saveState();

});

// ==================================
// 4. ADD NEW EXPENSE
// ==================================

expenseForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const name = expenseName.value.trim();
    const amountValue = expenseAmount.value.trim();
    const amount = Number(amountValue);

    if (name === "" || amountValue === "" || !Number.isFinite(amount) || amount < 0) {
        expenseError.textContent = "Please enter a valid expense name and amount.";
        return;
    }

    state.expenses.push({
        id: createId(),
        name: name,
        amount: amount
    });

    expenseError.textContent = "";
    expenseForm.reset();

    renderDashboard();
    saveState();

});

// ==================================
// 5. FINANCIAL CALCULATIONS
// ==================================

function calculateTotalExpenses() {
    return state.expenses.reduce(function(total, expense) {
        return total + expense.amount;
    }, 0);
}

function calculateRemainingBalance() {
    return state.salary - calculateTotalExpenses();
}

// ==================================
// 6. CURRENCY FORMATTING
// ==================================

function formatMoney(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: state.currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount * exchangeRate);
}

// ==================================
// 7. RENDER DASHBOARD
// ==================================

function renderDashboard() {

    const totalExpenses = calculateTotalExpenses();
    const remainingBalance = calculateRemainingBalance();

    totalSalaryElement.textContent = formatMoney(state.salary);
    totalExpensesElement.textContent = formatMoney(totalExpenses);
    remainingBalanceElement.textContent = formatMoney(remainingBalance);

    // Low balance warning
    const isCritical =
        state.salary > 0 &&
        remainingBalance < state.salary * 0.10;

    remainingBalanceElement.classList.toggle("critical", isCritical);
    alertBanner.hidden = !isCritical;

    renderExpenses();
    updateChart();

}

// ==================================
// 8. RENDER EXPENSE LIST
// ==================================

function renderExpenses() {

    expenseList.replaceChildren();

    if (state.expenses.length === 0) {
        const emptyMessage = document.createElement("li");
        emptyMessage.className = "empty-message";
        emptyMessage.textContent = "No expenses added yet.";
        expenseList.appendChild(emptyMessage);
        return;
    }

    state.expenses.forEach(function(expense) {

        const li = document.createElement("li");

        const info = document.createElement("span");
        info.className = "expense-info";
        info.textContent = expense.name;

        const amount = document.createElement("span");
        amount.className = "expense-amount";
        amount.textContent = formatMoney(expense.amount);

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "delete-btn";
        deleteButton.textContent = "🗑️ Delete";
        deleteButton.setAttribute("aria-label", "Delete " + expense.name);
        deleteButton.addEventListener("click", function() {
            deleteExpense(expense.id);
        });

        li.append(info, amount, deleteButton);
        expenseList.appendChild(li);

    });

}

// ==================================
// 9. GENERATE UNIQUE IDS
// ==================================

function createId() {

    if (window.crypto && window.crypto.randomUUID) {
        return window.crypto.randomUUID();
    }

    return Date.now().toString() + Math.random().toString(36).slice(2);

}

// ==================================
// 10. SAVE TO LOCALSTORAGE
// ==================================

function saveState() {
    try {
        localStorage.setItem("cashFlowData", JSON.stringify(state));
    } catch (error) {
        currencyStatus.textContent = "Unable to save data in this browser.";
    }
}

// ==================================
// 11. LOAD FROM LOCALSTORAGE
// ==================================

function loadState() {

    try {

        const savedData = localStorage.getItem("cashFlowData");

        if (!savedData) {
            return;
        }

        const data = JSON.parse(savedData);

        if (!data || typeof data !== "object" || Array.isArray(data)) {
            return;
        }

        state.salary =
            typeof data.salary === "number" &&
            Number.isFinite(data.salary) &&
            data.salary >= 0
                ? data.salary
                : 0;

        state.expenses = Array.isArray(data.expenses)
            ? data.expenses.filter(function(expense) {
                return (
                    expense &&
                    typeof expense.name === "string" &&
                    expense.name.trim() !== "" &&
                    typeof expense.amount === "number" &&
                    Number.isFinite(expense.amount) &&
                    expense.amount >= 0
                );
            }).map(function(expense) {
                return {
                    id: String(expense.id || createId()),
                    name: expense.name,
                    amount: expense.amount
                };
            })
            : [];

        const allowedCurrencies = ["INR", "USD", "EUR", "GBP"];

        state.currency = allowedCurrencies.includes(data.currency)
            ? data.currency
            : "INR";

    } catch (error) {

        state = {
            salary: 0,
            expenses: [],
            currency: "INR"
        };

        currencyStatus.textContent =
            "Saved data could not be read. Starting fresh.";

    }

}

// ==================================
// 12. DELETE EXPENSE
// ==================================

function deleteExpense(id) {

    state.expenses = state.expenses.filter(function(expense) {
        return expense.id !== id;
    });

    saveState();
    renderDashboard();

}

// ==================================
// 13. CREATE AND UPDATE PIE CHART
// ==================================

function updateChart() {

    const remaining = Math.max(calculateRemainingBalance(), 0) * exchangeRate;
    const expenses = calculateTotalExpenses() * exchangeRate;
    const chartCanvas = document.getElementById("expenseChart");

    if (typeof Chart === "undefined") {
        currencyStatus.textContent =
            "Chart.js could not load. Check your internet connection.";
        return;
    }

    if (!expenseChart) {

        expenseChart = new Chart(chartCanvas, {
            type: "pie",
            data: {
                labels: ["Remaining Balance", "Total Expenses"],
                datasets: [{
                    data: [remaining, expenses],
                    backgroundColor: ["#285943", "#D9C7A3"],
                    borderWidth: 1,
                    borderColor: "#FFFFFF"
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: "bottom"
                    }
                }
            }
        });

    } else {

        expenseChart.data.datasets[0].data = [remaining, expenses];
        expenseChart.update();

    }

}

// ==================================
// 14. CURRENCY CONVERSION
// ==================================

async function changeCurrency(targetCurrency) {

    const previousCurrency = state.currency;

    if (targetCurrency === "INR") {

        state.currency = "INR";
        exchangeRate = 1;
        currencyStatus.textContent = "Currency changed to INR.";

        saveState();
        renderDashboard();
        return;
    }

    currencyStatus.textContent = "Fetching exchange rate...";

    try {

        const url =
            `https://api.frankfurter.dev/v1/latest?base=INR&symbols=${targetCurrency}`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Exchange rate request failed.");
        }

        const data = await response.json();
        const rate = data.rates?.[targetCurrency];

        if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
            throw new Error("Exchange rate unavailable.");
        }

        exchangeRate = rate;
        state.currency = targetCurrency;

        currencyStatus.textContent =
            `Exchange rate updated using reference data dated ${data.date}.`;

        saveState();
        renderDashboard();

    } catch (error) {

        currencySelect.value = previousCurrency;
        currencyStatus.textContent =
            "Currency conversion failed. Please try again.";

    }

}

// Listen for currency selection
currencySelect.addEventListener("change", function() {
    changeCurrency(currencySelect.value);
});

// ==================================
// 15. DOWNLOAD PDF REPORT
// ==================================

downloadReportButton.addEventListener("click", function() {

    if (!window.jspdf || !window.jspdf.jsPDF) {
        currencyStatus.textContent =
            "PDF library could not load. Check your internet connection.";
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const totalExpenses = calculateTotalExpenses();
    const balance = calculateRemainingBalance();

    function reportAmount(amount) {
        return state.currency + " " + (amount * exchangeRate).toFixed(2);
    }

    let y = 20;

    doc.setFontSize(20);
    doc.text("Cash-Flow Financial Report", 15, y);
    y += 12;

    doc.setFontSize(11);
    doc.text("Generated: " + new Date().toLocaleDateString(), 15, y);
    y += 15;

    doc.setFontSize(13);
    doc.text("Financial Summary", 15, y);
    y += 10;

    doc.setFontSize(11);
    doc.text("Total Salary: " + reportAmount(state.salary), 15, y);
    y += 8;
    doc.text("Total Expenses: " + reportAmount(totalExpenses), 15, y);
    y += 8;
    doc.text("Remaining Balance: " + reportAmount(balance), 15, y);
    y += 15;

    doc.setFontSize(13);
    doc.text("Expense History", 15, y);
    y += 10;

    doc.setFontSize(10);

    if (state.expenses.length === 0) {

        doc.text("No expenses recorded.", 15, y);

    } else {

        state.expenses.forEach(function(expense, index) {

            const line =
                `${index + 1}. ${expense.name} - ${reportAmount(expense.amount)}`;

            const wrappedLines = doc.splitTextToSize(line, 175);

            if (y + wrappedLines.length * 6 > 285) {
                doc.addPage();
                y = 20;
            }

            doc.text(wrappedLines, 15, y);
            y += wrappedLines.length * 6 + 3;

        });

    }

    doc.save("Cash-Flow-Report.pdf");

});

// ==================================
// 16. START THE APP
// ==================================

function init() {

    loadState();

    const savedCurrency = state.currency;

    // Show INR until the saved currency's rate has been fetched
    state.currency = "INR";
    currencySelect.value = savedCurrency;
    salaryInput.value = state.salary || "";

    renderDashboard();

    if (savedCurrency !== "INR") {
        changeCurrency(savedCurrency);
    }

}

init();