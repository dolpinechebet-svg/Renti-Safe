import "server-only";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import type {
  Agent,
  Notification,
  RentalInquiry,
  RentalListing,
  ScamDispute,
  ScamFlag,
  VerificationReport,
  VerificationRequest,
} from "@/lib/types";

const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

function requireDatabase() {
  if (!isDatabaseConfigured()) {
    throw new Error("PostgreSQL is not configured. Set DATABASE_URL before using database features.");
  }
  return prisma;
}

function checkedValue<const Values extends readonly string[]>(
  value: string,
  allowed: Values,
  field: string,
): Values[number] {
  const match = allowed.find((candidate) => candidate === value);
  if (!match) throw new Error(`Unexpected ${field} value in PostgreSQL: ${value}`);
  return match;
}

function mapRequest(row: Awaited<ReturnType<typeof prisma.verificationRequest.findUnique>>): VerificationRequest | null {
  if (!row) return null;
  return {
    ...row,
    payment_status: checkedValue(row.payment_status, ["unpaid", "paid", "refunded"], "payment_status"),
    created_at: row.created_at.toISOString(),
  };
}

function mapReport(row: Awaited<ReturnType<typeof prisma.verificationReport.findUnique>>): VerificationReport | null {
  if (!row) return null;
  return {
    ...row,
    verdict: checkedValue(row.verdict, ["GREEN", "RED"], "verdict"),
    created_at: row.created_at.toISOString(),
  };
}

function mapFlag(row: Awaited<ReturnType<typeof prisma.scamFlag.findUnique>>): ScamFlag | null {
  if (!row) return null;
  return { ...row, flagged_at: row.flagged_at.toISOString() };
}

function mapNotification(
  row: Awaited<ReturnType<typeof prisma.notification.findMany>>[number],
): Notification {
  return {
    ...row,
    channel: checkedValue(row.channel, ["whatsapp", "system"], "notification channel"),
    created_at: row.created_at.toISOString(),
  };
}

function mapListing(
  row: Awaited<ReturnType<typeof prisma.rentalListing.findUnique>>,
): RentalListing | null {
  if (!row) return null;
  return {
    ...row,
    status: checkedValue(row.status, ["available", "let"], "rental listing status"),
    created_at: row.created_at.toISOString(),
  };
}

export async function listAgents(): Promise<Agent[]> {
  if (!isDatabaseConfigured()) return [];
  return prisma.agent.findMany({
    select: { id: true, name: true, phone: true, town: true, active: true },
    orderBy: { town: "asc" },
  });
}

export async function getAgent(id: string): Promise<Agent | null> {
  if (!isDatabaseConfigured()) return null;
  return prisma.agent.findUnique({
    where: { id },
    select: { id: true, name: true, phone: true, town: true, active: true },
  });
}

export async function addAgent(agent: Omit<Agent, "id">) {
  return requireDatabase().agent.create({
    data: agent,
    select: { id: true, name: true, phone: true, town: true, active: true },
  });
}

export async function updateAgent(
  id: string,
  values: Partial<Pick<Agent, "name" | "phone" | "town" | "active">>,
) {
  await requireDatabase().agent.update({ where: { id }, data: values });
}

export async function listRequests(): Promise<VerificationRequest[]> {
  if (!isDatabaseConfigured()) return [];
  const requests = await prisma.verificationRequest.findMany({ orderBy: { created_at: "desc" } });
  return requests.map((request) => mapRequest(request)!);
}

export async function listReports(): Promise<VerificationReport[]> {
  if (!isDatabaseConfigured()) return [];
  const reports = await prisma.verificationReport.findMany({ orderBy: { created_at: "desc" } });
  return reports.map((report) => mapReport(report)!);
}

export async function getRequestByTracking(token: string): Promise<VerificationRequest | null> {
  if (!isDatabaseConfigured()) return null;
  return mapRequest(await prisma.verificationRequest.findUnique({ where: { tracking_token: token } }));
}

export async function getRequestById(id: string): Promise<VerificationRequest | null> {
  if (!isDatabaseConfigured()) return null;
  return mapRequest(await prisma.verificationRequest.findUnique({ where: { id } }));
}

export async function createRequest(
  values: Pick<
    VerificationRequest,
    "tenant_phone" | "landlord_phone" | "listing_link" | "location_text" | "town" | "package_type" | "fee_amount"
  >,
  paid = false,
) {
  const request = await requireDatabase().verificationRequest.create({
    data: {
      ...values,
      payment_status: paid ? "paid" : "unpaid",
      tracking_token: randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", ""),
    },
  });
  return mapRequest(request)!;
}

export async function assignRequest(id: string, agentId: string | null) {
  await requireDatabase().verificationRequest.update({
    where: { id },
    data: { assigned_agent_id: agentId, status: agentId ? "assigned" : "pending" },
  });
}

export async function updateRequestStatus(id: string, status: VerificationRequest["status"]) {
  await requireDatabase().verificationRequest.update({ where: { id }, data: { status } });
}

export async function getReport(requestId: string): Promise<VerificationReport | null> {
  if (!isDatabaseConfigured()) return null;
  return mapReport(await prisma.verificationReport.findUnique({ where: { request_id: requestId } }));
}

export async function saveReport(report: Omit<VerificationReport, "id" | "created_at">) {
  const saved = await requireDatabase().$transaction(async (transaction) => {
    const saved = await transaction.verificationReport.create({ data: report });
    await transaction.verificationRequest.update({
      where: { id: report.request_id },
      data: { status: "report_ready" },
    });
    return saved;
  });
  return mapReport(saved)!;
}

