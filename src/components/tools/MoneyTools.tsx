"use client";

import { useState } from "react";
import { ArrowLeftRight, Plus, RefreshCw, X } from "lucide-react";
import {
  CopyButton,
  ErrorNote,
  Hint,
  Input,
  Segmented,
  Select,
  Stat,
  ToolPanel,
} from "./ui";
import {
  BILLING_CYCLES,
  CURRENCIES,
  REFERENCE_RATES,
  breakEvenResult,
  budgetSummary,
  compareDebtPayoff,
  convertCurrency,
  exchangeRate,
  hourlyToSalary,
  monthsLabel,
  parseRateRows,
  paycheckResult,
  rentalResult,
  salesTaxResult,
  subscriptionSummary,
  type BillingCycle,
} from "@/lib/money-tools";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

function num(value: string): number {
  return Number(value) || 0;
}

function money(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? "-" : "";
  return `${sign}$${Math.abs(safe).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function percent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${Number(safe.toFixed(3))}%`;
}

function count(value: number): string {
  return (Number.isFinite(value) ? value : 0).toLocaleString("en-US");
}

function formatCurrencyAmount(value: number, code: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${code}`;
  }
}

function rateText(value: number): string {
  return Number(value.toPrecision(6)).toLocaleString("en-US", { maximumFractionDigits: 6 });
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 py-1 ${
        strong ? "font-semibold text-slate-900" : "text-slate-600"
      }`}
    >
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function RemoveButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Sales Tax Calculator                                                */
/* ------------------------------------------------------------------ */

