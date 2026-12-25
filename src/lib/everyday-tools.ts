/**
 * Client-safe helpers for the everyday calculators (age, dates, time,
 * discounts, tips, loans, mortgages and compound interest). No database or
 * browser APIs live here so the same code runs in tests.
 */

function round(value: number, places = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function clampPct(value: number | undefined): number {
  return Math.min(100, Math.max(0, Number(value) || 0));
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

export type DateParts = { year: number; month: number; day: number };

const MS_PER_DAY = 86_400_000;

/** Reads a YYYY-MM-DD date and rejects days that do not exist. */
export function parseDateParts(value: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec((value ?? "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function partsToUtc(parts: DateParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

function isoFromParts(parts: DateParts): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(parts.year).padStart(4, "0")}-${pad(parts.month)}-${pad(parts.day)}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addMonthsClamped(parts: DateParts, monthsToAdd: number): DateParts {
  const total = parts.year * 12 + (parts.month - 1) + monthsToAdd;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12 + 1;
  return { year, month, day: Math.min(parts.day, daysInMonth(year, month)) };
}

/** Calendar difference from an earlier date to a later date. */
export function calendarDiff(
  earlier: DateParts,
  later: DateParts
): { years: number; months: number; days: number } {
  let months = Math.max(0, (later.year - earlier.year) * 12 + (later.month - earlier.month));
  let anchor = addMonthsClamped(earlier, months);
  if (partsToUtc(anchor) > partsToUtc(later)) {
    months -= 1;
    anchor = addMonthsClamped(earlier, months);
  }
  const days = Math.round((partsToUtc(later) - partsToUtc(anchor)) / MS_PER_DAY);
  return { years: Math.floor(months / 12), months: months % 12, days };
}

export type AgeResult = {
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  totalWeeks: number;
  totalDays: number;
  totalHours: number;
  nextBirthdayDays: number;
  nextBirthdayDate: string;
  weekday: string;
};

function birthdayInYear(birth: DateParts, year: number): DateParts {
  return { year, month: birth.month, day: Math.min(birth.day, daysInMonth(year, birth.month)) };
}

/** Exact age on a date. Returns null when a date is invalid or the birth date is later. */
export function ageResult(birthValue: string, asOfValue: string): AgeResult | null {
  const birth = parseDateParts(birthValue);
  const asOf = parseDateParts(asOfValue);
  if (!birth || !asOf) return null;
  const birthUtc = partsToUtc(birth);
  const asOfUtc = partsToUtc(asOf);
  if (birthUtc > asOfUtc) return null;

  const diff = calendarDiff(birth, asOf);
  const totalDays = Math.round((asOfUtc - birthUtc) / MS_PER_DAY);

  let next = birthdayInYear(birth, asOf.year);
  if (partsToUtc(next) < asOfUtc) next = birthdayInYear(birth, asOf.year + 1);
  const nextBirthdayDays = Math.round((partsToUtc(next) - asOfUtc) / MS_PER_DAY);
  const weekday = new Date(partsToUtc(next)).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });

  return {
    years: diff.years,
    months: diff.months,
    days: diff.days,
    totalMonths: diff.years * 12 + diff.months,
    totalWeeks: Math.floor(totalDays / 7),
    totalDays,
    totalHours: totalDays * 24,
    nextBirthdayDays,
    nextBirthdayDate: isoFromParts(next),
    weekday,
  };
}

export type DateDiffResult = {
  totalDays: number;
  weeks: number;
  extraDays: number;
  businessDays: number;
  years: number;
  months: number;
  days: number;
};

/** Days between two dates, counted in whole calendar days. Order does not matter. */
export function dateDifference(startValue: string, endValue: string): DateDiffResult | null {
  const start = parseDateParts(startValue);
  const end = parseDateParts(endValue);
  if (!start || !end) return null;
  const startUtc = partsToUtc(start);
  const endUtc = partsToUtc(end);
  const earlier = startUtc <= endUtc ? start : end;
  const later = startUtc <= endUtc ? end : start;
  const earlierUtc = Math.min(startUtc, endUtc);
  const laterUtc = Math.max(startUtc, endUtc);
  const totalDays = Math.round((laterUtc - earlierUtc) / MS_PER_DAY);
  const calendar = calendarDiff(earlier, later);

  let businessDays = 0;
  for (let time = earlierUtc + MS_PER_DAY; time <= laterUtc; time += MS_PER_DAY) {
    const day = new Date(time).getUTCDay();
    if (day !== 0 && day !== 6) businessDays += 1;
  }

  return {
    totalDays,
    weeks: Math.floor(totalDays / 7),
    extraDays: totalDays % 7,
    businessDays,
    years: calendar.years,
    months: calendar.months,
    days: calendar.days,
  };
}

/* ------------------------------------------------------------------ */
/* Time                                                                */
/* ------------------------------------------------------------------ */

/**
 * Reads a duration into minutes. Accepts "1:30", "1:30:15", "1h 30m", "90m",
 * "1.5h" and a plain number (minutes).
 */
export function parseDuration(text: string): number | null {
  const clean = (text ?? "").trim().toLowerCase();
  if (!clean) return null;
  const negative = clean.startsWith("-");
  const body = negative ? clean.slice(1).trim() : clean;
  if (!body) return null;

  const clock = /^(\d+):([0-5]?\d)(?::([0-5]?\d))?$/.exec(body);
  if (clock) {
    const minutes = Number(clock[1]) * 60 + Number(clock[2]) + (clock[3] ? Number(clock[3]) / 60 : 0);
    return negative ? -minutes : minutes;
  }

  if (/^\d+(\.\d+)?$/.test(body)) {
    const value = Number(body);
    return negative ? -value : value;
  }

  const token = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/g;
  let total = 0;
  let matched = false;
  let match: RegExpExecArray | null;
  while ((match = token.exec(body))) {
    matched = true;
    const value = Number(match[1]);
    const unit = match[2];
    if (unit.startsWith("h")) total += value * 60;
    else if (unit.startsWith("s")) total += value / 60;
    else total += value;
  }
  if (!matched) return null;
  const leftover = body
    .replace(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/g, "")
    .replace(/[\s,]+/g, "");
  if (leftover) return null;
  const result = negative ? -total : total;
  return Number.isFinite(result) ? result : null;
}

export type TimeResult = {
  valid: boolean;
  totalMinutes: number;
  negative: boolean;
  hours: number;
  minutes: number;
  decimalHours: number;
  clock: string;
};

function timeParts(total: number, valid: boolean): TimeResult {
  const safe = Number.isFinite(total) ? total : 0;
  const negative = safe < 0;
  const wholeMinutes = Math.round(Math.abs(safe));
  const hours = Math.floor(wholeMinutes / 60);
  const minutes = wholeMinutes % 60;
  return {
    valid,
    totalMinutes: round(safe, 4),
    negative,
    hours,
    minutes,
    decimalHours: round(safe / 60, 4),
    clock: valid ? `${negative ? "-" : ""}${hours}:${String(minutes).padStart(2, "0")}` : "",
  };
}

/** Adds or subtracts a list of durations. Subtract takes the first value minus the rest. */
export function timeResult(values: string[], operation: "add" | "subtract" = "add"): TimeResult {
  const parsed: number[] = [];
  for (const value of values) {
    if (!value || !value.trim()) continue;
    const minutes = parseDuration(value);
    if (minutes === null) return timeParts(0, false);
    parsed.push(minutes);
  }
  if (parsed.length === 0) return timeParts(0, false);
  const total =
    operation === "subtract"
      ? parsed[0] - parsed.slice(1).reduce((sum, item) => sum + item, 0)
      : parsed.reduce((sum, item) => sum + item, 0);
  return timeParts(total, true);
}

/** Builds a duration result from separate hour and minute fields. */
export function durationFromParts(hours: number, minutes: number): TimeResult {
  return timeParts((Number(hours) || 0) * 60 + (Number(minutes) || 0), true);
}

/* ------------------------------------------------------------------ */
/* Discount                                                            */
/* ------------------------------------------------------------------ */

export type DiscountInput = {
  price: number;
  discountPct?: number;
  extraDiscountPct?: number;
  taxPct?: number;
};

export type DiscountResult = {
  original: number;
  finalPrice: number;
  discountAmount: number;
  savingsPct: number;
  taxAmount: number;
  totalWithTax: number;
};

/** Applies one or two discounts in order, then adds sales tax to the sale price. */
export function discountResult(input: DiscountInput): DiscountResult {
  const original = Math.max(0, Number(input.price) || 0);
  const first = clampPct(input.discountPct);
  const second = clampPct(input.extraDiscountPct);
  const taxPct = Math.max(0, Number(input.taxPct) || 0);
  const afterFirst = original * (1 - first / 100);
  const finalPrice = afterFirst * (1 - second / 100);
  const discountAmount = original - finalPrice;
  const taxAmount = (finalPrice * taxPct) / 100;
  return {
    original: round(original),
    finalPrice: round(finalPrice),
    discountAmount: round(discountAmount),
    savingsPct: original > 0 ? round((discountAmount / original) * 100) : 0,
    taxAmount: round(taxAmount),
    totalWithTax: round(finalPrice + taxAmount),
  };
}

/* ------------------------------------------------------------------ */
/* Tip                                                                 */
/* ------------------------------------------------------------------ */

export type TipInput = {
  bill: number;
  tipPct: number;
  people: number;
  roundUp?: boolean;
};

export type TipResult = {
  bill: number;
  tip: number;
  total: number;
  people: number;
  tipPerPerson: number;
  perPerson: number;
  effectiveTipPct: number;
};

/** Tip on the bill before tax, split evenly. Round up lifts each share to a whole unit. */
export function tipResult(input: TipInput): TipResult {
  const bill = Math.max(0, Number(input.bill) || 0);
  const pct = Math.max(0, Number(input.tipPct) || 0);
  const people = Math.min(1000, Math.max(1, Math.floor(Number(input.people) || 1)));
  let tip = (bill * pct) / 100;
  let total = bill + tip;
  let perPerson = total / people;
  if (input.roundUp && total > 0) {
    perPerson = Math.ceil(perPerson - 1e-9);
    total = perPerson * people;
    tip = total - bill;
  }
  return {
    bill: round(bill),
    tip: round(tip),
    total: round(total),
    people,
    tipPerPerson: round(tip / people),
    perPerson: round(perPerson),
    effectiveTipPct: bill > 0 ? round((tip / bill) * 100) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Loan payment                                                        */
/* ------------------------------------------------------------------ */

export type LoanInput = {
  principal: number;
  annualRatePct: number;
  years: number;
};

export type LoanResult = {
  principal: number;
  monthlyPayment: number;
  totalPaid: number;
  totalInterest: number;
  payments: number;
};

/** Fixed-rate loan with monthly payments. A 0% rate splits the principal evenly. */
export function loanPayment(input: LoanInput): LoanResult {
  const principal = Math.max(0, Number(input.principal) || 0);
  const annualRate = Math.max(0, Number(input.annualRatePct) || 0);
  const years = Math.min(60, Math.max(0, Number(input.years) || 0));
  const payments = Math.round(years * 12);
  if (principal <= 0 || payments <= 0) {
    return { principal: round(principal), monthlyPayment: 0, totalPaid: 0, totalInterest: 0, payments };
  }
  const monthlyRate = annualRate / 100 / 12;
  const payment =
    monthlyRate === 0
      ? principal / payments
      : (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -payments));
  const totalPaid = payment * payments;
  return {
    principal: round(principal),
    monthlyPayment: round(payment),
    totalPaid: round(totalPaid),
    totalInterest: round(totalPaid - principal),
    payments,
  };
}

/* ------------------------------------------------------------------ */
/* Mortgage                                                            */
/* ------------------------------------------------------------------ */

export type MortgageInput = {
  homePrice: number;
  /** Down payment in currency units. */
  downPayment: number;
  annualRatePct: number;
  termYears: number;
  /** Yearly property tax as a percent of the home price. */
  propertyTaxPct?: number;
  insuranceAnnual?: number;
  hoaMonthly?: number;
  /** Yearly PMI as a percent of the loan, charged while the down payment is under 20%. */
  pmiPct?: number;
};

export type MortgageResult = {
  homePrice: number;
  downPayment: number;
  downPaymentPct: number;
  loanAmount: number;
  ltvPct: number;
  monthlyPrincipalInterest: number;
  monthlyPropertyTax: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  monthlyPmi: number;
  totalMonthly: number;
  totalInterest: number;
  totalCost: number;
  payments: number;
};

export function mortgageResult(input: MortgageInput): MortgageResult {
  const homePrice = Math.max(0, Number(input.homePrice) || 0);
  const downPayment = Math.min(homePrice, Math.max(0, Number(input.downPayment) || 0));
  const loanAmount = homePrice - downPayment;
  const annualRate = Math.max(0, Number(input.annualRatePct) || 0);
  const termYears = Math.min(50, Math.max(0, Number(input.termYears) || 0));
  const payments = Math.round(termYears * 12);
  const monthlyRate = annualRate / 100 / 12;
  const monthlyPI =
    loanAmount <= 0 || payments <= 0
      ? 0
      : monthlyRate === 0
        ? loanAmount / payments
        : (loanAmount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -payments));

  const taxPct = Math.max(0, Number(input.propertyTaxPct) || 0);
  const monthlyTax = (homePrice * taxPct) / 100 / 12;
  const monthlyInsurance = Math.max(0, Number(input.insuranceAnnual) || 0) / 12;
  const monthlyHoa = Math.max(0, Number(input.hoaMonthly) || 0);
  const downPaymentPct = homePrice > 0 ? (downPayment / homePrice) * 100 : 0;
  const pmiPct = Math.max(0, Number(input.pmiPct) || 0);
  const monthlyPmi = downPaymentPct < 20 && loanAmount > 0 ? (loanAmount * pmiPct) / 100 / 12 : 0;
  const totalMonthly = monthlyPI + monthlyTax + monthlyInsurance + monthlyHoa + monthlyPmi;
  const totalInterest = monthlyPI * payments - loanAmount;

  return {
    homePrice: round(homePrice),
    downPayment: round(downPayment),
    downPaymentPct: round(downPaymentPct),
    loanAmount: round(loanAmount),
    ltvPct: homePrice > 0 ? round((loanAmount / homePrice) * 100) : 0,
    monthlyPrincipalInterest: round(monthlyPI),
    monthlyPropertyTax: round(monthlyTax),
    monthlyInsurance: round(monthlyInsurance),
    monthlyHoa: round(monthlyHoa),
    monthlyPmi: round(monthlyPmi),
    totalMonthly: round(totalMonthly),
    totalInterest: round(totalInterest),
    totalCost: round(downPayment + totalMonthly * payments),
    payments,
  };
}

/* ------------------------------------------------------------------ */
/* Compound interest                                                   */
/* ------------------------------------------------------------------ */

export type CompoundInput = {
  principal: number;
  annualRatePct: number;
  years: number;
  compoundsPerYear?: number;
  monthlyContribution?: number;
};

export type CompoundYear = {
  year: number;
  balance: number;
  contributed: number;
  interest: number;
};

export type CompoundResult = {
  finalBalance: number;
  totalContributions: number;
  interestEarned: number;
  effectiveAnnualRatePct: number;
  years: number;
  schedule: CompoundYear[];
};

/**
 * Grows a starting amount with the chosen compounding frequency and an optional
 * monthly contribution added at the end of each month.
 */
export function compoundResult(input: CompoundInput): CompoundResult {
  const principal = Math.max(0, Number(input.principal) || 0);
  const annualRate = Math.max(0, Number(input.annualRatePct) || 0);
  const years = Math.min(60, Math.max(0, Number(input.years) || 0));
  const periods = Math.min(365, Math.max(1, Math.round(Number(input.compoundsPerYear) || 12)));
  const monthly = Math.max(0, Number(input.monthlyContribution) || 0);
  const periodicRate = annualRate / 100 / periods;
  /* The same growth per month that the chosen compounding frequency gives. */
  const monthlyRate = Math.pow(1 + periodicRate, periods / 12) - 1;
  const totalMonths = Math.round(years * 12);
  const schedule: CompoundYear[] = [];
  let balance = principal;
  let contributed = principal;

  for (let month = 1; month <= totalMonths; month += 1) {
    balance = balance * (1 + monthlyRate) + monthly;
    contributed += monthly;
    if (month % 12 === 0 || month === totalMonths) {
      schedule.push({
        year: round(month / 12, 2),
        balance: round(balance),
        contributed: round(contributed),
        interest: round(balance - contributed),
      });
    }
  }

  return {
    finalBalance: round(balance),
    totalContributions: round(contributed),
    interestEarned: round(balance - contributed),
    effectiveAnnualRatePct: round((Math.pow(1 + periodicRate, periods) - 1) * 100, 4),
    years: round(years, 2),
    schedule,
  };
}
