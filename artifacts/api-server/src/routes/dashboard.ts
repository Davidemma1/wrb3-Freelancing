import { Router, type IRouter } from "express";
import { eq, or, sql } from "drizzle-orm";
import { db, contractsTable, activityTable, jobsTable } from "@workspace/db";
import {
  GetDashboardSummaryQueryParams,
  GetRecentActivityQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const query = GetDashboardSummaryQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { walletAddress } = query.data;

  let baseQuery = db.select().from(contractsTable);

  const allContracts = walletAddress
    ? await baseQuery.where(
        or(
          eq(contractsTable.clientAddress, walletAddress),
          eq(contractsTable.freelancerAddress, walletAddress)
        )
      )
    : await baseQuery;

  const totalContracts = allContracts.length;
  const activeContracts = allContracts.filter(c => c.status === "active").length;
  const completedContracts = allContracts.filter(c => c.status === "completed").length;
  const disputedContracts = allContracts.filter(c => c.status === "disputed").length;

  const totalValueLocked = allContracts
    .filter(c => c.status === "active" || c.status === "disputed")
    .reduce((sum, c) => sum + parseFloat(c.depositedAmount), 0)
    .toFixed(2);

  const totalYieldEarned = allContracts
    .reduce((sum, c) => sum + parseFloat(c.yieldEarned), 0)
    .toFixed(6);

  const totalReleased = allContracts
    .filter(c => c.status === "completed")
    .reduce((sum, c) => sum + parseFloat(c.totalAmount), 0)
    .toFixed(2);

  const allJobs = walletAddress
    ? await db.select().from(jobsTable).where(
        or(eq(jobsTable.clientAddress, walletAddress), eq(jobsTable.acceptedApplicantAddress, walletAddress))
      )
    : await db.select().from(jobsTable);

  const totalJobs = allJobs.length;
  const activeJobs = allJobs.filter(j => j.status === "active" || j.status === "filled").length;

  res.json({
    totalContracts,
    activeContracts,
    completedContracts,
    disputedContracts,
    totalValueLocked,
    totalYieldEarned,
    totalReleased,
    totalJobs,
    activeJobs,
  });
});

router.get("/dashboard/activity", async (req, res): Promise<void> => {
  const query = GetRecentActivityQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { walletAddress, limit = 20 } = query.data;

  let q = db.select().from(activityTable).orderBy(sql`${activityTable.createdAt} desc`).limit(limit ?? 20);

  const activities = walletAddress
    ? await db.select().from(activityTable)
        .where(eq(activityTable.walletAddress, walletAddress))
        .orderBy(sql`${activityTable.createdAt} desc`)
        .limit(limit ?? 20)
    : await q;

  res.json(activities.map(a => ({
    id: a.id,
    type: a.type,
    contractId: a.contractId,
    contractTitle: a.contractTitle,
    description: a.description,
    walletAddress: a.walletAddress,
    txHash: a.txHash,
    createdAt: a.createdAt.toISOString(),
  })));
});

export default router;
