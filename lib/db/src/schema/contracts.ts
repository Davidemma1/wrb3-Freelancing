import { pgTable, text, serial, timestamp, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const contractsTable = pgTable("contracts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  clientAddress: text("client_address").notNull(),
  freelancerAddress: text("freelancer_address"),
  token: text("token").notNull().default("USDC"),
  totalAmount: numeric("total_amount", { precision: 20, scale: 6 }).notNull(),
  depositedAmount: numeric("deposited_amount", { precision: 20, scale: 6 }).notNull().default("0"),
  yieldEarned: numeric("yield_earned", { precision: 20, scale: 6 }).notNull().default("0"),
  status: text("status").notNull().default("pending_deposit"),
  milestoneCount: integer("milestone_count").notNull().default(0),
  completedMilestones: integer("completed_milestones").notNull().default(0),
  txHash: text("tx_hash"),
  deadline: timestamp("deadline", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertContractSchema = createInsertSchema(contractsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertContract = z.infer<typeof insertContractSchema>;
export type Contract = typeof contractsTable.$inferSelect;
