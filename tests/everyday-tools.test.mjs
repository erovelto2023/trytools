import test from "node:test";
import assert from "node:assert/strict";
import {
  ageResult,
  calendarDiff,
  compoundResult,
  dateDifference,
  discountResult,
  durationFromParts,
  loanPayment,
  mortgageResult,
  parseDateParts,
  parseDuration,
  timeResult,
  tipResult,
} from "../src/lib/everyday-tools.ts";

test("parseDateParts accepts real dates and rejects impossible ones", () => {
  assert.deepEqual(parseDateParts("2026-12-23"), { year: 2026, month: 12, day: 23 });
  assert.equal(parseDateParts("2026-02-29"), null);
  assert.equal(parseDateParts("2024-02-29")?.day, 29);
  assert.equal(parseDateParts(""), null);
  assert.equal(parseDateParts("23-12-2026"), null);
});

test("calendarDiff borrows days and months", () => {
  assert.deepEqual(calendarDiff({ year: 1990, month: 6, day: 15 }, { year: 2026, month: 6, day: 10 }), {
    years: 35,
    months: 11,
    days: 26,
  });
  assert.deepEqual(calendarDiff({ year: 2020, month: 1, day: 31 }, { year: 2020, month: 3, day: 1 }), {
    years: 0,
    months: 1,
    days: 1,
  });
});

test("ageResult gives exact age and totals", () => {
  const result = ageResult("1990-06-15", "2026-12-23");
  assert.equal(result?.years, 36);
  assert.equal(result?.months, 6);
  assert.equal(result?.days, 8);
  assert.equal(result?.totalMonths, 438);
  assert.equal(result?.totalDays, (Date.UTC(2026, 11, 23) - Date.UTC(1990, 5, 15)) / 86400000);
  assert.equal(result?.totalWeeks, Math.floor(result.totalDays / 7));
});

test("ageResult finds the next birthday and handles Feb 29", () => {
  const before = ageResult("1990-06-15", "2026-06-01");
  assert.equal(before?.nextBirthdayDays, 14);
  assert.equal(before?.nextBirthdayDate, "2026-06-15");
  assert.equal(before?.weekday, "Monday");

  const onDay = ageResult("1990-06-15", "2026-06-15");
  assert.equal(onDay?.nextBirthdayDays, 0);

  const after = ageResult("1990-06-15", "2026-06-16");
  assert.equal(after?.nextBirthdayDays, 364);

  const leap = ageResult("2000-02-29", "2026-02-01");
  assert.equal(leap?.nextBirthdayDate, "2026-02-28");
});

test("ageResult rejects a birth date after the age date", () => {
  assert.equal(ageResult("2027-01-01", "2026-12-23"), null);
  assert.equal(ageResult("bad", "2026-12-23"), null);
});

test("dateDifference counts days, weeks, calendar parts and weekdays", () => {
  const result = dateDifference("2026-01-01", "2026-12-31");
  assert.equal(result?.totalDays, 364);
  assert.equal(result?.weeks, 52);
  assert.equal(result?.extraDays, 0);
  assert.equal(result?.months, 11);
  assert.equal(result?.days, 30);
  assert.equal(result?.businessDays, 260);

  assert.equal(dateDifference("2026-12-31", "2026-01-01")?.totalDays, 364);
  assert.equal(dateDifference("2026-01-01", "2026-01-01")?.totalDays, 0);
  assert.equal(dateDifference("2026-01-01", "2026-01-04")?.businessDays, 1);
  assert.equal(dateDifference("2026-01-01", "2026-01-05")?.businessDays, 2);
  assert.equal(dateDifference("nope", "2026-01-01"), null);
});

test("parseDuration reads clock and unit formats", () => {
  assert.equal(parseDuration("1:30"), 90);
  assert.equal(parseDuration("1:30:30"), 90.5);
  assert.equal(parseDuration("1h 30m"), 90);
  assert.equal(parseDuration("1.5 hours"), 90);
  assert.equal(parseDuration("90m"), 90);
  assert.equal(parseDuration("45"), 45);
  assert.equal(parseDuration("2h 15m 30s"), 135.5);
  assert.equal(parseDuration("-30m"), -30);
  assert.equal(parseDuration("1h 15"), null);
  assert.equal(parseDuration("abc"), null);
  assert.equal(parseDuration(""), null);
});

test("timeResult adds and subtracts durations", () => {
  const added = timeResult(["1:30", "45m"], "add");
  assert.equal(added.valid, true);
  assert.equal(added.totalMinutes, 135);
  assert.equal(added.hours, 2);
  assert.equal(added.minutes, 15);
  assert.equal(added.clock, "2:15");
  assert.equal(added.decimalHours, 2.25);

  const subtracted = timeResult(["2h", "0:45"], "subtract");
  assert.equal(subtracted.clock, "1:15");

  const negative = timeResult(["30m", "1h"], "subtract");
  assert.equal(negative.negative, true);
  assert.equal(negative.clock, "-0:30");
  assert.equal(negative.totalMinutes, -30);

  assert.equal(timeResult(["1:30", "bad"], "add").valid, false);
  assert.equal(timeResult([], "add").valid, false);
  assert.equal(timeResult(["", "  "], "add").valid, false);
  assert.equal(timeResult(["3h", "15m", "15m"], "add").clock, "3:30");
});

test("durationFromParts converts hours and minutes", () => {
  const result = durationFromParts(2, 15);
  assert.equal(result.totalMinutes, 135);
  assert.equal(result.clock, "2:15");
  assert.equal(result.decimalHours, 2.25);
});

