/**
 * Client-safe helpers for the money tools: sales tax, paychecks, hourly pay,
 * budgets, debt payoff, break-even, rentals, currency and subscriptions.
 * No database or browser APIs live here so the same code runs in tests.
 */

function round(value: number, places = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** A non-negative amount. Bad input becomes 0. */
function amount(value: number | undefined): number {
  const safe = Number(value);
  return Number.isFinite(safe) && safe > 0 ? safe : 0;
}

/** A percentage kept between 0 and 100. */
function pct(value: number | undefined): number {
  return Math.min(100, Math.max(0, Number(value) || 0));
}

/* ------------------------------------------------------------------ */
/* Sales tax                                                           */
/* ------------------------------------------------------------------ */

export type SalesTaxInput = {
  amount: number;
  ratePct: number;
  quantity?: number;
  /** When true, the amount already includes the tax. */
  taxIncluded?: boolean;
};

export type SalesTaxResult = {
  quantity: number;
  beforeTax: number;
  tax: number;
  total: number;
  ratePct: number;
};

export function salesTaxResult(input: SalesTaxInput): SalesTaxResult {
  const quantity = Math.min(100000, Math.max(1, Math.floor(Number(input.quantity) || 1)));
  const price = amount(input.amount);
  const rate = amount(input.ratePct);
  const entered = price * quantity;

  if (input.taxIncluded) {
    const beforeTax = entered / (1 + rate / 100);
    return {
      quantity,
      beforeTax: round(beforeTax),
      tax: round(entered - beforeTax),
      total: round(entered),
      ratePct: rate,
    };
  }

  const tax = (entered * rate) / 100;
  return {
    quantity,
    beforeTax: round(entered),
    tax: round(tax),
    total: round(entered + tax),
    ratePct: rate,
  };
}

/* ------------------------------------------------------------------ */
/* Paycheck                                                            */
/* ------------------------------------------------------------------ */

export type PaycheckInput = {
  /** Gross pay for one pay period. */
  grossPay: number;
  /** Pay periods in a year: 52, 26, 24, 12 or 1. */
  payPeriods?: number;
  federalPct?: number;
  statePct?: number;
  /** Pre-tax deduction for one pay period, such as a 401(k) or health plan. */
  deduction?: number;
  socialSecurityPct?: number;
  medicarePct?: number;
};

export type PaycheckResult = {
  grossPay: number;
  payPeriods: number;
  deduction: number;
  taxablePay: number;
  federalTax: number;
  stateTax: number;
  socialSecurity: number;
  medicare: number;
  totalTax: number;
  totalDeductions: number;
  netPay: number;
  annualGross: number;
  annualNet: number;
  effectiveTaxPct: number;
};

export function paycheckResult(input: PaycheckInput): PaycheckResult {
  const grossPay = amount(input.grossPay);
  const payPeriods = Math.min(52, Math.max(1, Math.round(Number(input.payPeriods) || 1)));
  const deduction = Math.min(grossPay, amount(input.deduction));
  const taxablePay = Math.max(0, grossPay - deduction);
  const federalTax = (taxablePay * pct(input.federalPct)) / 100;
  const stateTax = (taxablePay * pct(input.statePct)) / 100;
  const socialSecurity = (taxablePay * pct(input.socialSecurityPct ?? 6.2)) / 100;
  const medicare = (taxablePay * pct(input.medicarePct ?? 1.45)) / 100;
  const totalTax = federalTax + stateTax + socialSecurity + medicare;
  const netPay = Math.max(0, grossPay - deduction - totalTax);

  return {
    grossPay: round(grossPay),
    payPeriods,
    deduction: round(deduction),
    taxablePay: round(taxablePay),
    federalTax: round(federalTax),
    stateTax: round(stateTax),
    socialSecurity: round(socialSecurity),
    medicare: round(medicare),
    totalTax: round(totalTax),
    totalDeductions: round(deduction + totalTax),
    netPay: round(netPay),
    annualGross: round(grossPay * payPeriods),
    annualNet: round(netPay * payPeriods),
    effectiveTaxPct: grossPay > 0 ? round((totalTax / grossPay) * 100, 1) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Hourly to salary                                                    */
/* ------------------------------------------------------------------ */

export type HourlySalaryResult = {
  hourly: number;
  daily: number;
  weekly: number;
  biweekly: number;
  semiMonthly: number;
  monthly: number;
  annual: number;
  hoursPerWeek: number;
  weeksPerYear: number;
};

export function hourlyToSalary(hourlyRate: number, hoursPerWeek = 40, weeksPerYear = 52): HourlySalaryResult {
  const hourly = amount(hourlyRate);
  const hours = Math.min(168, Math.max(1, Number(hoursPerWeek) || 40));
  const weeks = Math.min(52, Math.max(1, Number(weeksPerYear) || 52));
  const annual = hourly * hours * weeks;

  return {
    hourly: round(hourly),
    daily: round(hourly * (hours / 5)),
    weekly: round(hourly * hours),
    biweekly: round(annual / 26),
    semiMonthly: round(annual / 24),
    monthly: round(annual / 12),
    annual: round(annual),
    hoursPerWeek: hours,
    weeksPerYear: weeks,
  };
}

/* ------------------------------------------------------------------ */
/* Monthly budget                                                      */
/* ------------------------------------------------------------------ */

export type BudgetItem = { label: string; amount: number };
export type BudgetRow = { label: string; amount: number; sharePct: number };

export type BudgetResult = {
  income: number;
  totalExpenses: number;
  remaining: number;
  spentPct: number;
  savingsRatePct: number;
  rows: BudgetRow[];
};

export function budgetSummary(incomeValue: number, items: BudgetItem[]): BudgetResult {
  const income = amount(incomeValue);
  const rows = items
    .map((item) => ({ label: (item.label ?? "").trim() || "Expense", amount: amount(item.amount) }))
    .filter((item) => item.amount > 0)
    .map((item) => ({
      label: item.label,
      amount: round(item.amount),
      sharePct: income > 0 ? round((item.amount / income) * 100, 1) : 0,
    }));
  const totalExpenses = round(rows.reduce((sum, item) => sum + item.amount, 0));
  const remaining = round(income - totalExpenses);

  return {
    income: round(income),
    totalExpenses,
    remaining,
    spentPct: income > 0 ? round((totalExpenses / income) * 100, 1) : 0,
    savingsRatePct: income > 0 ? round((Math.max(0, remaining) / income) * 100, 1) : 0,
    rows,
  };
}

/* ------------------------------------------------------------------ */
/* Debt payoff                                                         */
/* ------------------------------------------------------------------ */

export type Debt = { name: string; balance: number; ratePct: number; minPayment: number };
export type DebtStrategy = "avalanche" | "snowball";

export type DebtPayoffPlan = {
  strategy: DebtStrategy;
  months: number;
  totalInterest: number;
  totalPaid: number;
  paidOff: boolean;
  order: { name: string; month: number }[];
};

const MAX_DEBT_MONTHS = 600;

function cleanDebts(debts: Debt[]): Required<Debt>[] {
  return debts.flatMap((debt, index) => {
    const balance = amount(debt.balance);
    const minPayment = amount(debt.minPayment);
    if (balance <= 0 || minPayment <= 0) return [];
    return [
      {
        name: (debt.name ?? "").trim() || `Debt ${index + 1}`,
        balance,
        ratePct: amount(debt.ratePct),
        minPayment,
      },
    ];
  });
}

/**
 * Pays every debt each month: first the minimums, then the extra money goes to
 * one target debt. Avalanche targets the highest rate, snowball the smallest
 * balance. A cleared minimum payment rolls into the next month's budget.
 */
export function debtPayoff(debts: Debt[], strategy: DebtStrategy, extraMonthly = 0): DebtPayoffPlan {
  const items = cleanDebts(debts);
  if (items.length === 0) {
    return { strategy, months: 0, totalInterest: 0, totalPaid: 0, paidOff: true, order: [] };
  }

  const monthlyBudget = items.reduce((sum, debt) => sum + debt.minPayment, 0) + amount(extraMonthly);
  const balances = items.map((debt) => debt.balance);
  const cleared = items.map(() => false);
  const order: { name: string; month: number }[] = [];
  let months = 0;
  let totalInterest = 0;
  let totalPaid = 0;

  while (balances.some((balance) => balance > 0.005) && months < MAX_DEBT_MONTHS) {
    months += 1;
    let pool = monthlyBudget;

    for (let index = 0; index < items.length; index += 1) {
      if (balances[index] <= 0.005) continue;
      const interest = (balances[index] * items[index].ratePct) / 100 / 12;
      balances[index] += interest;
      totalInterest += interest;
    }

    for (let index = 0; index < items.length; index += 1) {
      if (balances[index] <= 0.005 || pool <= 0) continue;
      const payment = Math.min(balances[index], items[index].minPayment, pool);
      balances[index] -= payment;
      pool -= payment;
      totalPaid += payment;
    }

    const targets = items
      .map((debt, index) => ({ index, debt, balance: balances[index] }))
      .filter((item) => item.balance > 0.005)
      .sort((a, b) =>
        strategy === "avalanche"
          ? b.debt.ratePct - a.debt.ratePct || a.balance - b.balance
          : a.balance - b.balance || b.debt.ratePct - a.debt.ratePct
      );

    for (const target of targets) {
      if (pool <= 0) break;
      const payment = Math.min(balances[target.index], pool);
      balances[target.index] -= payment;
      pool -= payment;
      totalPaid += payment;
    }

    for (let index = 0; index < items.length; index += 1) {
      if (!cleared[index] && balances[index] <= 0.005) {
        cleared[index] = true;
        order.push({ name: items[index].name, month: months });
      }
    }
  }

  return {
    strategy,
    months,
    totalInterest: round(totalInterest),
    totalPaid: round(totalPaid),
    paidOff: balances.every((balance) => balance <= 0.005),
    order,
  };
}

export function compareDebtPayoff(
  debts: Debt[],
  extraMonthly = 0
): { avalanche: DebtPayoffPlan; snowball: DebtPayoffPlan } {
  return {
    avalanche: debtPayoff(debts, "avalanche", extraMonthly),
    snowball: debtPayoff(debts, "snowball", extraMonthly),
  };
}

export function monthsLabel(months: number): string {
  const safe = Math.max(0, Math.round(Number(months) || 0));
  if (safe === 0) return "0 months";
  const years = Math.floor(safe / 12);
  const rest = safe % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (rest > 0) parts.push(`${rest} ${rest === 1 ? "month" : "months"}`);
  return parts.join(" ");
}

/* ------------------------------------------------------------------ */
/* Break-even                                                          */
/* ------------------------------------------------------------------ */

export type BreakEvenInput = {
  fixedCosts: number;
  pricePerUnit: number;
  variableCostPerUnit: number;
};

export type BreakEvenResult = {
  feasible: boolean;
  contributionMargin: number;
  marginPct: number;
  breakEvenUnits: number;
  wholeUnits: number;
  breakEvenRevenue: number;
};

export function breakEvenResult(input: BreakEvenInput): BreakEvenResult {
  const fixedCosts = amount(input.fixedCosts);
  const price = amount(input.pricePerUnit);
  const variable = amount(input.variableCostPerUnit);
  const contribution = price - variable;
  const marginPct = price > 0 ? (contribution / price) * 100 : 0;

  if (contribution <= 0) {
    return {
      feasible: false,
      contributionMargin: round(contribution),
      marginPct: round(marginPct, 1),
      breakEvenUnits: 0,
      wholeUnits: 0,
      breakEvenRevenue: 0,
    };
  }

  const units = fixedCosts / contribution;
  const wholeUnits = fixedCosts <= 0 ? 0 : Math.ceil(units - 1e-9);
  return {
    feasible: true,
    contributionMargin: round(contribution),
    marginPct: round(marginPct, 1),
    breakEvenUnits: round(units, 2),
    wholeUnits,
    breakEvenRevenue: round(wholeUnits * price),
  };
}

/* ------------------------------------------------------------------ */
/* Rental property                                                     */
/* ------------------------------------------------------------------ */

export type RentalInput = {
  monthlyRent: number;
  otherMonthlyIncome?: number;
  vacancyPct?: number;
  managementPct?: number;
  maintenancePct?: number;
  monthlyMortgage?: number;
  propertyTaxAnnual?: number;
  insuranceAnnual?: number;
  hoaMonthly?: number;
  otherMonthlyExpenses?: number;
};

export type RentalResult = {
  grossMonthlyIncome: number;
  vacancyLoss: number;
  effectiveIncome: number;
  management: number;
  maintenance: number;
  propertyTax: number;
  insurance: number;
  hoa: number;
  otherExpenses: number;
  operatingExpenses: number;
  mortgage: number;
  totalExpenses: number;
  monthlyCashFlow: number;
  annualIncome: number;
  annualExpenses: number;
  annualCashFlow: number;
  netOperatingIncome: number;
};

export function rentalResult(input: RentalInput): RentalResult {
  const grossMonthlyIncome = amount(input.monthlyRent) + amount(input.otherMonthlyIncome);
  const vacancyLoss = (grossMonthlyIncome * pct(input.vacancyPct)) / 100;
  const effectiveIncome = grossMonthlyIncome - vacancyLoss;
  const management = (effectiveIncome * pct(input.managementPct)) / 100;
  const maintenance = (effectiveIncome * pct(input.maintenancePct)) / 100;
  const propertyTax = amount(input.propertyTaxAnnual) / 12;
  const insurance = amount(input.insuranceAnnual) / 12;
  const hoa = amount(input.hoaMonthly);
  const otherExpenses = amount(input.otherMonthlyExpenses);
  const operatingExpenses = management + maintenance + propertyTax + insurance + hoa + otherExpenses;
  const mortgage = amount(input.monthlyMortgage);
  const totalExpenses = operatingExpenses + mortgage;
  const monthlyCashFlow = effectiveIncome - totalExpenses;

  return {
    grossMonthlyIncome: round(grossMonthlyIncome),
    vacancyLoss: round(vacancyLoss),
    effectiveIncome: round(effectiveIncome),
    management: round(management),
    maintenance: round(maintenance),
    propertyTax: round(propertyTax),
    insurance: round(insurance),
    hoa: round(hoa),
    otherExpenses: round(otherExpenses),
    operatingExpenses: round(operatingExpenses),
    mortgage: round(mortgage),
    totalExpenses: round(totalExpenses),
    monthlyCashFlow: round(monthlyCashFlow),
    annualIncome: round(effectiveIncome * 12),
    annualExpenses: round(totalExpenses * 12),
    annualCashFlow: round(monthlyCashFlow * 12),
    netOperatingIncome: round((effectiveIncome - operatingExpenses) * 12),
  };
}

/* ------------------------------------------------------------------ */
/* Currency                                                            */
/* ------------------------------------------------------------------ */

export type Currency = { code: string; name: string };

export const CURRENCIES: Currency[] = [
  { code: "USD", name: "US Dollar" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British Pound" },
  { code: "JPY", name: "Japanese Yen" },
  { code: "CAD", name: "Canadian Dollar" },
  { code: "AUD", name: "Australian Dollar" },
  { code: "CHF", name: "Swiss Franc" },
  { code: "CNY", name: "Chinese Yuan" },
  { code: "INR", name: "Indian Rupee" },
  { code: "MXN", name: "Mexican Peso" },
  { code: "BRL", name: "Brazilian Real" },
  { code: "KRW", name: "South Korean Won" },
  { code: "SEK", name: "Swedish Krona" },
  { code: "NOK", name: "Norwegian Krone" },
  { code: "DKK", name: "Danish Krone" },
  { code: "PLN", name: "Polish Zloty" },
  { code: "SGD", name: "Singapore Dollar" },
  { code: "HKD", name: "Hong Kong Dollar" },
  { code: "NZD", name: "New Zealand Dollar" },
  { code: "TRY", name: "Turkish Lira" },
  { code: "ZAR", name: "South African Rand" },
  { code: "CZK", name: "Czech Koruna" },
  { code: "IDR", name: "Indonesian Rupiah" },
  { code: "THB", name: "Thai Baht" },
];

/** Rough reference rates: units of each currency for 1 US dollar (December 2026). */
export const REFERENCE_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.922,
  GBP: 0.76978,
  JPY: 160.66,
  CAD: 1.4262,
  AUD: 1.5202,
  CHF: 0.85543,
  CNY: 6.6735,
  INR: 92.54,
  MXN: 19.8958,
  BRL: 5.7637,
  KRW: 1318.96,
  SEK: 10.3554,
  NOK: 9.8612,
  DKK: 6.8909,
  PLN: 4.1013,
  SGD: 1.2934,
  HKD: 7.8314,
  NZD: 1.8506,
  TRY: 51.036,
  ZAR: 17.4229,
  CZK: 22.575,
  IDR: 18398,
  THB: 33.86,
};

/** How many units of `to` one unit of `from` buys. */
export function exchangeRate(from: string, to: string, rates: Record<string, number>): number | null {
  const fromRate = rates[from.toUpperCase()];
  const toRate = rates[to.toUpperCase()];
  if (!fromRate || !toRate || fromRate <= 0 || toRate <= 0) return null;
  return toRate / fromRate;
}

export function convertCurrency(
  value: number,
  from: string,
  to: string,
  rates: Record<string, number>
): number | null {
  const input = Number(value);
  if (!Number.isFinite(input) || input < 0) return null;
  const rate = exchangeRate(from, to, rates);
  return rate === null ? null : round(input * rate, 4);
}

export type LiveRates = { base: string; date: string; rates: Record<string, number> };

/**
 * Reads the Frankfurter v2 /rates list: one row per quote currency with a
 * `quote` code and a `rate` against the base currency. The base rate is added
 * as 1 because the API does not repeat it.
 */
export function parseRateRows(payload: unknown, base = "USD"): LiveRates | null {
  if (!Array.isArray(payload)) return null;
  const rates: Record<string, number> = { [base]: 1 };
  let date = "";

  for (const row of payload) {
    if (!row || typeof row !== "object") continue;
    const item = row as { quote?: unknown; rate?: unknown; date?: unknown };
    if (typeof item.quote === "string" && typeof item.rate === "number" && Number.isFinite(item.rate) && item.rate > 0) {
      rates[item.quote.toUpperCase()] = item.rate;
    }
    if (!date && typeof item.date === "string") date = item.date;
  }

  return Object.keys(rates).length > 1 ? { base, date, rates } : null;
}

/* ------------------------------------------------------------------ */
/* Subscriptions                                                       */
/* ------------------------------------------------------------------ */

export type BillingCycle = "weekly" | "monthly" | "quarterly" | "yearly";

export type SubscriptionItem = { name: string; cost: number; cycle: BillingCycle };
export type SubscriptionRow = { name: string; cycle: BillingCycle; monthly: number; yearly: number };

export type SubscriptionResult = {
  count: number;
  monthlyTotal: number;
  yearlyTotal: number;
  rows: SubscriptionRow[];
};

export const BILLING_CYCLES: { value: BillingCycle; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "quarterly", label: "Every 3 months" },
  { value: "weekly", label: "Weekly" },
];

export function yearlyCost(cost: number, cycle: BillingCycle): number {
  const price = amount(cost);
  switch (cycle) {
    case "weekly":
      return price * 52;
    case "quarterly":
      return price * 4;
    case "yearly":
      return price;
    default:
      return price * 12;
  }
}

export function subscriptionSummary(items: SubscriptionItem[]): SubscriptionResult {
  const rows = items
    .map((item, index) => {
      const cost = amount(item.cost);
      const yearly = yearlyCost(cost, item.cycle);
      return {
        name: (item.name ?? "").trim() || `Subscription ${index + 1}`,
        cycle: item.cycle,
        monthly: round(yearly / 12),
        yearly: round(yearly),
      };
    })
    .filter((row) => row.yearly > 0);
  const yearlyTotal = round(rows.reduce((sum, row) => sum + row.yearly, 0));

  return {
    count: rows.length,
    monthlyTotal: round(yearlyTotal / 12),
    yearlyTotal,
    rows,
  };
}
