import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@/contexts/WalletContext";
import { useUser } from "@/contexts/UserContext";
import { useFileUpload } from "@/hooks/use-file-upload";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Briefcase, Users, DollarSign, Clock, CalendarDays,
  CheckCircle2, Upload, Loader2, FileText, ExternalLink, ShieldCheck, Play, Trash2
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatCurrency, formatDate, cn } from "@/lib/utils";

interface JobApplication {
  id: number;
  jobId: number;
  applicantAddress: string;
  cvPath: string | null;
  cvUrl: string | null;
  coverLetter: string;
  status: string;
  applicantUsername: string | null;
  applicantAvatarUrl: string | null;
  createdAt: string;
}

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
  applications: JobApplication[];
  createdAt: string;
}

export function JobDetail({ id }: { id: string }) {
  const { address } = useWallet();
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [coverLetter, setCoverLetter] = useState("");
  const [cvPath, setCvPath] = useState<string | null>(null);
  const [cvFileName, setCvFileName] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [depositingId, setDepositingId] = useState<number | null>(null);
  const [releasingPayment, setReleasingPayment] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [, navigate] = useLocation();

  const { upload, uploading } = useFileUpload({
    onSuccess: (result) => {
      setCvPath(result.objectPath);
    },
  });

  const { data: job, isLoading } = useQuery<Job>({
    queryKey: ["job", id],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${id}`);
      if (!res.ok) throw new Error("Job not found");
      return res.json();
    },
  });

  const isClient = address && job?.clientAddress === address;
  const isFreelancer = !isClient && user?.role === "freelancer";
  const hasApplied = job?.applications?.some(a => a.applicantAddress === address);
  const myApplication = job?.applications?.find(a => a.applicantAddress === address);
  const isAccepted = job?.acceptedApplicantAddress === address;

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address || !coverLetter.trim()) {
      toast({ title: "Cover letter required", variant: "destructive" });
      return;
    }
    setApplying(true);
    try {
      const res = await fetch(`/api/jobs/${id}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicantAddress: address,
          cvPath: cvPath ?? undefined,
          coverLetter: coverLetter.trim(),
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "Application submitted!" });
      setShowApplyForm(false);
      queryClient.invalidateQueries({ queryKey: ["job", id] });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed to apply", variant: "destructive" });
    } finally {
      setApplying(false);
    }
  };

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvFileName(file.name);
    await upload(file);
  };

  const handleAcceptApplication = async (applicationId: number) => {
    if (!address) return;
    setDepositingId(applicationId);
    try {
      const res = await fetch(`/api/jobs/${id}/applications/${applicationId}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientAddress: address }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "Application accepted!", description: "Deposit funds to activate the job." });
      queryClient.invalidateQueries({ queryKey: ["job", id] });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed to accept", variant: "destructive" });
    } finally {
      setDepositingId(null);
    }
  };

  const handleDeposit = async () => {
    if (!address) return;
    setDepositingId(-1);
    try {
      const res = await fetch(`/api/jobs/${id}/deposit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: address }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "Funds deposited!", description: "Job is now active." });
      queryClient.invalidateQueries({ queryKey: ["job", id] });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed to deposit", variant: "destructive" });
    } finally {
      setDepositingId(null);
    }
  };

  const handleReleasePayment = async () => {
    if (!address) return;
    setReleasingPayment(true);
    try {
      const res = await fetch(`/api/jobs/${id}/release-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientAddress: address }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast({ title: "Payment released!", description: `${job?.paymentAmount} USDC sent to freelancer.` });
      queryClient.invalidateQueries({ queryKey: ["job", id] });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Failed to release", variant: "destructive" });
    } finally {
      setReleasingPayment(false);
    }
  };

  const handleDeleteJob = async () => {
    if (!address) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/jobs/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientAddress: address }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to delete");
      }
      toast({ title: "Job deleted" });
      navigate("/jobs");
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Delete failed", variant: "destructive" });
      setDeleteDialogOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  if (!job) {
    return <div className="text-center py-24 text-muted-foreground">Job not found.</div>;
  }

  const skills = job.skills ? job.skills.split(",").map(s => s.trim()).filter(Boolean) : [];
  const fundsDeposited = parseFloat(job.depositedAmount) > 0;
  const paymentDue = job.nextPaymentAt && new Date() >= new Date(job.nextPaymentAt);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/jobs"><ArrowLeft className="h-4 w-4 mr-1" />Jobs</Link>
        </Button>
      </div>

      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-2xl font-bold">{job.title}</h1>
          <div className="flex items-center gap-2 shrink-0">
            <span className={cn(
              "text-sm px-3 py-1 rounded-full border font-medium",
              job.status === "open" && "bg-green-50 text-green-700 border-green-200",
              job.status === "active" && "bg-blue-50 text-blue-700 border-blue-200",
              job.status === "filled" && "bg-purple-50 text-purple-700 border-purple-200",
              job.status === "completed" && "bg-gray-100 text-gray-600 border-gray-200",
            )}>
              {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
            </span>
            {isClient && job.applicationCount === 0 && job.status === "open" && (
              <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="text-destructive border-destructive/20 hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="mr-1.5 h-4 w-4" /> Delete
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Delete job posting?</DialogTitle>
                    <DialogDescription>
                      This will permanently delete <strong>"{job.title}"</strong>. This cannot be undone.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter className="gap-2">
                    <Button variant="ghost" onClick={() => setDeleteDialogOpen(false)} disabled={deleting}>Cancel</Button>
                    <Button variant="destructive" onClick={handleDeleteJob} disabled={deleting}>
                      {deleting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting…</> : "Yes, delete job"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <DollarSign className="h-4 w-4" />
            <span className="font-semibold text-foreground">{formatCurrency(job.paymentAmount, job.token)}</span>
            <span>/{job.paymentSchedule}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-green-500" />
            <span>{formatCurrency(job.totalBudget, job.token)} in escrow</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="h-4 w-4" />
            <span>{job.applicationCount} applicant{job.applicationCount !== 1 ? "s" : ""}</span>
          </div>
          {job.deadline && (
            <div className="flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" />
              <span>Until {formatDate(job.deadline)}</span>
            </div>
          )}
        </div>

        {skills.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {skills.map(s => <Badge key={s} variant="secondary">{s}</Badge>)}
          </div>
        )}
      </div>

      <Separator />

      {/* Description */}
      <Card>
        <CardHeader><CardTitle className="text-base">About this job</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm whitespace-pre-wrap">{job.description}</p>
        </CardContent>
      </Card>

      {/* Client actions */}
      {isClient && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Manage job</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!fundsDeposited && job.status !== "open" && (
              <Button onClick={handleDeposit} disabled={depositingId !== null} className="w-full">
                {depositingId === -1 ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Depositing…</> : <><ShieldCheck className="mr-2 h-4 w-4" />Deposit {formatCurrency(job.totalBudget, job.token)} to activate</>}
              </Button>
            )}
            {fundsDeposited && job.status === "active" && (
              <div className="space-y-3">
                {job.nextPaymentAt && (
                  <div className={cn("text-sm flex items-center gap-2 rounded-md px-3 py-2",
                    paymentDue ? "bg-amber-50 text-amber-700 border border-amber-200" : "bg-muted text-muted-foreground"
                  )}>
                    <Clock className="h-4 w-4 shrink-0" />
                    {paymentDue ? "Payment is due!" : `Next payment: ${formatDate(job.nextPaymentAt)}`}
                  </div>
                )}
                <Button
                  onClick={handleReleasePayment}
                  disabled={releasingPayment || !paymentDue}
                  className="w-full"
                  variant={paymentDue ? "default" : "outline"}
                >
                  {releasingPayment ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Releasing…</> :
                    <><Play className="mr-2 h-4 w-4" />Release {formatCurrency(job.paymentAmount, job.token)} payment</>}
                </Button>
                <div className="text-xs text-muted-foreground text-center">
                  Remaining in escrow: {formatCurrency(job.depositedAmount, job.token)}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Freelancer apply / status */}
      {isFreelancer && job.status === "open" && (
        <Card>
          <CardContent className="pt-6">
            {!hasApplied && !showApplyForm && (
              <Button className="w-full" onClick={() => setShowApplyForm(true)}>
                Apply to this job
              </Button>
            )}
            {myApplication && !showApplyForm && (
              <div className={cn("text-sm text-center rounded-md px-3 py-2",
                myApplication.status === "pending" && "bg-yellow-50 text-yellow-700",
                myApplication.status === "accepted" && "bg-green-50 text-green-700",
                myApplication.status === "rejected" && "bg-red-50 text-red-600",
              )}>
                {myApplication.status === "pending" && "Your application is under review"}
                {myApplication.status === "accepted" && "🎉 You've been accepted! Waiting for the client to deposit funds."}
                {myApplication.status === "rejected" && "Your application was not selected"}
              </div>
            )}
            {showApplyForm && (
              <form onSubmit={handleApply} className="space-y-4">
                <div className="grid gap-1.5">
                  <Label>Cover letter *</Label>
                  <Textarea
                    rows={5}
                    placeholder="Tell the client about yourself and why you're a great fit for this role…"
                    value={coverLetter}
                    onChange={e => setCoverLetter(e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>CV / Resume (optional)</Label>
                  <Label htmlFor="cv-upload" className="cursor-pointer">
                    <div className="flex items-center gap-2 text-sm border rounded-md px-3 py-2 hover:bg-muted transition-colors">
                      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      {cvFileName ?? (uploading ? "Uploading…" : "Upload CV / Resume")}
                      {cvPath && <CheckCircle2 className="h-4 w-4 text-green-500 ml-auto" />}
                    </div>
                    <input id="cv-upload" type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={handleCvUpload} disabled={uploading} />
                  </Label>
                </div>
                <div className="flex gap-3">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setShowApplyForm(false)}>Cancel</Button>
                  <Button type="submit" className="flex-1" disabled={applying || uploading}>
                    {applying ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting…</> : "Submit application"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {isAccepted && job.status === "active" && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-green-700">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">You're hired! The client will release payments on schedule.</span>
            </div>
            {job.nextPaymentAt && (
              <p className="text-sm text-green-600 mt-2">Next payment: {formatDate(job.nextPaymentAt)}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Applications (client view) */}
      {isClient && job.applications.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Applications ({job.applications.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {job.applications.map(app => (
              <div key={app.id} className="border rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={app.applicantAvatarUrl ?? undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs">
                        {(app.applicantUsername ?? "U").slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-sm">@{app.applicantUsername ?? "Unknown"}</p>
                      <p className="text-xs text-muted-foreground font-mono">{app.applicantAddress.slice(0, 8)}…</p>
                    </div>
                  </div>
                  <span className={cn("text-xs px-2 py-0.5 rounded-full border font-medium",
                    app.status === "pending" && "bg-yellow-50 text-yellow-700 border-yellow-200",
                    app.status === "accepted" && "bg-green-50 text-green-700 border-green-200",
                    app.status === "rejected" && "bg-red-50 text-red-600 border-red-200",
                  )}>
                    {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                  </span>
                </div>

                <p className="text-sm text-muted-foreground line-clamp-3">{app.coverLetter}</p>

                {app.cvUrl && (
                  <a href={app.cvUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline">
                    <FileText className="h-3.5 w-3.5" />
                    View CV <ExternalLink className="h-3 w-3" />
                  </a>
                )}

                {app.status === "pending" && job.status === "open" && (
                  <Button
                    size="sm"
                    onClick={() => handleAcceptApplication(app.id)}
                    disabled={depositingId === app.id}
                  >
                    {depositingId === app.id ? <><Loader2 className="mr-2 h-3 w-3 animate-spin" />Accepting…</> : <><CheckCircle2 className="mr-2 h-3 w-3" />Accept</>}
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