export function SalesTaxCalculator() {
  const [price, setPrice] = useState("100");
  const [rate, setRate] = useState("8.25");
  const [quantity, setQuantity] = useState("1");
  const [taxIncluded, setTaxIncluded] = useState(false);

  const result = salesTaxResult({
    amount: num(price),
    ratePct: num(rate),
    quantity: num(quantity),
    taxIncluded,
  });

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Segmented
            label="Tax mode"
            value={taxIncluded ? "included" : "added"}
            onChange={(value) => setTaxIncluded(value === "included")}
            options={[
              { value: "added", label: "Add tax to price" },
              { value: "included", label: "Price includes tax" },
            ]}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label={taxIncluded ? "Price with tax ($)" : "Price before tax ($)"}
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
            <Input
              label="Sales tax rate (%)"
              type="number"
              min={0}
              step="0.01"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
            />
            <Input
              label="Quantity"
              type="number"
              min={1}
              step={1}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </div>
          <Hint>
            Use the sales tax rate for your state, county or city. With tax included, the tool
            works back to the price before tax and the tax part of the total.
          </Hint>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              {taxIncluded ? "Total (tax included)" : "Total with tax"}
            </p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-brand-900">
              {money(result.total)}
            </p>
            <p className="mt-1 text-[12px] text-brand-700">
              Tax {money(result.tax)} at {percent(result.ratePct)}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat
              label={taxIncluded ? "Price before tax" : "Subtotal"}
              value={money(result.beforeTax)}
            />
            <Stat label="Sales tax" value={money(result.tax)} />
            <Stat label="Quantity" value={count(result.quantity)} />
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Paycheck Calculator                                                 */
/* ------------------------------------------------------------------ */

const PAY_PERIODS = [
  { value: "52", label: "Weekly (52 a year)" },
  { value: "26", label: "Every two weeks (26 a year)" },
  { value: "24", label: "Twice a month (24 a year)" },
  { value: "12", label: "Monthly (12 a year)" },
  { value: "1", label: "Yearly" },
];

export function PaycheckCalculator() {
  const [gross, setGross] = useState("2500");
  const [periods, setPeriods] = useState("26");
  const [federal, setFederal] = useState("12");
  const [state, setState] = useState("5");
  const [deduction, setDeduction] = useState("100");

  const result = paycheckResult({
    grossPay: num(gross),
    payPeriods: num(periods),
    federalPct: num(federal),
    statePct: num(state),
    deduction: num(deduction),
  });

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Select
            label="Pay frequency"
            value={periods}
            onChange={(event) => setPeriods(event.target.value)}
            options={PAY_PERIODS}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Gross pay each period ($)"
              type="number"
              min={0}
              step="0.01"
              value={gross}
              onChange={(event) => setGross(event.target.value)}
            />
            <Input
              label="Pre-tax deduction each period ($)"
              type="number"
              min={0}
              step="0.01"
              value={deduction}
              onChange={(event) => setDeduction(event.target.value)}
              hint="For example a 401(k) or health plan."
            />
            <Input
              label="Federal income tax (%)"
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={federal}
              onChange={(event) => setFederal(event.target.value)}
            />
            <Input
              label="State income tax (%)"
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={state}
              onChange={(event) => setState(event.target.value)}
            />
          </div>
          <Hint>
            Social Security is set at 6.2% and Medicare at 1.45% of taxable pay. Tax rates are flat
            estimates and do not include credits or local tax. This is not tax advice.
          </Hint>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              Take-home pay each period
            </p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-brand-900">
              {money(result.netPay)}
            </p>
            <p className="mt-1 text-[12px] text-brand-700">
              {money(result.annualNet)} a year after tax
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
            <Line label="Gross pay" value={money(result.grossPay)} />
            {result.deduction > 0 && (
              <Line label="Pre-tax deduction" value={`− ${money(result.deduction)}`} />
            )}
            <Line label="Taxable pay" value={money(result.taxablePay)} />
            <Line label={`Federal tax (${percent(num(federal))})`} value={money(result.federalTax)} />
            <Line label={`State tax (${percent(num(state))})`} value={money(result.stateTax)} />
            <Line label="Social Security (6.2%)" value={money(result.socialSecurity)} />
            <Line label="Medicare (1.45%)" value={money(result.medicare)} />
            <Line label="Total deductions" value={money(result.totalDeductions)} strong />
            <Line label="Net pay" value={money(result.netPay)} strong />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Yearly gross" value={money(result.annualGross)} />
            <Stat label="Yearly net" value={money(result.annualNet)} />
            <Stat label="Tax rate" value={percent(result.effectiveTaxPct)} />
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Hourly to Salary Calculator                                         */
/* ------------------------------------------------------------------ */

export function HourlyToSalaryCalculator() {
  const [hourly, setHourly] = useState("25");
  const [hours, setHours] = useState("40");
  const [weeks, setWeeks] = useState("52");

  const result = hourlyToSalary(num(hourly), num(hours), num(weeks));

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Hourly rate ($)"
              type="number"
              min={0}
              step="0.01"
              value={hourly}
              onChange={(event) => setHourly(event.target.value)}
            />
            <Input
              label="Hours each week"
              type="number"
              min={1}
              max={168}
              step="0.5"
              value={hours}
              onChange={(event) => setHours(event.target.value)}
            />
          </div>
          <Input
            label="Paid weeks each year"
            type="number"
            min={1}
            max={52}
            step={1}
            value={weeks}
            onChange={(event) => setWeeks(event.target.value)}
            hint="Use 52 for full-time work, or fewer weeks to allow for unpaid leave."
          />
          <Hint>
            A full-time year at {result.hoursPerWeek} hours a week and {result.weeksPerYear} paid
            weeks is {count(result.hoursPerWeek * result.weeksPerYear)} hours.
          </Hint>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              Yearly salary
            </p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-brand-900">
              {money(result.annual)}
            </p>
            <p className="mt-1 text-[12px] text-brand-700">
              {money(result.hourly)} an hour, {money(result.weekly)} a week
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Monthly" value={money(result.monthly)} />
            <Stat label="Twice a month" value={money(result.semiMonthly)} />
            <Stat label="Every two weeks" value={money(result.biweekly)} />
            <Stat label="Weekly" value={money(result.weekly)} />
            <Stat label="Daily (average)" value={money(result.daily)} />
            <Stat label="Hourly" value={money(result.hourly)} />
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Budget Planner                                                      */
/* ------------------------------------------------------------------ */

type BudgetRowInput = { label: string; amount: string };

const DEFAULT_BUDGET: BudgetRowInput[] = [
  { label: "Housing", amount: "1400" },
  { label: "Groceries", amount: "500" },
  { label: "Transport", amount: "220" },
  { label: "Utilities", amount: "180" },
  { label: "Insurance", amount: "160" },
  { label: "Entertainment", amount: "120" },
  { label: "Savings", amount: "500" },
];

export function BudgetPlanner() {
  const [income, setIncome] = useState("4200");
  const [rows, setRows] = useState<BudgetRowInput[]>(DEFAULT_BUDGET);

  const result = budgetSummary(
    num(income),
    rows.map((row) => ({ label: row.label, amount: num(row.amount) }))
  );
  const progress = Math.min(100, Math.max(0, result.spentPct));
  const summaryText = [
    `Monthly income: ${money(result.income)}`,
    ...result.rows.map((row) => `${row.label}: ${money(row.amount)} (${percent(row.sharePct)})`),
    `Total expenses: ${money(result.totalExpenses)}`,
    `Left after expenses: ${money(result.remaining)}`,
  ].join("\n");

  function updateRow(index: number, key: "label" | "amount", value: string) {
    setRows((current) =>
      current.map((row, item) => (item === index ? { ...row, [key]: value } : row))
    );
  }

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Input
            label="Monthly income after tax ($)"
            type="number"
            min={0}
            step="0.01"
            value={income}
            onChange={(event) => setIncome(event.target.value)}
          />

          <div className="space-y-2">
            <span className="label">Monthly expenses</span>
            {rows.map((row, index) => (
              <div key={index} className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    aria-label={`Expense ${index + 1} name`}
                    value={row.label}
                    onChange={(event) => updateRow(index, "label", event.target.value)}
                    placeholder="Category"
                  />
                </div>
                <div className="w-28 sm:w-36">
                  <Input
                    aria-label={`Expense ${index + 1} amount`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={row.amount}
                    onChange={(event) => updateRow(index, "amount", event.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <RemoveButton
                  label={`Remove expense ${index + 1}`}
                  onClick={() => setRows((current) => current.filter((_, item) => item !== index))}
                  disabled={rows.length <= 1}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => setRows((current) => [...current, { label: "", amount: "" }])}
              className="btn-secondary"
            >
              <Plus className="h-4 w-4" /> Add category
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div
            className={`rounded-2xl border px-4 py-4 ${
              result.remaining >= 0
                ? "border-brand-100 bg-brand-50"
                : "border-rose-200 bg-rose-50"
            }`}
          >
            <p
              className={`text-[11px] font-semibold tracking-wider uppercase ${
                result.remaining >= 0 ? "text-brand-600" : "text-rose-600"
              }`}
            >
              {result.remaining >= 0 ? "Left after expenses" : "Over budget by"}
            </p>
            <p
              className={`mt-1 text-3xl font-semibold tracking-tight ${
                result.remaining >= 0 ? "text-brand-900" : "text-rose-800"
              }`}
            >
              {money(Math.abs(result.remaining))}
            </p>
            <p className={`mt-1 text-[12px] ${result.remaining >= 0 ? "text-brand-700" : "text-rose-700"}`}>
              {percent(result.spentPct)} of income goes to expenses
            </p>
          </div>

          <div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${result.spentPct > 100 ? "bg-rose-500" : "bg-brand-500"}`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Stat label="Income" value={money(result.income)} />
              <Stat label="Expenses" value={money(result.totalExpenses)} />
              <Stat label="Spent" value={percent(result.spentPct)} />
              <Stat label="Savings rate" value={percent(result.savingsRatePct)} />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-slate-500">Copy the full plan as text.</span>
            <CopyButton value={summaryText} label="Copy budget" />
          </div>

          <Hint>
            Savings shows as an expense row so you pay yourself first. A negative balance means the
            plan spends more than your income.
          </Hint>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Debt Payoff Calculator                                              */
/* ------------------------------------------------------------------ */

type DebtRowInput = { name: string; balance: string; rate: string; minPayment: string };

const DEFAULT_DEBTS: DebtRowInput[] = [
  { name: "Credit card", balance: "4200", rate: "22.9", minPayment: "120" },
  { name: "Car loan", balance: "9500", rate: "6.5", minPayment: "280" },
  { name: "Student loan", balance: "12000", rate: "4.5", minPayment: "160" },
];

export function DebtPayoffCalculator() {
  const [debts, setDebts] = useState<DebtRowInput[]>(DEFAULT_DEBTS);
  const [extra, setExtra] = useState("150");

  const { avalanche, snowball } = compareDebtPayoff(
    debts.map((debt) => ({
      name: debt.name,
      balance: num(debt.balance),
      ratePct: num(debt.rate),
      minPayment: num(debt.minPayment),
    })),
    num(extra)
  );

  const plans = [
    { key: "avalanche", title: "Avalanche", note: "Pays the highest interest rate first.", plan: avalanche },
    { key: "snowball", title: "Snowball", note: "Pays the smallest balance first.", plan: snowball },
  ];
  const canCompare = avalanche.paidOff && snowball.paidOff;
  const interestSaved = Math.abs(avalanche.totalInterest - snowball.totalInterest);
  const monthsSooner = snowball.months - avalanche.months;
  const hasDebts = avalanche.months > 0 || snowball.months > 0;

  function updateDebt(index: number, key: keyof DebtRowInput, value: string) {
    setDebts((current) =>
      current.map((debt, item) => (item === index ? { ...debt, [key]: value } : debt))
    );
  }

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="space-y-2">
            <span className="label">Your debts</span>
            {debts.map((debt, index) => (
              <div key={index} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <Input
                      aria-label={`Debt ${index + 1} name`}
                      value={debt.name}
                      onChange={(event) => updateDebt(index, "name", event.target.value)}
                      placeholder="e.g. Credit card"
                    />
                  </div>
                  <RemoveButton
                    label={`Remove debt ${index + 1}`}
                    onClick={() => setDebts((current) => current.filter((_, item) => item !== index))}
                    disabled={debts.length <= 1}
                  />
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <Input
                    aria-label={`Debt ${index + 1} balance`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={debt.balance}
                    onChange={(event) => updateDebt(index, "balance", event.target.value)}
                    placeholder="Balance $"
                  />
                  <Input
                    aria-label={`Debt ${index + 1} interest rate`}
                    type="number"
                    min={0}
                    step="0.1"
                    value={debt.rate}
                    onChange={(event) => updateDebt(index, "rate", event.target.value)}
                    placeholder="APR %"
                  />
                  <Input
                    aria-label={`Debt ${index + 1} minimum payment`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={debt.minPayment}
                    onChange={(event) => updateDebt(index, "minPayment", event.target.value)}
                    placeholder="Min $"
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setDebts((current) => [...current, { name: "", balance: "", rate: "", minPayment: "" }])
              }
              className="btn-secondary"
            >
              <Plus className="h-4 w-4" /> Add debt
            </button>
          </div>

          <Input
            label="Extra payment each month ($)"
            type="number"
            min={0}
            step="0.01"
            value={extra}
            onChange={(event) => setExtra(event.target.value)}
            hint="Any amount above the minimum payments. Cleared minimums roll into the next month."
          />
          <Hint>
            Each month the tool adds interest, pays the minimums, then sends all extra money to one
            target debt. Results are estimates with a flat monthly rate.
          </Hint>
        </div>

        <div className="space-y-4">
          {!hasDebts && (
            <p className="text-sm text-slate-500">Add a debt with a balance and a minimum payment to see a plan.</p>
          )}

          {plans.map(({ key, title, note, plan }) => (
            <div key={key} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{title}</p>
                  <p className="text-[11px] text-slate-500">{note}</p>
                </div>
                <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
                  {monthsLabel(plan.months)}
                </span>
              </div>

              {plan.paidOff ? (
                <>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <Stat label="Total interest" value={money(plan.totalInterest)} />
                    <Stat label="Total paid" value={money(plan.totalPaid)} />
                  </div>
                  {plan.order.length > 0 && (
                    <ol className="mt-3 space-y-1 text-[12px] text-slate-600">
                      {plan.order.map((item, index) => (
                        <li key={`${item.name}-${index}`} className="flex justify-between gap-2">
                          <span>
                            {index + 1}. {item.name}
                          </span>
                          <span className="shrink-0 text-slate-400">{monthsLabel(item.month)}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              ) : (
                <p className="mt-3 text-[12px] leading-5 text-rose-700">
                  The payments do not cover the interest, so this plan never pays off the debt. Raise
                  a minimum payment or add more extra money each month.
                </p>
              )}
            </div>
          ))}

          {canCompare && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
              {interestSaved > 0.005 ? (
                <>
                  Avalanche saves <span className="font-semibold text-slate-900">{money(interestSaved)}</span> in
                  interest compared with Snowball
                  {monthsSooner > 0 ? ` and finishes ${monthsLabel(monthsSooner)} sooner` : ""}.
                </>
              ) : (
                <>
                  Both plans cost the same in interest
                  {avalanche.months === snowball.months ? " and take the same time." : "."}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Break-Even Calculator                                               */
/* ------------------------------------------------------------------ */

export function BreakEvenCalculator() {
  const [fixedCosts, setFixedCosts] = useState("3000");
  const [price, setPrice] = useState("40");
  const [variable, setVariable] = useState("15");

  const result = breakEvenResult({
    fixedCosts: num(fixedCosts),
    pricePerUnit: num(price),
    variableCostPerUnit: num(variable),
  });

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Input
            label="Fixed costs ($)"
            type="number"
            min={0}
            step="0.01"
            value={fixedCosts}
            onChange={(event) => setFixedCosts(event.target.value)}
            hint="Rent, tools, salaries and other costs that do not change with each sale."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Price per unit ($)"
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
            <Input
              label="Variable cost per unit ($)"
              type="number"
              min={0}
              step="0.01"
              value={variable}
              onChange={(event) => setVariable(event.target.value)}
              hint="Materials, fees and shipping for each unit."
            />
          </div>
          <Hint>
            The contribution margin is the price minus the variable cost. Break-even units are the
            fixed costs divided by that margin, rounded up to whole units.
          </Hint>
        </div>

        <div className="space-y-4">
          {result.feasible ? (
            <>
              <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
                <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
                  Units to break even
                </p>
                <p className="mt-1 text-3xl font-semibold tracking-tight text-brand-900">
                  {count(result.wholeUnits)} units
                </p>
                <p className="mt-1 text-[12px] text-brand-700">
                  Sales of {money(result.breakEvenRevenue)} cover all fixed costs.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Stat label="Contribution margin" value={money(result.contributionMargin)} />
                <Stat label="Margin rate" value={percent(result.marginPct)} />
                <Stat label="Exact break-even units" value={count(result.breakEvenUnits)} />
                <Stat label="Break-even sales" value={money(result.breakEvenRevenue)} />
              </div>
            </>
          ) : (
            <ErrorNote message="The selling price must be higher than the cost per unit, or the break-even point cannot be reached." />
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Rental Property Calculator                                          */
/* ------------------------------------------------------------------ */

export function RentalPropertyCalculator() {
  const [rent, setRent] = useState("2000");
  const [otherIncome, setOtherIncome] = useState("0");
  const [vacancy, setVacancy] = useState("5");
  const [management, setManagement] = useState("8");
  const [maintenance, setMaintenance] = useState("5");
  const [mortgage, setMortgage] = useState("1100");
  const [propertyTax, setPropertyTax] = useState("3000");
  const [insurance, setInsurance] = useState("1200");
  const [hoa, setHoa] = useState("0");
  const [otherExpenses, setOtherExpenses] = useState("0");

  const result = rentalResult({
    monthlyRent: num(rent),
    otherMonthlyIncome: num(otherIncome),
    vacancyPct: num(vacancy),
    managementPct: num(management),
    maintenancePct: num(maintenance),
    monthlyMortgage: num(mortgage),
    propertyTaxAnnual: num(propertyTax),
    insuranceAnnual: num(insurance),
    hoaMonthly: num(hoa),
    otherMonthlyExpenses: num(otherExpenses),
  });

  const positive = result.monthlyCashFlow >= 0;

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Monthly rent ($)" type="number" min={0} step="0.01" value={rent} onChange={(event) => setRent(event.target.value)} />
            <Input label="Other monthly income ($)" type="number" min={0} step="0.01" value={otherIncome} onChange={(event) => setOtherIncome(event.target.value)} hint="Parking, laundry or fees." />
            <Input label="Vacancy rate (%)" type="number" min={0} max={100} step="0.5" value={vacancy} onChange={(event) => setVacancy(event.target.value)} />
            <Input label="Property management (%)" type="number" min={0} max={100} step="0.5" value={management} onChange={(event) => setManagement(event.target.value)} />
            <Input label="Maintenance (% of income)" type="number" min={0} max={100} step="0.5" value={maintenance} onChange={(event) => setMaintenance(event.target.value)} />
            <Input label="Mortgage payment ($ a month)" type="number" min={0} step="0.01" value={mortgage} onChange={(event) => setMortgage(event.target.value)} />
            <Input label="Property tax ($ a year)" type="number" min={0} step="0.01" value={propertyTax} onChange={(event) => setPropertyTax(event.target.value)} />
            <Input label="Insurance ($ a year)" type="number" min={0} step="0.01" value={insurance} onChange={(event) => setInsurance(event.target.value)} />
            <Input label="HOA ($ a month)" type="number" min={0} step="0.01" value={hoa} onChange={(event) => setHoa(event.target.value)} />
            <Input label="Other monthly expenses ($)" type="number" min={0} step="0.01" value={otherExpenses} onChange={(event) => setOtherExpenses(event.target.value)} />
          </div>
          <Hint>
            Vacancy is lost rent for empty weeks. Management and maintenance apply to the rent after
            vacancy. Tax and insurance are split into monthly amounts.
          </Hint>
        </div>

        <div className="space-y-4">
          <div
            className={`rounded-2xl border px-4 py-4 ${
              positive ? "border-brand-100 bg-brand-50" : "border-rose-200 bg-rose-50"
            }`}
          >
            <p
              className={`text-[11px] font-semibold tracking-wider uppercase ${
                positive ? "text-brand-600" : "text-rose-600"
              }`}
            >
              Monthly cash flow
            </p>
            <p
              className={`mt-1 text-3xl font-semibold tracking-tight ${
                positive ? "text-brand-900" : "text-rose-800"
              }`}
            >
              {money(result.monthlyCashFlow)}
            </p>
            <p className={`mt-1 text-[12px] ${positive ? "text-brand-700" : "text-rose-700"}`}>
              {money(result.annualCashFlow)} a year after all expenses
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Effective monthly income" value={money(result.effectiveIncome)} />
            <Stat label="Total monthly expenses" value={money(result.totalExpenses)} />
            <Stat label="Net operating income" value={`${money(result.netOperatingIncome)} a year`} />
            <Stat label="Annual cash flow" value={money(result.annualCashFlow)} />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
            <Line label="Gross monthly income" value={money(result.grossMonthlyIncome)} />
            {result.vacancyLoss > 0 && <Line label="Vacancy loss" value={`− ${money(result.vacancyLoss)}`} />}
            <Line label="Effective income" value={money(result.effectiveIncome)} />
            {result.management > 0 && <Line label="Property management" value={`− ${money(result.management)}`} />}
            {result.maintenance > 0 && <Line label="Maintenance" value={`− ${money(result.maintenance)}`} />}
            {result.propertyTax > 0 && <Line label="Property tax" value={`− ${money(result.propertyTax)}`} />}
            {result.insurance > 0 && <Line label="Insurance" value={`− ${money(result.insurance)}`} />}
            {result.hoa > 0 && <Line label="HOA" value={`− ${money(result.hoa)}`} />}
            {result.otherExpenses > 0 && <Line label="Other expenses" value={`− ${money(result.otherExpenses)}`} />}
            {result.mortgage > 0 && <Line label="Mortgage" value={`− ${money(result.mortgage)}`} />}
            <Line label="Total expenses" value={`− ${money(result.totalExpenses)}`} strong />
            <Line label="Monthly cash flow" value={money(result.monthlyCashFlow)} strong />
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Currency Converter                                                  */
/* ------------------------------------------------------------------ */

type RateStatus = { kind: "reference" | "loading" | "live" | "error"; date: string };

export function CurrencyConverter() {
  const [amountValue, setAmountValue] = useState("100");
  const [from, setFrom] = useState("USD");
  const [to, setTo] = useState("EUR");
  const [rates, setRates] = useState<Record<string, number>>(REFERENCE_RATES);
  const [status, setStatus] = useState<RateStatus>({ kind: "reference", date: "" });

  const options = CURRENCIES.map((currency) => ({
    value: currency.code,
    label: `${currency.code} — ${currency.name}`,
  }));
  const converted = convertCurrency(num(amountValue), from, to, rates);
  const forward = exchangeRate(from, to, rates);
  const backward = exchangeRate(to, from, rates);

  async function updateRates() {
    setStatus({ kind: "loading", date: "" });
    try {
      const response = await fetch("https://api.frankfurter.dev/v2/rates?base=usd");
      if (!response.ok) throw new Error("Rate request failed");
      const payload: unknown = await response.json();
      const parsed = parseRateRows(payload);
      if (!parsed) throw new Error("Rate list is empty");
      setRates(parsed.rates);
      setStatus({ kind: "live", date: parsed.date });
    } catch {
      setStatus({ kind: "error", date: "" });
    }
  }

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Input
            label="Amount"
            type="number"
            min={0}
            step="0.01"
            value={amountValue}
            onChange={(event) => setAmountValue(event.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <Select label="From" value={from} onChange={(event) => setFrom(event.target.value)} options={options} />
            <button
              type="button"
              onClick={() => {
                setFrom(to);
                setTo(from);
              }}
              className="mb-0.5 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:text-brand-600"
              aria-label="Swap currencies"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
            <Select label="To" value={to} onChange={(event) => setTo(event.target.value)} options={options} />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={updateRates}
              disabled={status.kind === "loading"}
              className="btn-secondary"
            >
              <RefreshCw className="h-4 w-4" />
              {status.kind === "loading" ? "Loading rates…" : "Update live rates"}
            </button>
            {status.kind === "live" && (
              <span className="text-[11px] text-slate-500">
                Live rates{status.date ? ` dated ${status.date}` : ""} from Frankfurter.
              </span>
            )}
          </div>

          {status.kind === "reference" && (
            <Hint>
              Reference rates from December 2026 give rough estimates. Press Update live rates to
              load daily rates from Frankfurter, a free no-key service that uses central bank data.
            </Hint>
          )}
          {status.kind === "error" && (
            <ErrorNote message="Could not load live rates. Check your connection and try again. The rates shown here are still used." />
          )}
          {status.kind === "live" && (
            <Hint>
              Live rates update on working days. Reload the page to go back to the built-in
              reference rates. Rates are for information only.
            </Hint>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              Converted amount
            </p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-brand-900">
              {converted === null ? "—" : formatCurrencyAmount(converted, to)}
            </p>
            <p className="mt-1 text-[12px] text-brand-700">
              {formatCurrencyAmount(num(amountValue), from)} ={" "}
              {converted === null ? "—" : formatCurrencyAmount(converted, to)}
            </p>
          </div>

          {forward !== null && backward !== null && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Stat label={`1 ${from} =`} value={`${rateText(forward)} ${to}`} />
              <Stat label={`1 ${to} =`} value={`${rateText(backward)} ${from}`} />
            </div>
          )}

          {converted === null && (
            <ErrorNote message="No rate is available for this currency pair. Choose another currency, or update the live rates." />
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Subscription Cost Calculator                                        */
/* ------------------------------------------------------------------ */

type SubscriptionRowInput = { name: string; cost: string; cycle: BillingCycle };

const DEFAULT_SUBSCRIPTIONS: SubscriptionRowInput[] = [
  { name: "Streaming video", cost: "15.99", cycle: "monthly" },
  { name: "Music", cost: "10.99", cycle: "monthly" },
  { name: "Cloud storage", cost: "99", cycle: "yearly" },
];

export function SubscriptionCostCalculator() {
  const [rows, setRows] = useState<SubscriptionRowInput[]>(DEFAULT_SUBSCRIPTIONS);

  const result = subscriptionSummary(
    rows.map((row) => ({ name: row.name, cost: num(row.cost), cycle: row.cycle }))
  );

  function updateRow(index: number, key: "name" | "cost" | "cycle", value: string) {
    setRows((current) =>
      current.map((row, item) => (item === index ? { ...row, [key]: value } : row))
    );
  }

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="space-y-2">
            <span className="label">Your subscriptions</span>
            {rows.map((row, index) => (
              <div key={index} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <Input
                      aria-label={`Subscription ${index + 1} name`}
                      value={row.name}
                      onChange={(event) => updateRow(index, "name", event.target.value)}
                      placeholder="e.g. Streaming video"
                    />
                  </div>
                  <RemoveButton
                    label={`Remove subscription ${index + 1}`}
                    onClick={() => setRows((current) => current.filter((_, item) => item !== index))}
                    disabled={rows.length <= 1}
                  />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Input
                    aria-label={`Subscription ${index + 1} price`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={row.cost}
                    onChange={(event) => updateRow(index, "cost", event.target.value)}
                    placeholder="Price $"
                  />
                  <Select
                    aria-label={`Subscription ${index + 1} billing cycle`}
                    value={row.cycle}
                    onChange={(event) => updateRow(index, "cycle", event.target.value)}
                    options={BILLING_CYCLES}
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setRows((current) => [...current, { name: "", cost: "", cycle: "monthly" }])
              }
              className="btn-secondary"
            >
              <Plus className="h-4 w-4" /> Add subscription
            </button>
          </div>
          <Hint>
            Each price is changed into a monthly and a yearly amount. A weekly charge counts as 52
            payments a year, a quarterly charge as 4.
          </Hint>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              Yearly subscription cost
            </p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-brand-900">
              {money(result.yearlyTotal)}
            </p>
            <p className="mt-1 text-[12px] text-brand-700">
              {money(result.monthlyTotal)} a month over {result.count}{" "}
              {result.count === 1 ? "subscription" : "subscriptions"}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Monthly total" value={money(result.monthlyTotal)} />
            <Stat label="Yearly total" value={money(result.yearlyTotal)} />
            <Stat label="Subscriptions" value={count(result.count)} />
          </div>

          {result.rows.length > 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
              {result.rows.map((row, index) => (
                <div
                  key={`${row.name}-${index}`}
                  className="flex items-center justify-between gap-3 py-1 text-slate-600"
                >
                  <span className="min-w-0 truncate">{row.name}</span>
                  <span className="shrink-0 tabular-nums text-slate-800">
                    {money(row.monthly)}/mo · {money(row.yearly)}/yr
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Add a subscription with a price to see the cost.</p>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}
