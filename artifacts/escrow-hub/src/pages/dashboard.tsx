import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useWallet } from "@/contexts/WalletContext";
import { useUser } from "@/contexts/UserContext";
import { useWalletBalance } from "@/hooks/use-wallet-balance";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus, Briefcase, Wallet, AlertCircle, CheckCircle2, Clock,
  ArrowRight, Loader2, DollarSign, Users, FileText, RefreshCw, Coins
} from "lucide-react";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import { useGetDashboardSummary, useGetRecentActivity, useListContracts } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

interface Job {
  id: number;
  clientAddress: string;
  title: string;
  paymentAmount: string;
  paymentSchedule: string;
  totalBudget: string;
  depositedAmount: string;
  status: string;
  applicationCount: number;
  nextPaymentAt: string | null;
  deadline: string | null;
  acceptedApplicantAddress: string | null;
  createdAt: string;
}

function ContractStatusBadge({ status, deadline }: { status: string; deadline?: string | null }) {
  const isExpired = deadline && new Date(deadline) < new Date() && status === "active";
  if (isExpired) return <Badge className="bg-orange-100 text-orange-700 border-orange-200">Expired</Badge>;

  const map: Record<string, string> = {
    active: "bg-blue-100 text-blue-700 border-blue-200",
    completed: "bg-green-100 text-green-700 border-green-200",
    disputed: "bg-orange-100 text-orange-700 border-orange-200",
    pending_deposit: "bg-gray-100 text-gray-600 border-gray-200",
    cancelled: "bg-red-100 text-red-600 border-red-200",
    expired: "bg-orange-100 text-orange-700 border-orange-200",
  };
  const label = status.split("_").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
  return <Badge className={map[status] ?? "bg-muted"}>{label}</Badge>;
}

// ─── Not-connected state ───────────────────────────────────────────────────

function ConnectPrompt() {
  const { connect } = useWallet();
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6 text-center">
      <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
        <Wallet className="h-8 w-8 text-muted-foreground" />
      </div>
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Connect your wallet</h2>
        <p className="text-muted-foreground mt-2 max-w-sm">
          Connect your Starknet wallet to view your contracts, track milestones, and manage escrow payments.
        </p>
      </div>
      <Button size="lg" onClick={connect}>Connect Wallet</Button>
    </div>
  );
}

// ─── Client dashboard ──────────────────────────────────────────────────────

