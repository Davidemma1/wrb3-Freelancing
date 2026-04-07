import { Router, type IRouter } from "express";
import { eq, and, or, ilike, sql } from "drizzle-orm";
import { db, jobsTable, jobApplicationsTable, usersTable, activityTable } from "@workspace/db";
import { z } from "zod";

const router: IRouter = Router();

const CreateJobBody = z.object({
  clientAddress: z.string(),
  title: z.string().min(1),
  description: z.string().min(1),
  skills: z.string().optional(),
  token: z.enum(["USDC"]).default("USDC"),
  paymentAmount: z.string(),
  paymentSchedule: z.enum(["weekly", "monthly"]),
  totalBudget: z.string(),
  deadline: z.string().optional(),
});

const UpdateJobBody = z.object({
  status: z.enum(["open", "filled", "active", "completed", "cancelled"]).optional(),
  deadline: z.string().optional(),
});

const ApplyToJobBody = z.object({
  applicantAddress: z.string(),
  cvPath: z.string().optional(),
  coverLetter: z.string().min(1),
});

const AcceptApplicationBody = z.object({
  clientAddress: z.string(),
});

const DepositJobBody = z.object({
  walletAddress: z.string(),
  txHash: z.string().optional(),
});

const ReleasePaymentBody = z.object({
  clientAddress: z.string(),
});

router.get("/jobs", async (req, res): Promise<void> => {
  const { clientAddress, status, search } = req.query as Record<string, string>;

  let query = db.select({
    job: jobsTable,
    applicationCount: sql<number>`(select count(*) from ${jobApplicationsTable} where ${jobApplicationsTable.jobId} = ${jobsTable.id})`.mapWith(Number),
  }).from(jobsTable);

  const conditions = [];
  if (clientAddress) conditions.push(eq(jobsTable.clientAddress, clientAddress));
  if (status) conditions.push(eq(jobsTable.status, status));
  if (search) conditions.push(or(ilike(jobsTable.title, `%${search}%`), ilike(jobsTable.description, `%${search}%`))!);

  const jobs = conditions.length
    ? await query.where(and(...conditions)).orderBy(sql`${jobsTable.createdAt} desc`)
    : await query.orderBy(sql`${jobsTable.createdAt} desc`);

  res.json(jobs.map(({ job, applicationCount }) => formatJob(job, applicationCount)));
});

router.post("/jobs", async (req, res): Promise<void> => {
  const parsed = CreateJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { clientAddress, title, description, skills, token, paymentAmount, paymentSchedule, totalBudget, deadline } = parsed.data;

  const [job] = await db
    .insert(jobsTable)
    .values({
      clientAddress,
      title,
      description,
      skills: skills ?? null,
      token,
      paymentAmount,
      paymentSchedule,
      totalBudget,
      depositedAmount: "0",
      deadline: deadline ? new Date(deadline) : null,
      status: "open",
    })
    .returning();

  await db.insert(activityTable).values({
    type: "job_created",
    contractId: null,
    contractTitle: job.title,
    description: `Job "${job.title}" posted`,
    walletAddress: clientAddress,
    txHash: null,
  });

  res.status(201).json(formatJob(job, 0));
});

router.delete("/jobs/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  const clientAddress = (req.body as { clientAddress?: string }).clientAddress;
  if (!clientAddress) {
    res.status(400).json({ error: "clientAddress is required" });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  if (job.clientAddress !== clientAddress) {
    res.status(403).json({ error: "Only the client can delete this job" });
    return;
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(jobApplicationsTable)
    .where(eq(jobApplicationsTable.jobId, id));

  if (count > 0) {
    res.status(409).json({ error: "Cannot delete: freelancers have already applied to this job" });
    return;
  }

  await db.delete(jobsTable).where(eq(jobsTable.id, id));

  res.status(200).json({ success: true });
});

router.get("/jobs/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const applicationCount = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(jobApplicationsTable)
    .where(eq(jobApplicationsTable.jobId, id));

  const applications = await db
    .select({
      app: jobApplicationsTable,
      username: usersTable.username,
      avatarPath: usersTable.avatarPath,
    })
    .from(jobApplicationsTable)
    .leftJoin(usersTable, eq(jobApplicationsTable.applicantAddress, usersTable.walletAddress))
    .where(eq(jobApplicationsTable.jobId, id))
    .orderBy(sql`${jobApplicationsTable.createdAt} desc`);

  res.json({
    ...formatJob(job, applicationCount[0]?.count ?? 0),
    applications: applications.map(({ app, username, avatarPath }) => formatApplication(app, username, avatarPath)),
  });
});

