import { Types } from "mongoose";
import { dbConnect } from "@/lib/mongodb";
import {
  MarketplaceCategory,
  MarketplaceCouponRedemption,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceProductFile,
} from "./models";
import { toObjectId } from "./data";
import { orderView } from "./commerce";
import type { AnalyticsView, OrderView } from "./types";

type Lean = Record<string, any>;

function iso(value: unknown): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function parseDay(value: string | undefined, fallback: Date): Date {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return fallback;
}

function dayString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export type DashboardStats = {
  totalProducts: number;
  publishedProducts: number;
  draftProducts: number;
  scheduledProducts: number;
  archivedProducts: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  grossRevenueCents: number;
  refundsCents: number;
  netRevenueCents: number;
  customers: number;
  bestSellers: { id: string; title: string; slug: string; image: string; salesCount: number; salesAmountCents: number }[];
  recentOrders: OrderView[];
  recentCustomers: { email: string; name: string; orders: number; totalSpentCents: number; lastOrderAt: string }[];
  salesByDay: { day: string; cents: number; orders: number }[];
  attention: { id: string; title: string; slug: string; status: string; issues: string[] }[];
  currency: string;
};

/** Aggregates the numbers shown on /admin/marketplace. Only real recorded data is counted. */
export async function getDashboardStats(currency = "USD"): Promise<DashboardStats> {
  await dbConnect();
  const [statusRows, totalProducts, fileProductIds] = await Promise.all([
    MarketplaceProduct.aggregate<{ _id: string; n: number }>([{ $match: { deletedAt: null } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    MarketplaceProduct.countDocuments({ deletedAt: null }),
    MarketplaceProductFile.distinct("productId"),
  ]);
  const statusCount = new Map(statusRows.map((row) => [String(row._id), row.n]));
  const withFiles = new Set((fileProductIds as unknown[]).map(String));

  const [orderAgg] = await MarketplaceOrder.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        pending: { $sum: { $cond: [{ $in: ["$orderStatus", ["pending", "awaiting_payment"]] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $in: ["$orderStatus", ["completed", "paid"]] }, 1, 0] } },
        gross: { $sum: { $cond: [{ $ne: ["$paidAt", null] }, "$totalCents", 0] } },
        refunds: { $sum: { $ifNull: ["$refundedCents", 0] } },
      },
    },
  ]);
  const agg = (orderAgg ?? { total: 0, pending: 0, completed: 0, gross: 0, refunds: 0 }) as Lean;

  const fourteenDaysAgo = startOfUtcDay(new Date(Date.now() - 13 * 24 * 60 * 60 * 1000));
  const [dayRows, bestSellerRows, recentOrderRows, customerRows] = await Promise.all([
    MarketplaceOrder.aggregate([
      { $match: { paidAt: { $ne: null, $gte: fourteenDaysAgo } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt", timezone: "UTC" } }, cents: { $sum: "$totalCents" }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    MarketplaceProduct.find({ deletedAt: null, salesCount: { $gt: 0 } }).sort({ salesCount: -1 }).limit(5).select("title slug mainImage salesCount priceCents salePriceCents currency").lean(),
    MarketplaceOrder.find({}).sort({ createdAt: -1 }).limit(5).lean(),
    MarketplaceOrder.aggregate([
      { $match: { email: { $ne: "" } } },
      {
        $group: {
          _id: "$email",
          name: { $last: "$name" },
          orders: { $sum: 1 },
          totalSpentCents: { $sum: { $cond: [{ $ne: ["$paidAt", null] }, { $max: [0, { $subtract: ["$totalCents", { $ifNull: ["$refundedCents", 0] }] }] }, 0] } },
          lastOrderAt: { $max: "$createdAt" },
        },
      },
      { $sort: { lastOrderAt: -1 } },
      { $limit: 5 },
    ]),
  ]);

  const salesByDay: { day: string; cents: number; orders: number }[] = [];
  const dayMap = new Map((dayRows as Lean[]).map((row) => [String(row._id), row]));
  for (let i = 13; i >= 0; i -= 1) {
    const day = dayString(new Date(Date.now() - i * 24 * 60 * 60 * 1000));
    const row = dayMap.get(day);
    salesByDay.push({ day, cents: Number(row?.cents) || 0, orders: Number(row?.orders) || 0 });
  }

  /* Products that need attention: drafts and published products missing key details. */
  const pendingProducts = (await MarketplaceProduct.find({ deletedAt: null, status: { $in: ["draft", "scheduled"] } })
    .sort({ updatedAt: -1 })
    .limit(20)
    .select("title slug status publishedAt mainImage categoryIds priceCents productType")
    .lean()) as Lean[];
  const publishedIncomplete = (await MarketplaceProduct.find({
    deletedAt: null,
    status: "published",
    $or: [{ mainImage: "" }, { categoryIds: { $size: 0 } }, { shortDescription: "" }, { productType: "bundle" }],
  })
    .sort({ updatedAt: -1 })
    .limit(20)
    .select("title slug status mainImage categoryIds shortDescription productType bundleProductIds")
    .lean()) as Lean[];
  const attention: DashboardStats["attention"] = [];
  const seenAttention = new Set<string>();
  for (const doc of [...pendingProducts, ...publishedIncomplete]) {
    const id = String(doc._id);
    if (seenAttention.has(id)) continue;
    const issues: string[] = [];
    if (doc.status === "draft") issues.push("Draft — not published yet");
    if (doc.status === "scheduled") issues.push("Scheduled for a future date");
    if (doc.status === "published") {
      if (!doc.mainImage) issues.push("No main image");
      if (!doc.categoryIds || !doc.categoryIds.length) issues.push("No category");
      if (!doc.shortDescription) issues.push("No short description");
      if (!withFiles.has(id) && doc.productType !== "bundle") issues.push("No downloadable files");
      if (doc.productType === "bundle" && !(doc.bundleProductIds ?? []).length) issues.push("Bundle has no products");
    }
    if (!issues.length) continue;
    seenAttention.add(id);
    attention.push({ id, title: String(doc.title ?? ""), slug: String(doc.slug ?? ""), status: String(doc.status ?? ""), issues });
    if (attention.length >= 10) break;
  }

  return {
    totalProducts,
    publishedProducts: statusCount.get("published") ?? 0,
    draftProducts: statusCount.get("draft") ?? 0,
    scheduledProducts: statusCount.get("scheduled") ?? 0,
    archivedProducts: statusCount.get("archived") ?? 0,
    totalOrders: Number(agg.total) || 0,
    pendingOrders: Number(agg.pending) || 0,
    completedOrders: Number(agg.completed) || 0,
    grossRevenueCents: Number(agg.gross) || 0,
    refundsCents: Number(agg.refunds) || 0,
    netRevenueCents: Math.max(0, (Number(agg.gross) || 0) - (Number(agg.refunds) || 0)),
    customers: customerRows.length ? Number((await MarketplaceOrder.distinct("email", { email: { $ne: "" } })).length) : 0,
    bestSellers: (bestSellerRows as Lean[]).map((row) => ({
      id: String(row._id),
      title: String(row.title ?? ""),
      slug: String(row.slug ?? ""),
      image: String(row.mainImage ?? ""),
      salesCount: Number(row.salesCount) || 0,
      salesAmountCents: (Number(row.salesCount) || 0) * (Number(row.salePriceCents ?? row.priceCents) || 0),
    })),
    recentOrders: (recentOrderRows as Lean[]).map(orderView),
    recentCustomers: (customerRows as Lean[]).map((row) => ({
      email: String(row._id ?? ""),
      name: String(row.name ?? ""),
      orders: Number(row.orders) || 0,
      totalSpentCents: Number(row.totalSpentCents) || 0,
      lastOrderAt: iso(row.lastOrderAt),
    })),
    salesByDay,
    attention,
    currency,
  };
}

/** Detailed analytics for /admin/marketplace/analytics with a date range and optional product filter. */
export async function getAnalyticsView(input: { from?: string; to?: string; productId?: string } = {}): Promise<AnalyticsView> {
  await dbConnect();
  const today = startOfUtcDay(new Date());
  const defaultFrom = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000);
  let from = parseDay(input.from, defaultFrom);
  let to = parseDay(input.to, today);
  if (from.getTime() > to.getTime()) [from, to] = [to, from];
  const spanDays = Math.floor((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
  if (spanDays > 365) from = new Date(to.getTime() - 365 * 24 * 60 * 60 * 1000);
  const fromEnd = new Date(to.getTime() + 24 * 60 * 60 * 1000 - 1);
  const range = { from: dayString(from), to: dayString(to) };

  const productOid = toObjectId(input.productId);
  const paidMatch: Lean = { paidAt: { $ne: null, $gte: from, $lte: fromEnd } };
  if (productOid) paidMatch["items.productId"] = productOid;

  const [totalsAgg] = await MarketplaceOrder.aggregate([
    { $match: paidMatch },
    {
      $group: {
        _id: null,
        orders: { $sum: 1 },
        gross: { $sum: "$totalCents" },
        refunds: { $sum: { $ifNull: ["$refundedCents", 0] } },
        refundedOrders: { $sum: { $cond: [{ $in: ["$paymentStatus", ["refunded", "partially_refunded"]] }, 1, 0] } },
        units: { $sum: { $sum: "$items.quantity" } },
      },
    },
  ]);
  const totals = (totalsAgg ?? { orders: 0, gross: 0, refunds: 0, refundedOrders: 0, units: 0 }) as Lean;
  const paidOrders = Number(totals.orders) || 0;
  const grossCents = Number(totals.gross) || 0;
  const refundsCents = Number(totals.refunds) || 0;

  const [dayRows, topRows, categoryRows, couponRows, newCustomerRows, returningRows, pendingOrders, viewAgg, productRows, recentOrders] = await Promise.all([
    MarketplaceOrder.aggregate([
      { $match: paidMatch },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt", timezone: "UTC" } }, cents: { $sum: "$totalCents" }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    MarketplaceOrder.aggregate([
      { $match: paidMatch },
      { $unwind: "$items" },
      ...(productOid ? [{ $match: { "items.productId": productOid } }] : []),
      {
        $group: {
          _id: "$items.productId",
          title: { $first: "$items.title" },
          units: { $sum: "$items.quantity" },
          cents: { $sum: { $multiply: ["$items.unitPriceCents", "$items.quantity"] } },
        },
      },
      { $sort: { cents: -1 } },
      { $limit: 10 },
    ]),
    MarketplaceOrder.aggregate([
      { $match: paidMatch },
      { $unwind: "$items" },
      ...(productOid ? [{ $match: { "items.productId": productOid } }] : []),
      { $unwind: "$items.categoryIds" },
      { $group: { _id: "$items.categoryIds", cents: { $sum: { $multiply: ["$items.unitPriceCents", "$items.quantity"] } } } },
      { $sort: { cents: -1 } },
      { $limit: 12 },
    ]),
    MarketplaceCouponRedemption.aggregate([
      { $match: { createdAt: { $gte: from, $lte: fromEnd } } },
      { $group: { _id: "$couponCode", uses: { $sum: 1 }, cents: { $sum: "$amountCents" } } },
      { $sort: { uses: -1 } },
      { $limit: 10 },
    ]),
    MarketplaceOrder.aggregate([
      { $match: { paidAt: { $ne: null } } },
      { $group: { _id: "$email", firstPaid: { $min: "$paidAt" }, lastPaid: { $max: "$paidAt" } } },
      { $match: { firstPaid: { $gte: from, $lte: fromEnd }, email: { $ne: "" } } },
      { $count: "n" },
    ]),
    MarketplaceOrder.aggregate([
      { $match: { paidAt: { $gte: from, $lte: fromEnd } } },
      { $group: { _id: "$email", firstPaid: { $min: { $ifNull: ["$paidAt", "$createdAt"] } }, lastPaid: { $max: "$paidAt" } } },
      { $match: { _id: { $ne: "" }, firstPaid: { $lt: from } } },
      { $count: "n" },
    ]),
    MarketplaceOrder.countDocuments({ orderStatus: { $in: ["pending", "awaiting_payment"] } }),
    MarketplaceProduct.aggregate([{ $match: productOid ? { _id: productOid } : { deletedAt: null } }, { $group: { _id: null, views: { $sum: "$viewCount" } } }]),
    MarketplaceProduct.find(productOid ? { _id: productOid } : { deletedAt: null }).sort({ title: 1 }).limit(500).select("title").lean(),
    MarketplaceOrder.find(paidMatch).sort({ paidAt: -1 }).limit(8).lean(),
  ]);

  /* Fill the daily chart. */
  const dayMap = new Map((dayRows as Lean[]).map((row) => [String(row._id), row]));
  const salesByDay: AnalyticsView["salesByDay"] = [];
  const dayCount = Math.min(366, Math.floor((fromEnd.getTime() - from.getTime()) / (24 * 60 * 60 * 1000)) + 1);
  for (let i = 0; i < dayCount; i += 1) {
    const day = dayString(new Date(from.getTime() + i * 24 * 60 * 60 * 1000));
    const row = dayMap.get(day);
    salesByDay.push({ day, cents: Number(row?.cents) || 0, orders: Number(row?.orders) || 0 });
  }

  const categoryIds = (categoryRows as Lean[]).map((row) => toObjectId(String(row._id))).filter(Boolean) as Types.ObjectId[];
  const categoryDocs = categoryIds.length ? ((await MarketplaceCategory.find({ _id: { $in: categoryIds } }).select("name").lean()) as Lean[]) : [];
  const categoryNames = new Map(categoryDocs.map((doc) => [String(doc._id), String(doc.name ?? "")]));

  void productOid;
  return {
    range,
    grossCents,
    refundsCents,
    netCents: Math.max(0, grossCents - refundsCents),
    paidOrders,
    pendingOrders,
    averageOrderCents: paidOrders ? Math.round(grossCents / paidOrders) : 0,
    refundRatePercent: paidOrders ? Math.round(((Number(totals.refundedOrders) || 0) / paidOrders) * 1000) / 10 : 0,
    unitsSold: Number(totals.units) || 0,
    productViews: Number((viewAgg as Lean[])[0]?.views) || 0,
    newCustomers: Number((newCustomerRows as Lean[])[0]?.n) || 0,
    returningCustomers: Number((returningRows as Lean[])[0]?.n) || 0,
    salesByDay,
    topProducts: (topRows as Lean[]).map((row) => ({
      productId: String(row._id),
      title: String(row.title ?? ""),
      units: Number(row.units) || 0,
      cents: Number(row.cents) || 0,
    })),
    revenueByCategory: (categoryRows as Lean[]).map((row) => ({
      categoryId: String(row._id),
      name: categoryNames.get(String(row._id)) ?? "Uncategorized",
      cents: Number(row.cents) || 0,
    })),
    couponPerformance: (couponRows as Lean[]).map((row) => ({ code: String(row._id ?? "—"), uses: Number(row.uses) || 0, cents: Number(row.cents) || 0 })),
    recentOrders: (recentOrders as Lean[]).map(orderView),
  };
}

/** Options for the analytics product filter. */
export async function analyticsProductOptions(): Promise<{ id: string; title: string }[]> {
  await dbConnect();
  const rows = (await MarketplaceProduct.find({ deletedAt: null }).sort({ title: 1 }).limit(500).select("title").lean()) as Lean[];
  return rows.map((row) => ({ id: String(row._id), title: String(row.title ?? "") }));
}
