"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { CopyButton, ErrorNote, Hint, Input, Segmented, Select, Stat, Toggle, ToolPanel } from "./ui";
import {
  ageResult,
  compoundResult,
  dateDifference,
  discountResult,
  durationFromParts,
  loanPayment,
  mortgageResult,
  timeResult,
  tipResult,
} from "@/lib/everyday-tools";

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
  return `${safe.toFixed(safe % 1 === 0 ? 0 : 2)}%`;
}

function count(value: number): string {
  return (Number.isFinite(value) ? value : 0).toLocaleString("en-US");
}

function todayIso(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/* ------------------------------------------------------------------ */
/* Age Calculator                                                      */
/* ------------------------------------------------------------------ */

export function AgeCalculator() {
  const [birth, setBirth] = useState("1990-06-15");
  const [asOf, setAsOf] = useState("");
  const effectiveAsOf = asOf || todayIso();
  const result = ageResult(birth, effectiveAsOf);

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Input label="Date of birth" type="date" value={birth} max={effectiveAsOf} onChange={(event) => setBirth(event.target.value)} />
          <Input
            label="Age on this date"
            type="date"
            value={asOf}
            onChange={(event) => setAsOf(event.target.value)}
            hint="Leave empty to use today."
          />
          <Hint>Age counts full years, then full months, then days. A 29 February birthday falls on 28 February in common years.</Hint>
        </div>

        <div className="space-y-4">
          {result ? (
            <>
              <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
                <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Exact age</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-brand-900 sm:text-3xl">
                  {result.years} years, {result.months} months, {result.days} days
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Stat label="Total months" value={count(result.totalMonths)} />
                <Stat label="Total weeks" value={count(result.totalWeeks)} />
                <Stat label="Total days" value={count(result.totalDays)} />
                <Stat label="Total hours" value={count(result.totalHours)} />
                <Stat label="Next birthday in" value={`${count(result.nextBirthdayDays)} days`} />
                <Stat label="Next birthday" value={`${result.nextBirthdayDate} (${result.weekday})`} />
              </div>
            </>
          ) : (
            <ErrorNote message="Enter a birth date. It must be on or before the age date." />
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Date Difference Calculator                                          */
/* ------------------------------------------------------------------ */

export function DateDifferenceCalculator() {
  const [start, setStart] = useState("2026-01-01");
  const [end, setEnd] = useState("2026-12-31");
  const result = dateDifference(start, end);
  const forward = result ? result.totalDays >= 0 : false;

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Input label="Start date" type="date" value={start} onChange={(event) => setStart(event.target.value)} />
          <Input label="End date" type="date" value={end} onChange={(event) => setEnd(event.target.value)} />
          <Hint>Both dates count. Weekdays are Monday to Friday. The order of the dates does not change the answer.</Hint>
        </div>

        <div className="space-y-4">
          {result ? (
            <>
              <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
                <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Days between</p>
                <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-900">{count(result.totalDays)}</p>
                <p className="mt-1 text-[12px] text-brand-700">
                  {result.years} years, {result.months} months, {result.days} days · {forward ? "forward" : "same order"}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Stat label="Weeks" value={`${count(result.weeks)} weeks, ${result.extraDays} days`} />
                <Stat label="Business days" value={count(result.businessDays)} />
                <Stat label="Calendar years" value={count(result.years)} />
                <Stat label="Calendar months and days" value={`${result.months} months, ${result.days} days`} />
              </div>
            </>
          ) : (
            <ErrorNote message="Enter a valid start date and end date." />
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Time Calculator                                                     */
/* ------------------------------------------------------------------ */

export function TimeCalculator() {
  const [operation, setOperation] = useState<"add" | "subtract">("add");
  const [rows, setRows] = useState(["1:30", "0:45"]);
  const [hoursInput, setHoursInput] = useState("2");
  const [minutesInput, setMinutesInput] = useState("15");
  const result = timeResult(rows, operation);
  const converted = durationFromParts(num(hoursInput), num(minutesInput));

  function updateRow(index: number, value: string) {
    setRows((current) => current.map((row, item) => (item === index ? value : row)));
  }

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Segmented
            label="Operation"
            value={operation}
            onChange={(value) => setOperation(value as "add" | "subtract")}
            options={[
              { value: "add", label: "Add times" },
              { value: "subtract", label: "Subtract times" },
            ]}
          />
          <div className="space-y-3">
            {rows.map((row, index) => (
              <div key={index} className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label={index === 0 ? "First duration" : `Duration ${index + 1}`}
                    value={row}
                    onChange={(event) => updateRow(index, event.target.value)}
                    placeholder="1:30 or 1h 30m"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setRows((current) => current.filter((_, item) => item !== index))}
                  disabled={rows.length <= 1}
                  className="mb-0.5 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={`Remove duration ${index + 1}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setRows((current) => [...current, ""])}
            className="btn-secondary"
          >
            <Plus className="h-4 w-4" /> Add duration
          </button>
          <Hint>
            Type a duration as hours:minutes (1:30), hours and minutes (1h 30m), minutes (90m) or seconds (45s). A plain
            number counts as minutes. Subtract takes the first duration minus the rest.
          </Hint>
        </div>

        <div className="space-y-4">
          {result.valid ? (
            <>
              <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
                <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Result</p>
                <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-900">{result.clock}</p>
                <p className="mt-1 text-[12px] text-brand-700">
                  {result.hours} hours and {result.minutes} minutes
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Stat label="Decimal hours" value={String(result.decimalHours)} />
                <Stat label="Total minutes" value={String(result.totalMinutes)} />
              </div>
            </>
          ) : (
            <ErrorNote message="Enter at least one valid duration, such as 1:30 or 1h 30m." />
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-sm font-semibold text-slate-800">Convert hours and minutes</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Input label="Hours" type="number" step="1" value={hoursInput} onChange={(event) => setHoursInput(event.target.value)} />
              <Input label="Minutes" type="number" step="1" value={minutesInput} onChange={(event) => setMinutesInput(event.target.value)} />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Stat label="Total minutes" value={String(converted.totalMinutes)} />
              <Stat label="Decimal hours" value={String(converted.decimalHours)} />
              <Stat label="Seconds" value={count(converted.totalMinutes * 60)} />
            </div>
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Discount Calculator                                                 */
/* ------------------------------------------------------------------ */

export function DiscountCalculator() {
  const [price, setPrice] = useState("120");
  const [discount, setDiscount] = useState("25");
  const [extra, setExtra] = useState("");
  const [tax, setTax] = useState("");
  const result = discountResult({
    price: num(price),
    discountPct: num(discount),
    extraDiscountPct: num(extra),
    taxPct: num(tax),
  });

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Original price ($)" type="number" min={0} step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} />
            <Input label="Discount (%)" type="number" min={0} max={100} step="0.1" value={discount} onChange={(event) => setDiscount(event.target.value)} />
            <Input
              label="Extra discount (%)"
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={extra}
              onChange={(event) => setExtra(event.target.value)}
              placeholder="0"
              hint="Applied to the price after the first discount."
            />
            <Input
              label="Sales tax (%)"
              type="number"
              min={0}
              step="0.01"
              value={tax}
              onChange={(event) => setTax(event.target.value)}
              placeholder="0"
              hint="Added to the sale price."
            />
          </div>
          <Hint>Two discounts do not add up. 25% off then 10% off is 32.5% off in total.</Hint>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Sale price</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-900">{money(result.finalPrice)}</p>
            <p className="mt-1 text-[12px] text-brand-700">Before tax</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="You save" value={money(result.discountAmount)} />
            <Stat label="Effective discount" value={percent(result.savingsPct)} />
            <Stat label="Tax" value={money(result.taxAmount)} />
            <Stat label="Total at checkout" value={money(result.totalWithTax)} />
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Tip Calculator                                                      */
/* ------------------------------------------------------------------ */

export function TipCalculator() {
  const [bill, setBill] = useState("86.40");
  const [tipPct, setTipPct] = useState("18");
  const [people, setPeople] = useState("3");
  const [roundUp, setRoundUp] = useState(false);
  const result = tipResult({
    bill: num(bill),
    tipPct: num(tipPct),
    people: num(people),
    roundUp,
  });

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label="Bill ($)" type="number" min={0} step="0.01" value={bill} onChange={(event) => setBill(event.target.value)} />
            <Input label="Tip (%)" type="number" min={0} step="0.5" value={tipPct} onChange={(event) => setTipPct(event.target.value)} />
            <Input label="People" type="number" min={1} step="1" value={people} onChange={(event) => setPeople(event.target.value)} />
          </div>
          <Toggle label="Round up each share to a whole dollar" checked={roundUp} onChange={setRoundUp} />
          <Hint>Tip is a percent of the bill before tax. Each share is the bill plus tip, divided by the number of people.</Hint>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Each person pays</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-900">{money(result.perPerson)}</p>
            <p className="mt-1 text-[12px] text-brand-700">
              {result.people} {result.people === 1 ? "person" : "people"}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Tip" value={money(result.tip)} />
            <Stat label="Total" value={money(result.total)} />
            <Stat label="Tip per person" value={money(result.tipPerPerson)} />
            <Stat label="Actual tip rate" value={percent(result.effectiveTipPct)} />
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Loan Payment Calculator                                             */
/* ------------------------------------------------------------------ */

export function LoanPaymentCalculator() {
  const [amount, setAmount] = useState("25000");
  const [rate, setRate] = useState("7.5");
  const [years, setYears] = useState("5");
  const result = loanPayment({
    principal: num(amount),
    annualRatePct: num(rate),
    years: num(years),
  });

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Input label="Loan amount ($)" type="number" min={0} step="100" value={amount} onChange={(event) => setAmount(event.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Annual interest rate (%)" type="number" min={0} step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} />
            <Input label="Term (years)" type="number" min={1} max={60} step="1" value={years} onChange={(event) => setYears(event.target.value)} />
          </div>
          <Hint>
            This is a fixed-rate loan with monthly payments. It does not include fees, insurance or late charges. A 0% rate
            splits the amount into equal payments.
          </Hint>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Monthly payment</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-900">{money(result.monthlyPayment)}</p>
            <p className="mt-1 text-[12px] text-brand-700">{count(result.payments)} monthly payments</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Total paid" value={money(result.totalPaid)} />
            <Stat label="Total interest" value={money(result.totalInterest)} />
            <Stat label="Loan amount" value={money(result.principal)} />
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Mortgage Calculator                                                 */
/* ------------------------------------------------------------------ */

export function MortgageCalculator() {
  const [homePrice, setHomePrice] = useState("400000");
  const [downMode, setDownMode] = useState<"amount" | "percent">("percent");
  const [downValue, setDownValue] = useState("20");
  const [rate, setRate] = useState("6.5");
  const [term, setTerm] = useState("30");
  const [taxPct, setTaxPct] = useState("1.2");
  const [insurance, setInsurance] = useState("1500");
  const [hoa, setHoa] = useState("0");
  const [pmiPct, setPmiPct] = useState("0.5");

  const price = num(homePrice);
  const downPayment = downMode === "percent" ? (price * num(downValue)) / 100 : num(downValue);
  const result = mortgageResult({
    homePrice: price,
    downPayment,
    annualRatePct: num(rate),
    termYears: num(term),
    propertyTaxPct: num(taxPct),
    insuranceAnnual: num(insurance),
    hoaMonthly: num(hoa),
    pmiPct: num(pmiPct),
  });

  const breakdown = [
    { label: "Principal and interest", amount: result.monthlyPrincipalInterest },
    { label: "Property tax", amount: result.monthlyPropertyTax },
    { label: "Home insurance", amount: result.monthlyInsurance },
    { label: "HOA", amount: result.monthlyHoa },
    { label: "PMI", amount: result.monthlyPmi },
  ];

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Home price ($)" type="number" min={0} step="1000" value={homePrice} onChange={(event) => setHomePrice(event.target.value)} />
            <div>
              <label className="label">Down payment</label>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Input
                    type="number"
                    min={0}
                    step={downMode === "percent" ? "0.5" : "1000"}
                    value={downValue}
                    onChange={(event) => setDownValue(event.target.value)}
                    aria-label={downMode === "percent" ? "Down payment percent" : "Down payment amount"}
                  />
                </div>
                <Segmented
                  label="Down payment unit"
                  value={downMode}
                  onChange={(value) => {
                    const next = value as "amount" | "percent";
                    if (next === downMode) return;
                    if (next === "amount") {
                      setDownValue(String(Math.round(downPayment)));
                    } else {
                      setDownValue(price > 0 ? String(Math.round((downPayment / price) * 1000) / 10) : "0");
                    }
                    setDownMode(next);
                  }}
                  options={[
                    { value: "percent", label: "%" },
                    { value: "amount", label: "$" },
                  ]}
                />
              </div>
            </div>
            <Input label="Interest rate (%)" type="number" min={0} step="0.01" value={rate} onChange={(event) => setRate(event.target.value)} />
            <Select
              label="Term"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              options={[
                { value: "30", label: "30 years" },
                { value: "20", label: "20 years" },
                { value: "15", label: "15 years" },
                { value: "10", label: "10 years" },
              ]}
            />
            <Input label="Property tax (% per year)" type="number" min={0} step="0.05" value={taxPct} onChange={(event) => setTaxPct(event.target.value)} />
            <Input label="Home insurance ($ per year)" type="number" min={0} step="50" value={insurance} onChange={(event) => setInsurance(event.target.value)} />
            <Input label="HOA ($ per month)" type="number" min={0} step="10" value={hoa} onChange={(event) => setHoa(event.target.value)} />
            <Input
              label="PMI (% of loan per year)"
              type="number"
              min={0}
              step="0.05"
              value={pmiPct}
              onChange={(event) => setPmiPct(event.target.value)}
              hint="Charged while the down payment is under 20% of the home price."
            />
          </div>
          <Hint>This is an estimate. It does not include closing costs, maintenance or local mortgage insurance rules.</Hint>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Estimated monthly payment</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-900">{money(result.totalMonthly)}</p>
            <p className="mt-1 text-[12px] text-brand-700">
              {money(result.monthlyPrincipalInterest)} principal and interest
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Monthly breakdown</p>
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              {breakdown.map((line) => (
                <li key={line.label} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-slate-600">{line.label}</span>
                  <span className="font-medium text-slate-900">{money(line.amount)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Loan amount" value={money(result.loanAmount)} />
            <Stat label="Down payment" value={`${money(result.downPayment)} (${percent(result.downPaymentPct)})`} />
            <Stat label="Loan-to-value" value={percent(result.ltvPct)} />
            <Stat label="Total interest" value={money(result.totalInterest)} />
            <Stat label="Total cost over term" value={money(result.totalCost)} />
            <Stat label="Payments" value={count(result.payments)} />
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Compound Interest Calculator                                        */
/* ------------------------------------------------------------------ */

const COMPOUND_OPTIONS = [
  { value: "1", label: "Annually" },
  { value: "2", label: "Semiannually" },
  { value: "4", label: "Quarterly" },
  { value: "12", label: "Monthly" },
  { value: "365", label: "Daily" },
];

export function CompoundInterestCalculator() {
  const [principal, setPrincipal] = useState("10000");
  const [rate, setRate] = useState("7");
  const [years, setYears] = useState("10");
  const [frequency, setFrequency] = useState("12");
  const [contribution, setContribution] = useState("200");
  const result = compoundResult({
    principal: num(principal),
    annualRatePct: num(rate),
    years: num(years),
    compoundsPerYear: num(frequency),
    monthlyContribution: num(contribution),
  });

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,340px)_1fr]">
        <div className="space-y-4">
          <Input label="Starting amount ($)" type="number" min={0} step="100" value={principal} onChange={(event) => setPrincipal(event.target.value)} />
          <Input label="Annual interest rate (%)" type="number" min={0} step="0.1" value={rate} onChange={(event) => setRate(event.target.value)} />
          <Input label="Years" type="number" min={0} max={60} step="1" value={years} onChange={(event) => setYears(event.target.value)} />
          <Select label="Compounds per year" value={frequency} onChange={(event) => setFrequency(event.target.value)} options={COMPOUND_OPTIONS} />
          <Input
            label="Monthly contribution ($)"
            type="number"
            min={0}
            step="10"
            value={contribution}
            onChange={(event) => setContribution(event.target.value)}
            hint="Added at the end of each month."
          />
          <Hint>Interest is added to the balance, so later interest grows on earlier interest. No taxes or fees are included.</Hint>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Final balance</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-900">{money(result.finalBalance)}</p>
            <p className="mt-1 text-[12px] text-brand-700">After {result.years} years</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Total paid in" value={money(result.totalContributions)} />
            <Stat label="Interest earned" value={money(result.interestEarned)} />
            <Stat label="Effective yearly rate" value={percent(result.effectiveAnnualRatePct)} />
          </div>

          {result.schedule.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                <p className="text-sm font-semibold text-slate-800">Growth by year</p>
                <CopyButton
                  value={[
                    "Year,Balance,Paid in,Interest",
                    ...result.schedule.map((row) => `${row.year},${row.balance},${row.contributed},${row.interest}`),
                  ].join("\n")}
                  label="Copy table"
                />
              </div>
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="sticky top-0 bg-white text-[10px] tracking-wider text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Year</th>
                      <th className="px-4 py-2 font-semibold">Balance</th>
                      <th className="px-4 py-2 font-semibold">Paid in</th>
                      <th className="px-4 py-2 font-semibold">Interest</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.schedule.map((row) => (
                      <tr key={row.year}>
                        <td className="px-4 py-2 text-slate-600">{row.year}</td>
                        <td className="px-4 py-2 font-medium text-slate-900">{money(row.balance)}</td>
                        <td className="px-4 py-2 text-slate-700">{money(row.contributed)}</td>
                        <td className="px-4 py-2 text-emerald-700">{money(row.interest)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}
