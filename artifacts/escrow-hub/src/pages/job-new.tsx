import { useState } from "react";
import { useLocation } from "wouter";
import { useWallet } from "@/contexts/WalletContext";
import { useUser } from "@/contexts/UserContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Briefcase, Loader2, Info } from "lucide-react";
import { Link } from "wouter";

export function JobNew() {
  const { address } = useWallet();
  const { user } = useUser();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const [form, setForm] = useState({
    title: "",
    description: "",
    skills: "",
    paymentAmount: "",
    paymentSchedule: "monthly" as "weekly" | "monthly",
    totalBudget: "",
    deadline: "",
  });
  const [submitting, setSubmitting] = useState(false);

  if (!address || user?.role !== "client") {
    return (
      <div className="text-center py-16 text-muted-foreground">
        Only clients can post jobs.
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.description || !form.paymentAmount || !form.totalBudget) {
      toast({ title: "Required fields missing", variant: "destructive" });
      return;
    }

    const pmt = parseFloat(form.paymentAmount);
    const budget = parseFloat(form.totalBudget);
    if (isNaN(pmt) || pmt <= 0 || isNaN(budget) || budget <= 0) {
      toast({ title: "Invalid amounts", description: "Amounts must be positive numbers", variant: "destructive" });
      return;
    }
    if (budget < pmt) {
      toast({ title: "Total budget must be ≥ payment amount", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientAddress: address,
          title: form.title.trim(),
          description: form.description.trim(),
          skills: form.skills.trim() || undefined,
          token: "USDC",
          paymentAmount: pmt.toFixed(6),
          paymentSchedule: form.paymentSchedule,
          totalBudget: budget.toFixed(6),
          deadline: form.deadline || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to post job");
      }

      const job = await res.json();
      toast({ title: "Job posted!", description: "Freelancers can now apply." });
      navigate(`/jobs/${job.id}`);
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Unknown error", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const periodsInBudget = form.paymentAmount && form.totalBudget
    ? Math.floor(parseFloat(form.totalBudget) / parseFloat(form.paymentAmount))
    : 0;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/jobs"><ArrowLeft className="h-4 w-4 mr-1" />Back</Link>
        </Button>
        <h1 className="text-2xl font-bold">Post a Job</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" />
              Job details
            </CardTitle>
            <CardDescription>Describe the work you need done</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="title">Job title *</Label>
              <Input
                id="title"
                placeholder="e.g. Senior React Developer"
                value={form.title}
                onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                placeholder="Describe the role, responsibilities, and requirements in detail…"
                rows={5}
                value={form.description}
                onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="skills">Skills required</Label>
              <Input
                id="skills"
                placeholder="React, TypeScript, Node.js (comma-separated)"
                value={form.skills}
                onChange={e => setForm(p => ({ ...p, skills: e.target.value }))}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="deadline">End date (optional)</Label>
              <Input
                id="deadline"
                type="date"
                value={form.deadline}
                min={new Date().toISOString().split("T")[0]}
                onChange={e => setForm(p => ({ ...p, deadline: e.target.value }))}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment & escrow</CardTitle>
            <CardDescription>All funds are held in USDC escrow and released on schedule</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="paymentAmount">Payment per period *</Label>
                <div className="relative">
                  <Input
                    id="paymentAmount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="500.00"
                    value={form.paymentAmount}
                    onChange={e => setForm(p => ({ ...p, paymentAmount: e.target.value }))}
                    className="pr-14"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">USDC</span>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="schedule">Payment schedule *</Label>
                <Select value={form.paymentSchedule} onValueChange={v => setForm(p => ({ ...p, paymentSchedule: v as "weekly" | "monthly" }))}>
                  <SelectTrigger id="schedule">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="totalBudget">Total escrow budget *</Label>
              <div className="relative">
                <Input
                  id="totalBudget"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="3000.00"
                  value={form.totalBudget}
                  onChange={e => setForm(p => ({ ...p, totalBudget: e.target.value }))}
                  className="pr-14"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">USDC</span>
              </div>
              <p className="text-xs text-muted-foreground">This amount will be deposited into escrow when you hire a freelancer</p>
            </div>

            {periodsInBudget > 0 && (
              <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
                <Info className="h-4 w-4 mt-0.5 shrink-0" />
                <p>
                  Your budget covers <strong>{periodsInBudget} {form.paymentSchedule} payment{periodsInBudget !== 1 ? "s" : ""}</strong> of {form.paymentAmount} USDC each.
                  {periodsInBudget > 0 && form.paymentSchedule === "monthly" && ` That's approximately ${Math.round(periodsInBudget)} month${periodsInBudget !== 1 ? "s" : ""} of work.`}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex gap-3">
          <Button type="button" variant="outline" asChild className="flex-1">
            <Link href="/jobs">Cancel</Link>
          </Button>
          <Button type="submit" className="flex-1" disabled={submitting}>
            {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Posting…</> : "Post job"}
          </Button>
        </div>
      </form>
    </div>
  );
}
