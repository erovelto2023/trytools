import test from "node:test";
import assert from "node:assert/strict";
import {
  BILLING_CYCLES,
  CURRENCIES,
  REFERENCE_RATES,
  breakEvenResult,
  budgetSummary,
  compareDebtPayoff,
  convertCurrency,
  debtPayoff,
  exchangeRate,
  hourlyToSalary,
  monthsLabel,
  parseRateRows,
  paycheckResult,
  rentalResult,
  salesTaxResult,
  subscriptionSummary,
  yearlyCost,
} from "../src/lib/money-tools.ts";

test("sales tax adds tax to a price and multiplies by quantity", () => {
  const single = salesTaxResult({ amount: 100, ratePct: 8.25 });
  assert.equal(single.beforeTax, 100);
  assert.equal(single.tax, 8.25);
  assert.equal(single.total, 108.25);
  assert.equal(single.quantity, 1);

  const many = salesTaxResult({ amount: 20, ratePct: 10, quantity: 3 });
  assert.equal(many.quantity, 3);
  assert.equal(many.beforeTax, 60);
  assert.equal(many.tax, 6);
  assert.equal(many.total, 66);
});

test("sales tax can pull tax out of a tax-included price", () => {
  const out = salesTaxResult({ amount: 108.25, ratePct: 8.25, taxIncluded: true });
  assert.equal(out.total, 108.25);
  assert.equal(out.beforeTax, 100);
  assert.equal(out.tax, 8.25);
});

test("sales tax treats bad input as zero and keeps quantity at one or more", () => {
  const out = salesTaxResult({ amount: -50, ratePct: -5, quantity: 0 });
  assert.equal(out.beforeTax, 0);
  assert.equal(out.tax, 0);
  assert.equal(out.total, 0);
  assert.equal(out.quantity, 1);
  assert.equal(salesTaxResult({ amount: 50, ratePct: 0 }).total, 50);
});

test("paycheck estimates taxes, deductions and take-home pay", () => {
  const out = paycheckResult({
    grossPay: 2500,
    payPeriods: 26,
    federalPct: 12,
    statePct: 5,
    deduction: 100,
  });
  assert.equal(out.taxablePay, 2400);
  assert.equal(out.federalTax, 288);
  assert.equal(out.stateTax, 120);
  assert.equal(out.socialSecurity, 148.8);
  assert.equal(out.medicare, 34.8);
  assert.equal(out.totalTax, 591.6);
  assert.equal(out.netPay, 1808.4);
  assert.equal(out.annualGross, 65000);
  assert.equal(out.annualNet, 47018.4);
  assert.equal(out.effectiveTaxPct, 23.7);
});

test("paycheck handles zero pay and a deduction larger than pay", () => {
  const empty = paycheckResult({ grossPay: 0, payPeriods: 26 });
  assert.equal(empty.netPay, 0);
  assert.equal(empty.effectiveTaxPct, 0);
  assert.equal(empty.annualGross, 0);

  const capped = paycheckResult({ grossPay: 100, payPeriods: 12, deduction: 500, federalPct: 10 });
  assert.equal(capped.taxablePay, 0);
  assert.equal(capped.deduction, 100);
  assert.equal(capped.totalTax, 0);
  assert.equal(capped.netPay, 0);
});

test("hourly wage converts to yearly, monthly and weekly pay", () => {
  const out = hourlyToSalary(25, 40, 52);
  assert.equal(out.annual, 52000);
  assert.equal(out.monthly, 4333.33);
  assert.equal(out.biweekly, 2000);
  assert.equal(out.semiMonthly, 2166.67);
  assert.equal(out.weekly, 1000);
  assert.equal(out.daily, 200);
  assert.equal(out.hourly, 25);

  const partTime = hourlyToSalary(20, 20, 50);
  assert.equal(partTime.annual, 20000);
  assert.equal(partTime.daily, 80);
  assert.equal(hourlyToSalary(0, 40, 52).annual, 0);
});

test("budget summary totals expenses and shows shares of income", () => {
  const out = budgetSummary(4000, [
    { label: "Housing", amount: 1500 },
    { label: "Food", amount: 500 },
    { label: "Unused", amount: 0 },
    { label: "   ", amount: 100 },
  ]);
  assert.equal(out.rows.length, 3);
  assert.equal(out.rows[0].sharePct, 37.5);
  assert.equal(out.rows[2].label, "Expense");
  assert.equal(out.totalExpenses, 2100);
  assert.equal(out.remaining, 1900);
  assert.equal(out.spentPct, 52.5);
  assert.equal(out.savingsRatePct, 47.5);
});