router.patch("/jobs/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  const parsed = UpdateJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updates: Partial<typeof jobsTable.$inferSelect> = {};
  if (parsed.data.status) updates.status = parsed.data.status;
  if (parsed.data.deadline) updates.deadline = new Date(parsed.data.deadline);

  const [job] = await db.update(jobsTable).set(updates).where(eq(jobsTable.id, id)).returning();
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const applicationCount = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(jobApplicationsTable)
    .where(eq(jobApplicationsTable.jobId, id));

  res.json(formatJob(job, applicationCount[0]?.count ?? 0));
});

router.post("/jobs/:id/apply", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  const parsed = ApplyToJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
  if (!job || job.status !== "open") {
    res.status(400).json({ error: "Job is not open for applications" });
    return;
  }

  const existing = await db
    .select()
    .from(jobApplicationsTable)
    .where(and(eq(jobApplicationsTable.jobId, id), eq(jobApplicationsTable.applicantAddress, parsed.data.applicantAddress)));

  if (existing.length > 0) {
    res.status(400).json({ error: "You have already applied to this job" });
    return;
  }

  const [application] = await db
    .insert(jobApplicationsTable)
    .values({
      jobId: id,
      applicantAddress: parsed.data.applicantAddress,
      cvPath: parsed.data.cvPath ?? null,
      coverLetter: parsed.data.coverLetter,
      status: "pending",
    })
    .returning();

  await db.insert(activityTable).values({
    type: "job_applied",
    contractId: null,
    contractTitle: job.title,
    description: `Applied to job "${job.title}"`,
    walletAddress: parsed.data.applicantAddress,
    txHash: null,
  });

  const [userRow] = await db.select().from(usersTable).where(eq(usersTable.walletAddress, parsed.data.applicantAddress));

  res.status(201).json(formatApplication(application, userRow?.username ?? null, userRow?.avatarPath ?? null));
});

router.post("/jobs/:id/applications/:applicationId/accept", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const applicationId = parseInt(req.params.applicationId);

  const parsed = AcceptApplicationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
  if (!job || job.clientAddress !== parsed.data.clientAddress) {
    res.status(403).json({ error: "Only the client can accept applications" });
    return;
  }

  const [app] = await db
    .update(jobApplicationsTable)
    .set({ status: "accepted" })
    .where(and(eq(jobApplicationsTable.id, applicationId), eq(jobApplicationsTable.jobId, id)))
    .returning();

  if (!app) {
    res.status(404).json({ error: "Application not found" });
    return;
  }

  await db
    .update(jobApplicationsTable)
    .set({ status: "rejected" })
    .where(and(eq(jobApplicationsTable.jobId, id), sql`${jobApplicationsTable.id} != ${applicationId}`, eq(jobApplicationsTable.status, "pending")));

  const nextPaymentAt = new Date();
  if (job.paymentSchedule === "weekly") {
    nextPaymentAt.setDate(nextPaymentAt.getDate() + 7);
  } else {
    nextPaymentAt.setMonth(nextPaymentAt.getMonth() + 1);
  }

  await db.update(jobsTable).set({
    status: "filled",
    acceptedApplicantAddress: app.applicantAddress,
    nextPaymentAt,
  }).where(eq(jobsTable.id, id));

  const [userRow] = await db.select().from(usersTable).where(eq(usersTable.walletAddress, app.applicantAddress));

  res.json(formatApplication(app, userRow?.username ?? null, userRow?.avatarPath ?? null));
});