function ClientDashboard({ address }: { address: string }) {
  const { balance } = useWalletBalance(address);
  const { toast } = useToast();

  const { data: summary } = useGetDashboardSummary({ walletAddress: address });
  const { data: contracts = [], isLoading: loadingContracts } = useListContracts({ walletAddress: address, role: "client" });
  const { data: activity = [] } = useGetRecentActivity({ walletAddress: address, limit: 5 });

  const { data: jobs = [], isLoading: loadingJobs } = useQuery<Job[]>({
    queryKey: ["jobs", "client", address],
    queryFn: async () => {
      const res = await fetch(`/api/jobs?clientAddress=${address}`);
      return res.json();
    },
    staleTime: 30_000,
  });

  const now = new Date();
  const activeContracts = contracts.filter(c => c.status === "active");
  const expiredContracts = contracts.filter(c =>
    c.status === "active" && c.deadline && new Date(c.deadline) < now
  );
  const completedContracts = contracts.filter(c => c.status === "completed");
  const pendingContracts = contracts.filter(c => c.status === "pending_deposit");

  const handleExtendDeadline = async (contractId: number) => {
    const newDeadline = prompt("Enter new deadline (YYYY-MM-DD):");
    if (!newDeadline) return;
    const d = new Date(newDeadline);
    if (isNaN(d.getTime()) || d <= now) {
      toast({ title: "Invalid date", description: "New deadline must be in the future", variant: "destructive" });
      return;
    }
    const res = await fetch(`/api/contracts/${contractId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deadline: d.toISOString() }),
    });
    if (res.ok) {
      toast({ title: "Deadline extended!" });
    }
  };

  return (
    <div className="space-y-8">
      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">USDC Balance</p>
            <div className="flex items-center gap-1.5 mt-1">
              <Coins className="h-4 w-4 text-green-500" />
              <span className="text-xl font-bold">{balance ?? "—"}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Active contracts</p>
            <p className="text-2xl font-bold mt-1">{summary?.activeContracts ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Active jobs</p>
            <p className="text-2xl font-bold mt-1">{summary?.activeJobs ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Total released</p>
            <p className="text-2xl font-bold mt-1">{formatCurrency(summary?.totalReleased ?? "0", "USDC")}</p>
          </CardContent>
        </Card>
      </div>

      {/* Expired contracts alert */}
      {expiredContracts.length > 0 && (
        <div className="flex items-start gap-3 bg-orange-50 border border-orange-200 rounded-lg p-4">
          <AlertCircle className="h-5 w-5 text-orange-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-orange-800 text-sm">{expiredContracts.length} contract{expiredContracts.length !== 1 ? "s" : ""} past deadline</p>
            <p className="text-xs text-orange-600 mt-0.5">Extend the deadline or mark these contracts as completed</p>
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/contract/new"><Plus className="mr-2 h-4 w-4" />New contract</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/jobs/new"><Briefcase className="mr-2 h-4 w-4" />Post a job</Link>
        </Button>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="contracts">
        <TabsList>
          <TabsTrigger value="contracts">Contracts ({contracts.length})</TabsTrigger>
          <TabsTrigger value="jobs">Jobs ({jobs.length})</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="contracts" className="mt-4 space-y-3">
          {loadingContracts ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : contracts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No contracts yet</p>
              <Button className="mt-4" asChild><Link href="/contract/new">Create your first contract</Link></Button>
            </div>
          ) : (
            contracts.map(c => {
              const isExpired = c.deadline && new Date(c.deadline) < now && c.status === "active";
              return (
                <div key={c.id} className={cn("flex items-center justify-between border rounded-lg px-4 py-3 hover:bg-muted/50 transition-colors", isExpired && "border-orange-200 bg-orange-50/50")}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm truncate">{c.title}</p>
                      <ContractStatusBadge status={c.status} deadline={c.deadline} />
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatCurrency(c.totalAmount, c.token)} · {c.completedMilestones}/{c.milestoneCount} milestones
                      {c.deadline && ` · Due ${formatDate(c.deadline)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    {isExpired && (
                      <Button variant="outline" size="sm" onClick={() => handleExtendDeadline(c.id)}>
                        <RefreshCw className="h-3 w-3 mr-1" />Extend
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/contract/${c.id}`}><ArrowRight className="h-4 w-4" /></Link>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="jobs" className="mt-4 space-y-3">
          {loadingJobs ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : jobs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Briefcase className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No jobs posted yet</p>
              <Button className="mt-4" asChild><Link href="/jobs/new">Post your first job</Link></Button>
            </div>
          ) : (
            jobs.map(j => (
              <Link key={j.id} href={`/jobs/${j.id}`}>
                <div className="flex items-center justify-between border rounded-lg px-4 py-3 hover:bg-muted/50 transition-colors cursor-pointer">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm truncate">{j.title}</p>
                      <span className={cn("text-xs px-2 py-0.5 rounded-full border font-medium shrink-0",
                        j.status === "open" && "bg-green-100 text-green-700 border-green-200",
                        j.status === "active" && "bg-blue-100 text-blue-700 border-blue-200",
                        j.status === "filled" && "bg-purple-100 text-purple-700 border-purple-200",
                        j.status === "completed" && "bg-gray-100 text-gray-600 border-gray-200",
                      )}>
                        {j.status.charAt(0).toUpperCase() + j.status.slice(1)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatCurrency(j.paymentAmount, "USDC")}/{j.paymentSchedule} · {j.applicationCount} applicants
                      {j.nextPaymentAt && ` · Next: ${formatDate(j.nextPaymentAt)}`}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0 ml-3" />
                </div>
              </Link>
            ))
          )}
        </TabsContent>

        <TabsContent value="activity" className="mt-4 space-y-2">
          {activity.length === 0 ? (
            <p className="text-center text-muted-foreground py-8 text-sm">No recent activity</p>
          ) : (
            activity.map(a => (
              <div key={a.id} className="flex items-start gap-3 border-b pb-3 last:border-0">
                <div className="h-2 w-2 rounded-full bg-primary mt-2 shrink-0" />
                <div>
                  <p className="text-sm">{a.description}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{formatDate(a.createdAt)}</p>
                </div>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Freelancer dashboard ──────────────────────────────────────────────────

function FreelancerDashboard({ address }: { address: string }) {
  const { balance } = useWalletBalance(address);

  const { data: summary } = useGetDashboardSummary({ walletAddress: address });
  const { data: contracts = [], isLoading: loadingContracts } = useListContracts({ walletAddress: address, role: "freelancer" });
  const { data: activity = [] } = useGetRecentActivity({ walletAddress: address, limit: 5 });

  const { data: allJobs = [], isLoading: loadingJobs } = useQuery<Job[]>({
    queryKey: ["jobs", "open"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs?status=open`);
      return res.json();
    },
    staleTime: 30_000,
  });

  const { data: myJobs = [] } = useQuery<Job[]>({
    queryKey: ["jobs", "assigned", address],
    queryFn: async () => {
      const res = await fetch(`/api/jobs`);
      const all: Job[] = await res.json();
      return all.filter(j => j.acceptedApplicantAddress === address);
    },
    staleTime: 30_000,
  });

  return (
    <div className="space-y-8">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">USDC Balance</p>
            <div className="flex items-center gap-1.5 mt-1">
              <Coins className="h-4 w-4 text-green-500" />
              <span className="text-xl font-bold">{balance ?? "—"}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">My contracts</p>
            <p className="text-2xl font-bold mt-1">{contracts.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Active jobs</p>
            <p className="text-2xl font-bold mt-1">{myJobs.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Open jobs</p>
            <p className="text-2xl font-bold mt-1">{allJobs.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-3">
        <Button asChild>
          <Link href="/jobs"><Briefcase className="mr-2 h-4 w-4" />Browse jobs</Link>
        </Button>
      </div>

      <Tabs defaultValue="jobs">
        <TabsList>
          <TabsTrigger value="jobs">My jobs ({myJobs.length})</TabsTrigger>
          <TabsTrigger value="contracts">My contracts ({contracts.length})</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="jobs" className="mt-4 space-y-3">
          {myJobs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Briefcase className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No active jobs</p>
              <p className="text-sm mt-1">Browse available jobs and apply</p>
              <Button className="mt-4" variant="outline" asChild><Link href="/jobs">Browse jobs</Link></Button>
            </div>
          ) : (
            myJobs.map(j => (
              <Link key={j.id} href={`/jobs/${j.id}`}>
                <div className="flex items-center justify-between border rounded-lg px-4 py-3 hover:bg-muted/50 cursor-pointer">
                  <div>
                    <p className="font-medium text-sm">{j.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatCurrency(j.paymentAmount, "USDC")}/{j.paymentSchedule}
                      {j.nextPaymentAt && ` · Next payment: ${formatDate(j.nextPaymentAt)}`}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </Link>
            ))
          )}
        </TabsContent>

        <TabsContent value="contracts" className="mt-4 space-y-3">
          {loadingContracts ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : contracts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No contracts yet</p>
            </div>
          ) : (
            contracts.map(c => (
              <div key={c.id} className="flex items-center justify-between border rounded-lg px-4 py-3 hover:bg-muted/50">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">{c.title}</p>
                    <ContractStatusBadge status={c.status} deadline={c.deadline} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatCurrency(c.totalAmount, c.token)} · {c.completedMilestones}/{c.milestoneCount} milestones
                  </p>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href={`/contract/${c.id}`}><ArrowRight className="h-4 w-4" /></Link>
                </Button>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="activity" className="mt-4 space-y-2">
          {activity.length === 0 ? (
            <p className="text-center text-muted-foreground py-8 text-sm">No recent activity</p>
          ) : (
            activity.map(a => (
              <div key={a.id} className="flex items-start gap-3 border-b pb-3 last:border-0">
                <div className="h-2 w-2 rounded-full bg-primary mt-2 shrink-0" />
                <div>
                  <p className="text-sm">{a.description}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{formatDate(a.createdAt)}</p>
                </div>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Main Dashboard ────────────────────────────────────────────────────────

export function Dashboard() {
  const { address, status: walletStatus } = useWallet();
  const { user, loading: userLoading } = useUser();

  if (walletStatus !== "connected" || !address) {
    return <ConnectPrompt />;
  }

  if (userLoading) {
    return <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  const heading = user
    ? `Welcome back, @${user.username}`
    : "Dashboard";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{heading}</h1>
          {user && <p className="text-muted-foreground text-sm mt-0.5 capitalize">{user.role} account</p>}
        </div>
      </div>

      {user?.role === "client" ? (
        <ClientDashboard address={address} />
      ) : (
        <FreelancerDashboard address={address} />
      )}
    </div>
  );
}
