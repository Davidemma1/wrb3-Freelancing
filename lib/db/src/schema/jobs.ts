import { pgTable, text, serial, timestamp, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const jobsTable = pgTable("jobs", {
  id: serial("id").primaryKey(),
  clientAddress: text("client_address").notNull().references(() => usersTable.walletAddress),
  title: text("title").notNull(),
  description: text("description").notNull(),
  skills: text("skills"), // comma-separated tags
  token: text("token").notNull().default("USDC"),
  paymentAmount: numeric("payment_amount", { precision: 20, scale: 6 }).notNull(), // per period
  paymentSchedule: text("payment_schedule").notNull().default("monthly"), // 'weekly' | 'monthly'
  totalBudget: numeric("total_budget", { precision: 20, scale: 6 }).notNull(), // total deposited
  depositedAmount: numeric("deposited_amount", { precision: 20, scale: 6 }).notNull().default("0"),
  deadline: timestamp("deadline", { withTimezone: true }), // when job ends
  status: text("status").notNull().default("open"), // 'open' | 'filled' | 'active' | 'completed' | 'cancelled'
  acceptedApplicantAddress: text("accepted_applicant_address"),
  nextPaymentAt: timestamp("next_payment_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertJobSchema = createInsertSchema(jobsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertJob = z.infer<typeof insertJobSchema>;
export type Job = typeof jobsTable.$inferSelect;
