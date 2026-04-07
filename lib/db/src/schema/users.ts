import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  walletAddress: text("wallet_address").primaryKey(),
  role: text("role").notNull().default("freelancer"), // 'client' | 'freelancer'
  email: text("email").notNull(),
  username: text("username").notNull(),
  avatarPath: text("avatar_path"), // object storage path
  linkedin: text("linkedin"),
  twitter: text("twitter"),
  tiktok: text("tiktok"),
  instagram: text("instagram"),
  portfolioUrl: text("portfolio_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ createdAt: true, updatedAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
