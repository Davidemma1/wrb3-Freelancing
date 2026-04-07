import { Router, type IRouter } from "express";
import { eq, and, or, sql } from "drizzle-orm";
import { db, contractsTable, milestonesTable, activityTable } from "@workspace/db";
import {
  ListContractsQueryParams,
  CreateContractBody,
  GetContractParams,
  UpdateContractParams,
  UpdateContractBody,
  DepositFundsParams,
  DepositFundsBody,
  RaiseDisputeParams,
  RaiseDisputeBody,
  ListMilestonesParams,
  SubmitMilestoneParams,
  SubmitMilestoneBody,
  ApproveMilestoneParams,
  ApproveMilestoneBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/contracts", async (req, res): Promise<void> => {
  const query = ListContractsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { walletAddress, role } = query.data;

  let conditions;
  if (walletAddress) {
    if (role === "client") {
      conditions = eq(contractsTable.clientAddress, walletAddress);
    } else if (role === "freelancer") {
      conditions = eq(contractsTable.freelancerAddress, walletAddress);
    } else {
      conditions = or(
        eq(contractsTable.clientAddress, walletAddress),
        eq(contractsTable.freelancerAddress, walletAddress)
      );
    }
  }

  const contracts = conditions
    ? await db.select().from(contractsTable).where(conditions).orderBy(sql`${contractsTable.createdAt} desc`)
    : await db.select().from(contractsTable).orderBy(sql`${contractsTable.createdAt} desc`);

  res.json(contracts.map(formatContract));
});

router.post("/contracts", async (req, res): Promise<void> => {
  const parsed = CreateContractBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { title, description, clientAddress, freelancerAddress, token, milestones, deadline } = parsed.data;

  const totalAmount = milestones.reduce((sum, m) => sum + parseFloat(m.amount), 0).toFixed(6);

  const [contract] = await db
    .insert(contractsTable)
    .values({
      title,
      description,
      clientAddress,
      freelancerAddress: freelancerAddress ?? null,
      token,
      totalAmount,
      depositedAmount: "0",
      yieldEarned: "0",
      status: "pending_deposit",
      milestoneCount: milestones.length,
      completedMilestones: 0,
      deadline: deadline ? new Date(deadline) : null,
    })
    .returning();

  for (let i = 0; i < milestones.length; i++) {
    await db.insert(milestonesTable).values({
      contractId: contract.id,
      milestoneIndex: i,
      description: milestones[i].description,
      amount: parseFloat(milestones[i].amount).toFixed(6),
      status: "pending",
    });
  }

  const activityDesc = freelancerAddress
    ? `Contract created between ${truncateAddress(clientAddress)} and ${truncateAddress(freelancerAddress)}`
    : `Contract "${title}" posted by ${truncateAddress(clientAddress)}`;

  await db.insert(activityTable).values({
    type: "contract_created",
    contractId: contract.id,
    contractTitle: title,
    description: activityDesc,
    walletAddress: clientAddress,
    txHash: null,
  });

  res.status(201).json(formatContract(contract));
});

router.delete("/contracts/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid contract ID" });
    return;
  }

  const clientAddress = (req.body as { clientAddress?: string }).clientAddress;
  if (!clientAddress) {
    res.status(400).json({ error: "clientAddress is required" });
    return;
  }

  const [contract] = await db.select().from(contractsTable).where(eq(contractsTable.id, id));
  if (!contract) {
    res.status(404).json({ error: "Contract not found" });
    return;
  }

  if (contract.clientAddress !== clientAddress) {
    res.status(403).json({ error: "Only the client can delete this contract" });
    return;
  }

  if (contract.freelancerAddress) {
    res.status(409).json({ error: "Cannot delete: a freelancer has already been assigned to this contract" });
    return;
  }

  if (contract.status !== "pending_deposit") {
    res.status(409).json({ error: "Cannot delete: contract is already active or completed" });
    return;
  }

  await db.delete(milestonesTable).where(eq(milestonesTable.contractId, id));
  await db.delete(contractsTable).where(eq(contractsTable.id, id));

  res.status(200).json({ success: true });
});

router.get("/contracts/:id", async (req, res): Promise<void> => {
  const params = GetContractParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [contract] = await db
    .select()
    .from(contractsTable)
    .where(eq(contractsTable.id, params.data.id));

  if (!contract) {
    res.status(404).json({ error: "Contract not found" });
    return;
  }

  const milestones = await db
    .select()
    .from(milestonesTable)
    .where(eq(milestonesTable.contractId, contract.id))
    .orderBy(milestonesTable.milestoneIndex);

  res.json({
    ...formatContract(contract),
    milestones: milestones.map(formatMilestone),
  });
});

router.patch("/contracts/:id", async (req, res): Promise<void> => {
  const params = UpdateContractParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateContractBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [contract] = await db
    .update(contractsTable)
    .set(parsed.data)
    .where(eq(contractsTable.id, params.data.id))
    .returning();

  if (!contract) {
    res.status(404).json({ error: "Contract not found" });
    return;
  }

  res.json(formatContract(contract));
});

