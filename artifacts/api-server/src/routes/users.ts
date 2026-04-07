import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { z } from "zod";

const router: IRouter = Router();

const CreateUserBody = z.object({
  role: z.enum(["client", "freelancer"]),
  email: z.string().email(),
  username: z.string().min(2),
  avatarPath: z.string().optional(),
  linkedin: z.string().optional(),
  twitter: z.string().optional(),
  tiktok: z.string().optional(),
  instagram: z.string().optional(),
  portfolioUrl: z.string().optional(),
});

const UpdateUserBody = z.object({
  username: z.string().min(2).optional(),
  avatarPath: z.string().optional().nullable(),
  linkedin: z.string().optional().nullable(),
  twitter: z.string().optional().nullable(),
  tiktok: z.string().optional().nullable(),
  instagram: z.string().optional().nullable(),
  portfolioUrl: z.string().optional().nullable(),
});

router.get("/users/:walletAddress", async (req, res): Promise<void> => {
  const { walletAddress } = req.params;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.walletAddress, walletAddress));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(formatUser(user));
});

router.post("/users/:walletAddress", async (req, res): Promise<void> => {
  const { walletAddress } = req.params;

  const existing = await db.select().from(usersTable).where(eq(usersTable.walletAddress, walletAddress));
  if (existing.length > 0) {
    res.status(409).json({ error: "User already exists" });
    return;
  }

  const parsed = CreateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [user] = await db
    .insert(usersTable)
    .values({
      walletAddress,
      ...parsed.data,
    })
    .returning();

  res.status(201).json(formatUser(user));
});

router.patch("/users/:walletAddress", async (req, res): Promise<void> => {
  const { walletAddress } = req.params;

  const parsed = UpdateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set(parsed.data)
    .where(eq(usersTable.walletAddress, walletAddress))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(formatUser(user));
});

function formatUser(u: typeof usersTable.$inferSelect) {
  return {
    walletAddress: u.walletAddress,
    role: u.role,
    email: u.email,
    username: u.username,
    avatarPath: u.avatarPath ?? null,
    avatarUrl: u.avatarPath ? `/api/storage${u.avatarPath}` : null,
    linkedin: u.linkedin ?? null,
    twitter: u.twitter ?? null,
    tiktok: u.tiktok ?? null,
    instagram: u.instagram ?? null,
    portfolioUrl: u.portfolioUrl ?? null,
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  };
}

export default router;