test("budget summary reports overspending and handles no income", () => {
  const over = budgetSummary(1000, [{ label: "Rent", amount: 1500 }]);
  assert.equal(over.remaining, -500);
  assert.equal(over.spentPct, 150);
  assert.equal(over.savingsRatePct, 0);

  const noIncome = budgetSummary(0, [{ label: "Rent", amount: 1500 }]);
  assert.equal(noIncome.spentPct, 0);
  assert.equal(noIncome.rows[0].sharePct, 0);
});

test("debt payoff with one zero-rate debt splits it into equal months", () => {
  const plan = debtPayoff([{ name: "Loan", balance: 1200, ratePct: 0, minPayment: 100 }], "avalanche");
  assert.equal(plan.months, 12);
  assert.equal(plan.totalInterest, 0);
  assert.equal(plan.totalPaid, 1200);
  assert.equal(plan.paidOff, true);
  assert.deepEqual(plan.order, [{ name: "Loan", month: 12 }]);
});

test("avalanche pays the highest rate first and snowball the smallest balance", () => {
  const debts = [
    { name: "Low rate", balance: 400, ratePct: 0, minPayment: 30 },
    { name: "High rate", balance: 600, ratePct: 24, minPayment: 50 },
  ];
  const { avalanche, snowball } = compareDebtPayoff(debts, 50);

  assert.equal(avalanche.paidOff, true);
  assert.equal(snowball.paidOff, true);
  assert.ok(avalanche.months > 0 && snowball.months > 0);
  assert.equal(avalanche.order[0].name, "High rate");
  assert.equal(snowball.order[0].name, "Low rate");
  assert.ok(avalanche.totalInterest < snowball.totalInterest);
  assert.ok(avalanche.totalPaid > 1000);
});

test("debt payoff handles no debts and payments that cannot cover interest", () => {
  const none = debtPayoff([], "snowball", 100);
  assert.equal(none.months, 0);
  assert.equal(none.paidOff, true);
  assert.deepEqual(none.order, []);

  const stuck = debtPayoff([{ name: "Card", balance: 10000, ratePct: 24, minPayment: 10 }], "avalanche");
  assert.equal(stuck.paidOff, false);
  assert.equal(stuck.months, 600);
  assert.ok(stuck.totalInterest > 0);
});

test("monthsLabel reads months as years and months", () => {
  assert.equal(monthsLabel(0), "0 months");
  assert.equal(monthsLabel(1), "1 month");
  assert.equal(monthsLabel(11), "11 months");
  assert.equal(monthsLabel(12), "1 year");
  assert.equal(monthsLabel(14), "1 year 2 months");
  assert.equal(monthsLabel(27), "2 years 3 months");
});

test("break-even shows the contribution margin, units and revenue", () => {
  const out = breakEvenResult({ fixedCosts: 3000, pricePerUnit: 40, variableCostPerUnit: 15 });
  assert.equal(out.feasible, true);
  assert.equal(out.contributionMargin, 25);
  assert.equal(out.marginPct, 62.5);
  assert.equal(out.breakEvenUnits, 120);
  assert.equal(out.wholeUnits, 120);
  assert.equal(out.breakEvenRevenue, 4800);
});

test("break-even rounds units up and blocks a price under cost", () => {
  const rounded = breakEvenResult({ fixedCosts: 1000, pricePerUnit: 30, variableCostPerUnit: 12 });
  assert.equal(rounded.breakEvenUnits, 55.56);
  assert.equal(rounded.wholeUnits, 56);
  assert.equal(rounded.breakEvenRevenue, 1680);

  const bad = breakEvenResult({ fixedCosts: 1000, pricePerUnit: 10, variableCostPerUnit: 12 });
  assert.equal(bad.feasible, false);
  assert.equal(bad.wholeUnits, 0);
  assert.equal(bad.breakEvenRevenue, 0);

  const noFixed = breakEvenResult({ fixedCosts: 0, pricePerUnit: 30, variableCostPerUnit: 12 });
  assert.equal(noFixed.feasible, true);
  assert.equal(noFixed.wholeUnits, 0);
  assert.equal(noFixed.breakEvenRevenue, 0);
});

test("rental calculator totals income, expenses and cash flow", () => {
  const out = rentalResult({
    monthlyRent: 2000,
    otherMonthlyIncome: 100,
    vacancyPct: 5,
    managementPct: 10,
    maintenancePct: 5,
    monthlyMortgage: 1000,
    propertyTaxAnnual: 2400,
    insuranceAnnual: 1200,
    hoaMonthly: 50,
    otherMonthlyExpenses: 20,
  });
  assert.equal(out.grossMonthlyIncome, 2100);
  assert.equal(out.vacancyLoss, 105);
  assert.equal(out.effectiveIncome, 1995);
  assert.equal(out.management, 199.5);
  assert.equal(out.maintenance, 99.75);
  assert.equal(out.propertyTax, 200);
  assert.equal(out.insurance, 100);
  assert.equal(out.operatingExpenses, 669.25);
  assert.equal(out.totalExpenses, 1669.25);
  assert.equal(out.monthlyCashFlow, 325.75);
  assert.equal(out.annualCashFlow, 3909);
  assert.equal(out.annualIncome, 23940);
  assert.equal(out.annualExpenses, 20031);
  assert.equal(out.netOperatingIncome, 15909);
});