router.post("/contracts/:id/deposit", async (req, res): Promise<void> => {
  const params = DepositFundsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = DepositFundsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(contractsTable)
    .where(eq(contractsTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Contract not found" });
    return;
  }

  const [contract] = await db
    .update(contractsTable)
    .set({
      depositedAmount: existing.totalAmount,
      status: "active",
      txHash: parsed.data.txHash ?? null,
    })
    .where(eq(contractsTable.id, params.data.id))
    .returning();

  await db.insert(activityTable).values({
    type: "funds_deposited",
    contractId: contract.id,
    contractTitle: contract.title,
    description: `${parseFloat(contract.totalAmount).toFixed(2)} ${contract.token} deposited and earning yield`,
    walletAddress: parsed.data.walletAddress,
    txHash: contract.txHash,
  });

  res.json(formatContract(contract));
});

router.post("/contracts/:id/dispute", async (req, res): Promise<void> => {
  const params = RaiseDisputeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = RaiseDisputeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(contractsTable)
    .where(eq(contractsTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Contract not found" });
    return;
  }

  const [contract] = await db
    .update(contractsTable)
    .set({ status: "disputed" })
    .where(eq(contractsTable.id, params.data.id))
    .returning();

  await db.insert(activityTable).values({
    type: "dispute_raised",
    contractId: contract.id,
    contractTitle: contract.title,
    description: `Dispute raised: ${parsed.data.reason}`,
    walletAddress: parsed.data.walletAddress,
    txHash: null,
  });

  res.json(formatContract(contract));
});

router.get("/contracts/:id/milestones", async (req, res): Promise<void> => {
  const params = ListMilestonesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [contract] = await db
    .select()
    .from(contractsTable)
    .where(eq(contractsTable.id, params.data.id));

  if (!contract) {
    res.status(404).json({ error: "Contract not found" });
    return;
  }

  const milestones = await db
    .select()
    .from(milestonesTable)
    .where(eq(milestonesTable.contractId, params.data.id))
    .orderBy(milestonesTable.milestoneIndex);

  res.json(milestones.map(formatMilestone));
});

router.post("/contracts/:id/milestones/:milestoneIndex/submit", async (req, res): Promise<void> => {
  const params = SubmitMilestoneParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = SubmitMilestoneBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [contract] = await db
    .select()
    .from(contractsTable)
    .where(eq(contractsTable.id, params.data.id));

  if (!contract) {
    res.status(404).json({ error: "Contract not found" });
    return;
  }

  const [milestone] = await db
    .update(milestonesTable)
    .set({
      status: "submitted",
      proofUrl: parsed.data.proofUrl ?? null,
      proofDescription: parsed.data.proofDescription ?? null,
    })
    .where(
      and(
        eq(milestonesTable.contractId, params.data.id),
        eq(milestonesTable.milestoneIndex, params.data.milestoneIndex)
      )
    )
    .returning();

  if (!milestone) {
    res.status(404).json({ error: "Milestone not found" });
    return;
  }

  await db.insert(activityTable).values({
    type: "milestone_submitted",
    contractId: contract.id,
    contractTitle: contract.title,
    description: `Milestone ${params.data.milestoneIndex + 1} submitted for review: ${milestone.description}`,
    walletAddress: parsed.data.walletAddress,
    txHash: null,
  });

  res.json(formatMilestone(milestone));
});

router.post("/contracts/:id/milestones/:milestoneIndex/approve", async (req, res): Promise<void> => {
  const params = ApproveMilestoneParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = ApproveMilestoneBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [contract] = await db
    .select()
    .from(contractsTable)
    .where(eq(contractsTable.id, params.data.id));

  if (!contract) {
    res.status(404).json({ error: "Contract not found" });
    return;
  }

  const txHash = parsed.data.txHash ?? null;

  const [milestone] = await db
    .update(milestonesTable)
    .set({
      status: "approved",
      txHash,
    })
    .where(
      and(
        eq(milestonesTable.contractId, params.data.id),
        eq(milestonesTable.milestoneIndex, params.data.milestoneIndex)
      )
    )
    .returning();

  if (!milestone) {
    res.status(404).json({ error: "Milestone not found" });
    return;
  }

  const newCompleted = contract.completedMilestones + 1;
  const isCompleted = newCompleted >= contract.milestoneCount;

  await db
    .update(contractsTable)
    .set({
      completedMilestones: newCompleted,
      status: isCompleted ? "completed" : "active",
    })
    .where(eq(contractsTable.id, params.data.id));

  await db.insert(activityTable).values({
    type: "milestone_approved",
    contractId: contract.id,
    contractTitle: contract.title,
    description: `Milestone ${params.data.milestoneIndex + 1} approved — ${parseFloat(milestone.amount).toFixed(2)} ${contract.token} released`,
    walletAddress: parsed.data.walletAddress,
    txHash,
  });

  if (isCompleted) {
    await db.insert(activityTable).values({
      type: "contract_completed",
      contractId: contract.id,
      contractTitle: contract.title,
      description: `Contract completed — all milestones approved`,
      walletAddress: parsed.data.walletAddress,
      txHash: null,
    });
  }

  res.json(formatMilestone(milestone));
});

function formatContract(c: typeof contractsTable.$inferSelect) {
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    clientAddress: c.clientAddress,
    freelancerAddress: c.freelancerAddress,
    token: c.token,
    totalAmount: c.totalAmount,
    depositedAmount: c.depositedAmount,
    yieldEarned: c.yieldEarned,
    status: c.status,
    milestoneCount: c.milestoneCount,
    completedMilestones: c.completedMilestones,
    txHash: c.txHash,
    deadline: c.deadline ? c.deadline.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

function formatMilestone(m: typeof milestonesTable.$inferSelect) {
  return {
    id: m.id,
    contractId: m.contractId,
    milestoneIndex: m.milestoneIndex,
    description: m.description,
    amount: m.amount,
    status: m.status,
    proofUrl: m.proofUrl,
    proofDescription: m.proofDescription,
    txHash: m.txHash,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

function truncateAddress(addr: string): string {
  if (addr.length <= 10) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default router;