export async function listFlags(): Promise<ScamFlag[]> {
  if (!isDatabaseConfigured()) return [];
  const flags = await prisma.scamFlag.findMany({ orderBy: { flagged_at: "desc" } });
  return flags.map((flag) => mapFlag(flag)!);
}

export async function listPublishedFlags(): Promise<ScamFlag[]> {
  if (!isDatabaseConfigured()) return [];
  const flags = await prisma.scamFlag.findMany({
    where: { status: "published" },
    orderBy: { flagged_at: "desc" },
  });
  return flags.map((flag) => mapFlag(flag)!);
}

export async function saveFlag(
  values: Pick<ScamFlag, "landlord_phone" | "reason" | "linked_request_id"> & { evidence_urls?: string[] },
) {
  return mapFlag(await requireDatabase().scamFlag.create({ data: values }))!;
}

function phoneIdentity(phone: string) {
  return phone.replace(/\D/g, "").slice(-9);
}

export async function findPendingFlagByPhone(phone: string): Promise<ScamFlag | null> {
  if (!isDatabaseConfigured()) return null;
  const pendingFlags = await prisma.scamFlag.findMany({ where: { status: "pending_review" } });
  const identity = phoneIdentity(phone);
  const match = pendingFlags.find((flag) => phoneIdentity(flag.landlord_phone) === identity);
  return match ? mapFlag(match) : null;
}

function isPrismaUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function savePendingFlag(
  values: Pick<ScamFlag, "landlord_phone" | "reason" | "linked_request_id"> & { evidence_urls: string[] },
): Promise<ScamFlag | null> {
  try {
    return mapFlag(await requireDatabase().scamFlag.create({
      data: { ...values, status: "pending_review" },
    }))!;
  } catch (error) {
    if (isPrismaUniqueViolation(error)) return null;
    throw error;
  }
}

export async function updateFlag(
  id: string,
  values: Partial<Pick<ScamFlag, "landlord_phone" | "reason" | "status">>,
) {
  if (values.status === "published") {
    const flag = await requireDatabase().scamFlag.findUnique({ where: { id } });
    if (!flag || flag.evidence_urls.length === 0) {
      throw new Error("A flag needs agent evidence before it can be published.");
    }
  }
  await requireDatabase().scamFlag.update({ where: { id }, data: values });
}

export async function submitDispute(values: Omit<ScamDispute, "id" | "status" | "created_at">) {
  await requireDatabase().$transaction(async (transaction) => {
    await transaction.scamDispute.create({ data: values });
    await transaction.scamFlag.update({
      where: { id: values.flag_id },
      data: { status: "disputed" },
    });
  });
}

export async function logNotification(
  requestId: string | null,
  message: string,
  channel: Notification["channel"] = "whatsapp",
) {
  await requireDatabase().notification.create({
    data: { request_id: requestId, message, channel },
  });
}

export async function listNotifications(): Promise<Notification[]> {
  if (!isDatabaseConfigured()) return [];
  return prisma.notification.findMany({
    orderBy: { created_at: "desc" },
    take: 100,
  }).then((notifications) => notifications.map(mapNotification));
}

export async function logChat(sessionId: string, role: "user" | "assistant", message: string) {
  await requireDatabase().chatLog.create({ data: { session_id: sessionId, role, message } });
}

export async function getDashboardData() {
  const [requests, reports, flags, agents, notifications] = await Promise.all([
    listRequests(),
    listReports(),
    listFlags(),
    listAgents(),
    listNotifications(),
  ]);
  return { requests, reports, flags, agents, notifications };
}

export async function listRentalListings(
  filters: { town?: string; area?: string; campus?: string; bedrooms?: number; maxRent?: number } = {},
): Promise<RentalListing[]> {
  if (!isDatabaseConfigured()) return [];
  const listings = await prisma.rentalListing.findMany({
    where: {
      status: "available",
      ...(filters.town ? { town: { equals: filters.town, mode: "insensitive" } } : {}),
      ...(filters.area ? { area: { contains: filters.area, mode: "insensitive" } } : {}),
      ...(filters.campus ? { campus: { contains: filters.campus, mode: "insensitive" } } : {}),
      ...(filters.bedrooms !== undefined ? { bedrooms: filters.bedrooms } : {}),
      ...(filters.maxRent !== undefined ? { rent_amount: { lte: filters.maxRent } } : {}),
    },
    orderBy: { rent_amount: "asc" },
  });
  return listings.map((listing) => mapListing(listing)!);
}

export async function getRentalBySlug(slug: string): Promise<RentalListing | null> {
  if (!isDatabaseConfigured()) return null;
  return mapListing(await prisma.rentalListing.findUnique({ where: { slug } }));
}

export async function listAllRentalListings(): Promise<RentalListing[]> {
  if (!isDatabaseConfigured()) return [];
  const listings = await prisma.rentalListing.findMany({ orderBy: { created_at: "desc" } });
  return listings.map((listing) => mapListing(listing)!);
}

export async function saveRentalListing(
  listing: Omit<RentalListing, "id" | "created_at"> & { id?: string },
) {
  const { id, ...values } = listing;
  return mapListing(await requireDatabase().rentalListing.upsert({
    where: { slug: values.slug },
    create: { ...values, ...(id ? { id } : {}) },
    update: values,
  }))!;
}

export async function setRentalListingStatus(id: string, status: RentalListing["status"]) {
  await requireDatabase().rentalListing.update({ where: { id }, data: { status } });
}

export async function createRentalInquiry(values: Omit<RentalInquiry, "id" | "created_at">) {
  await requireDatabase().rentalInquiry.create({ data: values });
}
