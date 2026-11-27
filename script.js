const billForm = document.getElementById("billForm");
const resetBtn = document.getElementById("resetBtn");
const printBtn = document.getElementById("printBtn");

const result = document.getElementById("result");
const message = document.getElementById("message");

const MINIMUM_CHARGE = 100;
const FIRST_TIER_LIMIT = 10;
const SECOND_TIER_LIMIT = 20;
const FIRST_TIER_RATE = 15;
const SECOND_TIER_RATE = 20;

function formatMoney(amount) {
    return amount.toLocaleString("en-PH", {
        style: "currency",
        currency: "PHP"
    });
}

function calculateBill(consumption) {

    let tier1Units = Math.max(
        0,
        Math.min(consumption, SECOND_TIER_LIMIT) - FIRST_TIER_LIMIT
    );

    let tier2Units = Math.max(
        0,
        consumption - SECOND_TIER_LIMIT
    );

    let tier1Charge = tier1Units * FIRST_TIER_RATE;
    let tier2Charge = tier2Units * SECOND_TIER_RATE;

    let totalBill = MINIMUM_CHARGE + tier1Charge + tier2Charge;

    return {
        minimumCharge: MINIMUM_CHARGE,
        tier1Charge: tier1Charge,
        tier2Charge: tier2Charge,
        totalBill: totalBill
    };
}

billForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const customerName = document.getElementById("customerName").value.trim();

    const billingMonth = document.getElementById("billingMonth").value;

    const previousInput = document.getElementById("previousReading").value;
    const currentInput = document.getElementById("currentReading").value;

    if (previousInput === "" || currentInput === "") {
        message.textContent = "Please enter both meter readings.";
        result.classList.add("hidden");
        return;
    }

    const previousReading = Number(previousInput);
    const currentReading = Number(currentInput);

    if (previousReading < 0 || currentReading < 0) {
        message.textContent = "Meter readings cannot be negative.";
        result.classList.add("hidden");
        return;
    }

    if (currentReading < previousReading) {
        message.textContent =
            "Current reading must be higher than or equal to previous reading.";

        result.classList.add("hidden");
        return;
    }

    const consumption = currentReading - previousReading;

    const bill = calculateBill(consumption);

    message.textContent = "";

    document.getElementById("consumption").textContent =
        consumption.toFixed(2) + " m³";

    document.getElementById("totalBill").textContent =
        formatMoney(bill.totalBill);

    document.getElementById("minimumCharge").textContent =
        formatMoney(bill.minimumCharge);

    document.getElementById("tier1Charge").textContent =
        formatMoney(bill.tier1Charge);

    document.getElementById("tier2Charge").textContent =
        formatMoney(bill.tier2Charge);

    document.getElementById("resultName").textContent =
        customerName || "Not provided";

    document.getElementById("resultMonth").textContent =
        billingMonth || "Not provided";

    result.classList.remove("hidden");
});

resetBtn.addEventListener("click", function() {

    billForm.reset();

    result.classList.add("hidden");

    message.textContent = "";
});

printBtn.addEventListener("click", function() {

    window.print();

});