router.post("/jobs/:id/deposit", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const parsed = DepositJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const [updated] = await db
    .update(jobsTable)
    .set({ depositedAmount: job.totalBudget, status: job.acceptedApplicantAddress ? "active" : job.status })
    .where(eq(jobsTable.id, id))
    .returning();

  await db.insert(activityTable).values({
    type: "funds_deposited",
    contractId: null,
    contractTitle: job.title,
    description: `${job.totalBudget} USDC deposited for job "${job.title}"`,
    walletAddress: parsed.data.walletAddress,
    txHash: parsed.data.txHash ?? null,
  });

  const applicationCount = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(jobApplicationsTable)
    .where(eq(jobApplicationsTable.jobId, id));

  res.json(formatJob(updated, applicationCount[0]?.count ?? 0));
});

router.post("/jobs/:id/release-payment", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  const parsed = ReleasePaymentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  if (job.clientAddress !== parsed.data.clientAddress) {
    res.status(403).json({ error: "Only the client can release payments" });
    return;
  }

  if (!job.nextPaymentAt || new Date() < job.nextPaymentAt) {
    res.status(400).json({ error: "Payment not yet due" });
    return;
  }

  const paymentAmount = parseFloat(job.paymentAmount);
  const remaining = parseFloat(job.depositedAmount) - paymentAmount;
  if (remaining < 0) {
    res.status(400).json({ error: "Insufficient funds in escrow" });
    return;
  }

  const nextPaymentAt = new Date();
  if (job.paymentSchedule === "weekly") {
    nextPaymentAt.setDate(nextPaymentAt.getDate() + 7);
  } else {
    nextPaymentAt.setMonth(nextPaymentAt.getMonth() + 1);
  }

  const isCompleted = remaining < paymentAmount;

  const [updated] = await db
    .update(jobsTable)
    .set({
      depositedAmount: remaining.toFixed(6),
      nextPaymentAt,
      status: isCompleted ? "completed" : "active",
    })
    .where(eq(jobsTable.id, id))
    .returning();

  await db.insert(activityTable).values({
    type: "job_payment_released",
    contractId: null,
    contractTitle: job.title,
    description: `${paymentAmount} USDC released to freelancer`,
    walletAddress: parsed.data.clientAddress,
    txHash: null,
  });

  const applicationCount = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(jobApplicationsTable)
    .where(eq(jobApplicationsTable.jobId, id));

  res.json(formatJob(updated, applicationCount[0]?.count ?? 0));
});

function formatJob(j: typeof jobsTable.$inferSelect, applicationCount: number) {
  return {
    id: j.id,
    clientAddress: j.clientAddress,
    title: j.title,
    description: j.description,
    skills: j.skills ?? null,
    token: j.token,
    paymentAmount: j.paymentAmount,
    paymentSchedule: j.paymentSchedule,
    totalBudget: j.totalBudget,
    depositedAmount: j.depositedAmount,
    deadline: j.deadline ? j.deadline.toISOString() : null,
    status: j.status,
    acceptedApplicantAddress: j.acceptedApplicantAddress ?? null,
    nextPaymentAt: j.nextPaymentAt ? j.nextPaymentAt.toISOString() : null,
    applicationCount,
    createdAt: j.createdAt.toISOString(),
    updatedAt: j.updatedAt.toISOString(),
  };
}

function formatApplication(
  a: typeof jobApplicationsTable.$inferSelect,
  username: string | null,
  avatarPath: string | null
) {
  return {
    id: a.id,
    jobId: a.jobId,
    applicantAddress: a.applicantAddress,
    cvPath: a.cvPath ?? null,
    cvUrl: a.cvPath ? `/api/storage${a.cvPath}` : null,
    coverLetter: a.coverLetter,
    status: a.status,
    applicantUsername: username ?? null,
    applicantAvatarUrl: avatarPath ? `/api/storage${avatarPath}` : null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}

export default router;