test("discountResult stacks two discounts and adds tax", () => {
  const result = discountResult({ price: 120, discountPct: 25, extraDiscountPct: 10, taxPct: 8.25 });
  assert.equal(result.finalPrice, 81);
  assert.equal(result.discountAmount, 39);
  assert.equal(result.savingsPct, 32.5);
  assert.equal(result.taxAmount, 6.68);
  assert.equal(result.totalWithTax, 87.68);

  const plain = discountResult({ price: 50, discountPct: 20 });
  assert.equal(plain.finalPrice, 40);
  assert.equal(plain.discountAmount, 10);
  assert.equal(plain.totalWithTax, 40);
  assert.equal(discountResult({ price: 0, discountPct: 20 }).savingsPct, 0);
});

test("tipResult splits a bill and can round each share up", () => {
  const split = tipResult({ bill: 86.4, tipPct: 18, people: 3 });
  assert.equal(split.tip, 15.55);
  assert.equal(split.total, 101.95);
  assert.equal(split.perPerson, 33.98);
  assert.equal(split.tipPerPerson, 5.18);

  const rounded = tipResult({ bill: 45.3, tipPct: 18, people: 3, roundUp: true });
  assert.equal(rounded.perPerson, 18);
  assert.equal(rounded.total, 54);
  assert.equal(rounded.tip, 8.7);

  const single = tipResult({ bill: 100, tipPct: 20, people: 0 });
  assert.equal(single.people, 1);
  assert.equal(single.tip, 20);
  assert.equal(single.total, 120);
});

test("loanPayment uses the fixed-rate monthly formula", () => {
  const result = loanPayment({ principal: 20000, annualRatePct: 6, years: 5 });
  assert.equal(result.monthlyPayment, 386.66);
  assert.equal(result.totalPaid, 23199.36);
  assert.equal(result.totalInterest, 3199.36);
  assert.equal(result.payments, 60);

  const zero = loanPayment({ principal: 1200, annualRatePct: 0, years: 1 });
  assert.equal(zero.monthlyPayment, 100);
  assert.equal(zero.totalInterest, 0);

  assert.equal(loanPayment({ principal: 0, annualRatePct: 5, years: 10 }).monthlyPayment, 0);
});

test("mortgageResult breaks down the monthly payment and adds PMI under 20% down", () => {
  const result = mortgageResult({
    homePrice: 400000,
    downPayment: 80000,
    annualRatePct: 6.5,
    termYears: 30,
    propertyTaxPct: 1.2,
    insuranceAnnual: 1500,
    hoaMonthly: 0,
    pmiPct: 0.5,
  });
  assert.equal(result.loanAmount, 320000);
  assert.equal(result.downPaymentPct, 20);
  assert.equal(result.ltvPct, 80);
  assert.equal(result.monthlyPrincipalInterest, 2022.62);
  assert.equal(result.monthlyPropertyTax, 400);
  assert.equal(result.monthlyInsurance, 125);
  assert.equal(result.monthlyPmi, 0);
  assert.equal(result.totalMonthly, 2547.62);
  assert.equal(result.totalInterest, 408142.36);
  assert.equal(result.payments, 360);

  const lowDeposit = mortgageResult({
    homePrice: 300000,
    downPayment: 30000,
    annualRatePct: 6,
    termYears: 30,
    pmiPct: 0.5,
  });
  assert.equal(lowDeposit.monthlyPmi, 112.5);
  assert.equal(lowDeposit.monthlyPrincipalInterest, 1618.79);
  assert.equal(lowDeposit.totalMonthly, 1731.29);
  assert.equal(lowDeposit.downPaymentPct, 10);
});

test("compoundResult compounds monthly with monthly contributions", () => {
  const result = compoundResult({
    principal: 10000,
    annualRatePct: 7,
    years: 10,
    compoundsPerYear: 12,
    monthlyContribution: 200,
  });
  assert.equal(result.totalContributions, 34000);
  assert.equal(result.finalBalance, 54713.58);
  assert.equal(result.interestEarned, 20713.58);
  assert.equal(result.effectiveAnnualRatePct, 7.229);
  assert.equal(result.schedule.length, 10);
  assert.equal(result.schedule[0].year, 1);
  assert.equal(result.schedule[0].contributed, 12400);
});

test("compoundResult handles zero rate, zero time and other frequencies", () => {
  const noInterest = compoundResult({
    principal: 1000,
    annualRatePct: 0,
    years: 2,
    compoundsPerYear: 12,
    monthlyContribution: 50,
  });
  assert.equal(noInterest.finalBalance, 2200);
  assert.equal(noInterest.interestEarned, 0);
  assert.equal(noInterest.effectiveAnnualRatePct, 0);

  const noTime = compoundResult({ principal: 1000, annualRatePct: 5, years: 0 });
  assert.equal(noTime.finalBalance, 1000);
  assert.equal(noTime.schedule.length, 0);

  const daily = compoundResult({ principal: 1000, annualRatePct: 5, years: 1, compoundsPerYear: 365 });
  const yearly = compoundResult({ principal: 1000, annualRatePct: 5, years: 1, compoundsPerYear: 1 });
  assert.ok(daily.finalBalance > yearly.finalBalance);
  assert.equal(daily.effectiveAnnualRatePct > 5, true);

  const halfYear = compoundResult({ principal: 1000, annualRatePct: 5, years: 2.5, compoundsPerYear: 2 });
  assert.equal(halfYear.schedule.length, 3);
  assert.equal(halfYear.schedule[2].year, 2.5);
});