test("rental calculator shows a negative cash flow when costs are higher", () => {
  const out = rentalResult({ monthlyRent: 0, monthlyMortgage: 1000 });
  assert.equal(out.monthlyCashFlow, -1000);
  assert.equal(out.annualCashFlow, -12000);
});

test("currency conversion uses rates against the US dollar", () => {
  assert.equal(exchangeRate("USD", "EUR", REFERENCE_RATES), REFERENCE_RATES.EUR);
  assert.equal(convertCurrency(100, "USD", "EUR", REFERENCE_RATES), 92.2);
  assert.ok(Math.abs(convertCurrency(100, "EUR", "USD", REFERENCE_RATES) - 108.4599) < 0.0001);
  assert.equal(convertCurrency(50, "USD", "USD", REFERENCE_RATES), 50);
  assert.equal(convertCurrency("0" in {} ? 0 : 0, "USD", "EUR", REFERENCE_RATES), 0);
  assert.equal(convertCurrency(-5, "USD", "EUR", REFERENCE_RATES), null);
  assert.equal(convertCurrency(10, "USD", "XXX", REFERENCE_RATES), null);
  assert.equal(exchangeRate("USD", "EUR", { USD: 1, EUR: -1 }), null);
});

test("currency list and reference rates cover the same codes", () => {
  assert.ok(CURRENCIES.length >= 20);
  assert.equal(new Set(CURRENCIES.map((item) => item.code)).size, CURRENCIES.length);
  for (const currency of CURRENCIES) {
    assert.ok(REFERENCE_RATES[currency.code] > 0, `missing rate for ${currency.code}`);
  }
  assert.equal(REFERENCE_RATES.USD, 1);
});

test("parseRateRows reads Frankfurter rows and adds the base rate", () => {
  const parsed = parseRateRows([
    { quote: "EUR", rate: 0.9, date: "2026-12-24" },
    { quote: "GBP", rate: 0.8 },
    { quote: "USD", rate: 1 },
  ]);
  assert.deepEqual(parsed, {
    base: "USD",
    date: "2026-12-24",
    rates: { USD: 1, EUR: 0.9, GBP: 0.8 },
  });
  assert.equal(parseRateRows([]), null);
  assert.equal(parseRateRows({ rates: { EUR: 0.9 } }), null);
  assert.equal(parseRateRows([{ quote: "EUR", rate: 0 }]), null);
  assert.equal(parseRateRows([{ quote: "EUR", rate: "0.9" }]), null);
});

test("yearlyCost converts each billing cycle to a year", () => {
  assert.equal(yearlyCost(10, "monthly"), 120);
  assert.equal(yearlyCost(10, "yearly"), 10);
  assert.equal(yearlyCost(10, "quarterly"), 40);
  assert.equal(yearlyCost(10, "weekly"), 520);
  assert.equal(yearlyCost(-10, "monthly"), 0);
  assert.deepEqual(BILLING_CYCLES.map((item) => item.value), ["monthly", "yearly", "quarterly", "weekly"]);
});

test("subscription summary totals monthly and yearly costs per item", () => {
  const out = subscriptionSummary([
    { name: "Streaming", cost: 15.99, cycle: "monthly" },
    { name: "Music", cost: 10, cycle: "monthly" },
    { name: "Cloud", cost: 120, cycle: "yearly" },
    { name: "Gym", cost: 10, cycle: "weekly" },
    { name: "Free", cost: 0, cycle: "monthly" },
  ]);
  assert.equal(out.count, 4);
  assert.equal(out.rows.length, 4);
  assert.equal(out.rows[0].monthly, 15.99);
  assert.equal(out.rows[0].yearly, 191.88);
  assert.equal(out.rows[2].monthly, 10);
  assert.equal(out.rows[3].yearly, 520);
  assert.equal(out.yearlyTotal, 951.88);
  assert.equal(out.monthlyTotal, 79.32);
  assert.equal(out.rows[0].name, "Streaming");
});

test("subscription summary names blank items and handles an empty list", () => {
  const out = subscriptionSummary([{ name: "  ", cost: 5, cycle: "monthly" }]);
  assert.equal(out.rows[0].name, "Subscription 1");
  const empty = subscriptionSummary([]);
  assert.equal(empty.count, 0);
  assert.equal(empty.monthlyTotal, 0);
  assert.equal(empty.yearlyTotal, 0);
  assert.deepEqual(empty.rows, []);
});
