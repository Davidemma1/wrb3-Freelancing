import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useWallet } from "@/contexts/WalletContext";
import { useUser } from "@/contexts/UserContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Briefcase, Plus, Search, Clock, Users, DollarSign, CalendarDays, Loader2 } from "lucide-react";
import { formatCurrency, formatDate, cn } from "@/lib/utils";

interface Job {
  id: number;
  clientAddress: string;
  title: string;
  description: string;
  skills: string | null;
  token: string;
  paymentAmount: string;
  paymentSchedule: "weekly" | "monthly";
  totalBudget: string;
  depositedAmount: string;
  deadline: string | null;
  status: string;
  acceptedApplicantAddress: string | null;
  nextPaymentAt: string | null;
  applicationCount: number;
  createdAt: string;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; class: string }> = {
    open: { label: "Open", class: "bg-green-100 text-green-700 border-green-200" },
    filled: { label: "Filled", class: "bg-blue-100 text-blue-700 border-blue-200" },
    active: { label: "Active", class: "bg-blue-100 text-blue-700 border-blue-200" },
    completed: { label: "Completed", class: "bg-gray-100 text-gray-600 border-gray-200" },
    cancelled: { label: "Cancelled", class: "bg-red-100 text-red-600 border-red-200" },
  };
  const s = map[status] ?? { label: status, class: "bg-muted" };
  return <span className={cn("text-xs px-2 py-0.5 rounded-full border font-medium", s.class)}>{s.label}</span>;
}

function JobCard({ job, mine }: { job: Job; mine?: boolean }) {
  const skills = job.skills ? job.skills.split(",").map(s => s.trim()).filter(Boolean) : [];

  return (
    <Link href={`/jobs/${job.id}`}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base font-semibold leading-tight">{job.title}</CardTitle>
            <StatusBadge status={job.status} />
          </div>
          <CardDescription className="line-clamp-2 text-sm">{job.description}</CardDescription>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          {skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {skills.map(s => (
                <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <DollarSign className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground">{formatCurrency(job.paymentAmount, job.token)}</span>
              <span>/{job.paymentSchedule}</span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              <span>{job.applicationCount} applicant{job.applicationCount !== 1 ? "s" : ""}</span>
            </div>
            {job.deadline && (
              <div className="flex items-center gap-1.5 text-muted-foreground col-span-2">
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Until {formatDate(job.deadline)}</span>
              </div>
            )}
          </div>
          {mine && job.status === "active" && job.nextPaymentAt && (
            <div className="flex items-center gap-1.5 text-xs text-blue-600 bg-blue-50 rounded-md px-2 py-1.5">
              <Clock className="h-3.5 w-3.5" />
              Next payment: {formatDate(job.nextPaymentAt)}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

export function Jobs() {
  const { address, status } = useWallet();
  const { user } = useUser();
  const [search, setSearch] = useState("");

  const isConnected = status === "connected" && !!address;
  const isClient = user?.role === "client";

  const { data: allJobs = [], isLoading: loadingAll } = useQuery<Job[]>({
    queryKey: ["jobs", "all", search],
    queryFn: async () => {
      const params = new URLSearchParams({ status: "open" });
      if (search) params.set("search", search);
      const res = await fetch(`/api/jobs?${params}`);
      return res.json();
    },
    staleTime: 30_000,
  });

  const { data: myJobs = [], isLoading: loadingMine } = useQuery<Job[]>({
    queryKey: ["jobs", "mine", address],
    queryFn: async () => {
      if (!address) return [];
      const res = await fetch(`/api/jobs?clientAddress=${address}`);
      return res.json();
    },
    enabled: isConnected && isClient,
    staleTime: 30_000,
  });

  const { data: myAssigned = [], isLoading: loadingAssigned } = useQuery<Job[]>({
    queryKey: ["jobs", "assigned", address],
    queryFn: async () => {
      if (!address) return [];
      // For freelancers — fetch jobs where they're the accepted applicant
      const res = await fetch(`/api/jobs`);
      const all: Job[] = await res.json();
      return all.filter(j => j.acceptedApplicantAddress === address);
    },
    enabled: isConnected && !isClient,
    staleTime: 30_000,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Jobs</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isClient ? "Post jobs and hire freelancers" : "Find work and earn USDC"}
          </p>
        </div>
        {isClient && (
          <Button asChild>
            <Link href="/jobs/new">
              <Plus className="mr-2 h-4 w-4" />
              Post a job
            </Link>
          </Button>
        )}
      </div>

      <Tabs defaultValue={isClient ? "mine" : "browse"}>
        <TabsList>
          {isClient && <TabsTrigger value="mine">My jobs ({myJobs.length})</TabsTrigger>}
          <TabsTrigger value="browse">Browse jobs</TabsTrigger>
          {!isClient && isConnected && <TabsTrigger value="assigned">My assignments</TabsTrigger>}
        </TabsList>

        {isClient && (
          <TabsContent value="mine" className="mt-4">
            {loadingMine ? (
              <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            ) : myJobs.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Briefcase className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No jobs posted yet</p>
                <p className="text-sm mt-1">Post your first job to find freelancers</p>
                <Button className="mt-4" asChild>
                  <Link href="/jobs/new">Post a job</Link>
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myJobs.map(job => <JobCard key={job.id} job={job} mine />)}
              </div>
            )}
          </TabsContent>
        )}

        <TabsContent value="browse" className="mt-4">
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search jobs by title or description…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loadingAll ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : allJobs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Briefcase className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">{search ? "No jobs match your search" : "No open jobs right now"}</p>
              <p className="text-sm mt-1">Check back later or clear your search</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {allJobs.map(job => <JobCard key={job.id} job={job} />)}
            </div>
          )}
        </TabsContent>

        {!isClient && isConnected && (
          <TabsContent value="assigned" className="mt-4">
            {loadingAssigned ? (
              <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            ) : myAssigned.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Briefcase className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No active assignments</p>
                <p className="text-sm mt-1">Apply to jobs to get hired</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myAssigned.map(job => <JobCard key={job.id} job={job} mine />)}
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
