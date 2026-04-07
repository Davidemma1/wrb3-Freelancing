import { useState } from "react";
import { Link, useLocation } from "wouter";
import { 
  useGetContract, 
  useDepositFunds, 
  useSubmitMilestone, 
  useApproveMilestone, 
  useRaiseDispute,
  getGetContractQueryKey,
  MilestoneStatus,
  ContractStatus
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatCurrency, formatAddress, formatDate, cn } from "@/lib/utils";
import { ArrowLeft, CheckCircle2, AlertCircle, Clock, ShieldCheck, Loader2, FileText, Link as LinkIcon, CheckCheck, Trash2 } from "lucide-react";
import { useWallet } from "@/contexts/WalletContext";
import { useBlockchainAction } from "@/hooks/use-blockchain-action";
import { useToast } from "@/hooks/use-toast";

export function ContractDetail({ id }: { id: string }) {
  const contractId = parseInt(id);
  const queryClient = useQueryClient();
  const { address: walletAddress } = useWallet();
  const { run, isPending } = useBlockchainAction();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const { data: contract, isLoading } = useGetContract(contractId, {
    query: { enabled: !!contractId, queryKey: getGetContractQueryKey(contractId) }
  });

  const depositFunds = useDepositFunds();
  const submitMilestone = useSubmitMilestone();
  const approveMilestone = useApproveMilestone();
  const raiseDispute = useRaiseDispute();

  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [selectedMilestoneIndex, setSelectedMilestoneIndex] = useState<number | null>(null);
  const [proofUrl, setProofUrl] = useState("");
  const [proofDesc, setProofDesc] = useState("");
  
  const [disputeDialogOpen, setDisputeDialogOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (isLoading) {
    return <div className="flex h-[50vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (!contract) {
    return <div className="text-center py-12 text-muted-foreground">Contract not found</div>;
  }

  // Determine role — real wallet address takes priority, else treat as client (demo)
  const effectiveAddress = walletAddress ?? "0xDemo...User1";
  const isClient = effectiveAddress === contract.clientAddress || (!walletAddress && effectiveAddress === "0xDemo...User1");
  const isFreelancer = effectiveAddress === contract.freelancerAddress;
  const progress = (contract.completedMilestones / contract.milestoneCount) * 100;

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getGetContractQueryKey(contractId) });

  // ── Deposit ──────────────────────────────────────────────────────────────
  const handleDeposit = () => {
    run({
      action: () => depositFunds.mutateAsync({ id: contractId, data: { walletAddress: effectiveAddress } }),
      onSuccess: invalidate,
      successMessage: "Funds deposited into escrow",
      successDescription: "The full contract amount is now secured and ready.",
    });
  };

  // ── Submit milestone ──────────────────────────────────────────────────────
  const handleSubmitMilestone = () => {
    if (selectedMilestoneIndex === null) return;
    run({
      action: () => submitMilestone.mutateAsync({
        id: contractId,
        milestoneIndex: selectedMilestoneIndex,
        data: { walletAddress: contract.freelancerAddress, proofUrl, proofDescription: proofDesc },
      }),
      onSuccess: async () => {
        setSubmitDialogOpen(false);
        setProofUrl("");
        setProofDesc("");
        await invalidate();
      },
      successMessage: "Work submitted",
      successDescription: "The client has been notified to review your submission.",
    });
  };

  // ── Approve milestone ─────────────────────────────────────────────────────
  const handleApproveMilestone = (index: number) => {
    run({
      action: () => approveMilestone.mutateAsync({ id: contractId, milestoneIndex: index, data: { walletAddress: effectiveAddress } }),
      onSuccess: invalidate,
      successMessage: "Milestone approved",
      successDescription: "Payment has been released to the freelancer.",
    });
  };

  // ── Dispute ───────────────────────────────────────────────────────────────
  const handleDispute = () => {
    run({
      action: () => raiseDispute.mutateAsync({ id: contractId, data: { walletAddress: effectiveAddress, reason: disputeReason } }),
      onSuccess: async () => {
        setDisputeDialogOpen(false);
        setDisputeReason("");
        await invalidate();
      },
      successMessage: "Dispute raised",
      successDescription: "Contract is frozen until the dispute is resolved.",
    });
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!walletAddress) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/contracts/${contractId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientAddress: walletAddress }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to delete");
      }
      toast({ title: "Contract deleted" });
      navigate("/dashboard");
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Delete failed", variant: "destructive" });
      setDeleteDialogOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const canDelete = isClient && !contract.freelancerAddress && contract.status === "pending_deposit";

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <Link href="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
        </Link>
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{contract.title}</h1>
            <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-muted-foreground">
              <span>ID: #{contract.id}</span>
              <span>•</span>
              <span>Created {formatDate(contract.createdAt)}</span>
              <span>•</span>
              <span className="flex items-center">
                <ShieldCheck className="mr-1 h-4 w-4 text-green-500" />
                Secured Escrow
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canDelete && (
              <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="text-destructive border-destructive/20 hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" /> Delete
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Delete contract?</DialogTitle>
                    <DialogDescription>
                      This will permanently delete <strong>"{contract.title}"</strong> and all its milestones. This cannot be undone.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter className="gap-2">
                    <Button variant="ghost" onClick={() => setDeleteDialogOpen(false)} disabled={deleting}>Cancel</Button>
                    <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
                      {deleting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting…</> : "Yes, delete contract"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
            {contract.status === ContractStatus.pending_deposit && isClient && (
              <Button onClick={handleDeposit} disabled={isPending}>
                {isPending
                  ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  : "Deposit Funds"
                }
              </Button>
            )}
            {contract.status === ContractStatus.active && (
              <Dialog open={disputeDialogOpen} onOpenChange={setDisputeDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="text-destructive border-destructive/20 hover:bg-destructive/10">
                    <AlertCircle className="mr-2 h-4 w-4" /> Raise Dispute
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Raise Dispute</DialogTitle>
                    <DialogDescription>
                      This will halt all payments until the dispute is resolved by an admin.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Reason for dispute</label>
                      <Textarea 
                        placeholder="Describe the issue in detail..." 
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        className="min-h-[100px]"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="ghost" onClick={() => setDisputeDialogOpen(false)}>Cancel</Button>
                    <Button
                      variant="destructive"
                      onClick={handleDispute}
                      disabled={!disputeReason || isPending}
                    >
                      {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Submit Dispute"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {/* Progress */}
          <Card>
            <CardHeader>
              <CardTitle>Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-end">
                <div className="text-2xl font-bold">{progress.toFixed(0)}%</div>
                <div className="text-sm text-muted-foreground">
                  {contract.completedMilestones} of {contract.milestoneCount} milestones
                </div>
              </div>
              <Progress value={progress} className="h-3" />
            </CardContent>
          </Card>

          {/* Milestones */}
          <Card>
            <CardHeader>
              <CardTitle>Milestones</CardTitle>
              <CardDescription>Track and manage project deliverables.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {contract.milestones.map((m, index) => (
                <div key={m.id} className="border rounded-xl p-4 transition-colors hover:border-primary/50 group">
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-lg">{index + 1}. {m.description}</span>
                        <StatusBadge status={m.status} />
                      </div>
                      <div className="text-sm font-medium text-muted-foreground">
                        Amount: {formatCurrency(m.amount, contract.token)}
                      </div>
                      {m.proofUrl && (
                        <div className="mt-2 flex items-center gap-2 text-sm text-blue-600 bg-blue-50 dark:bg-blue-900/20 p-2 rounded-md">
                          <LinkIcon className="h-4 w-4" />
                          <a href={m.proofUrl} target="_blank" rel="noopener noreferrer" className="underline hover:no-underline">
                            View Work Proof
                          </a>
                        </div>
                      )}
                      {m.proofDescription && (
                        <p className="text-sm mt-1 text-foreground/80 italic">"{m.proofDescription}"</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 md:self-start">
                      {/* Freelancer: submit work on pending milestones */}
                      {m.status === MilestoneStatus.pending && contract.status === ContractStatus.active && (isFreelancer || !walletAddress) && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => {
                            setSelectedMilestoneIndex(m.milestoneIndex);
                            setSubmitDialogOpen(true);
                          }}
                        >
                          Submit Work
                        </Button>
                      )}

                      {/* Client: approve submitted milestones */}
                      {m.status === MilestoneStatus.submitted && isClient && (
                        <Button
                          size="sm"
                          onClick={() => handleApproveMilestone(m.milestoneIndex)}
                          disabled={isPending}
                        >
                          {isPending
                            ? <Loader2 className="h-4 w-4 animate-spin" />
                            : <><CheckCheck className="mr-1 h-3 w-3" /> Approve & Release</>
                          }
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-4 border-b">
              <CardTitle className="text-lg">Financials</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Total Value</span>
                <span className="font-bold">{formatCurrency(contract.totalAmount, contract.token)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Deposited</span>
                <span className="font-medium text-green-600 dark:text-green-400">
                  {formatCurrency(contract.depositedAmount, contract.token)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4 border-b">
              <CardTitle className="text-lg">Parties</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wider">Client</div>
                <div className="font-mono text-sm bg-muted p-2 rounded flex items-center justify-between">
                  {formatAddress(contract.clientAddress)}
                  {isClient && <Badge variant="secondary" className="text-xs">You</Badge>}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wider">Freelancer</div>
                <div className="font-mono text-sm bg-muted p-2 rounded flex items-center justify-between">
                  {formatAddress(contract.freelancerAddress)}
                  {isFreelancer && <Badge variant="secondary" className="text-xs">You</Badge>}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 bg-primary/5 text-sm text-muted-foreground rounded-xl">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <p>
                  Funds are held in a secured custodial escrow and released automatically when milestones are approved by the client.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Submit Work Dialog */}
      <Dialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Work</DialogTitle>
            <DialogDescription>
              Provide proof of work for this milestone. The client will review and release payment upon approval.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Link to work (URL)</label>
              <Input
                placeholder="https://github.com/..."
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Notes for client</label>
              <Textarea
                placeholder="What was completed in this milestone..."
                value={proofDesc}
                onChange={(e) => setProofDesc(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSubmitDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmitMilestone} disabled={isPending}>
              {isPending
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : "Submit Work"
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const getColors = (s: string) => {
    switch (s) {
      case 'pending':   return 'bg-gray-100 text-gray-700 border-gray-200';
      case 'submitted': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'approved':  return 'bg-green-100 text-green-700 border-green-200';
      case 'disputed':  return 'bg-orange-100 text-orange-700 border-orange-200';
      default:          return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getIcon = (s: string) => {
    switch (s) {
      case 'pending':   return <Clock className="mr-1 h-3 w-3" />;
      case 'submitted': return <FileText className="mr-1 h-3 w-3" />;
      case 'approved':  return <CheckCircle2 className="mr-1 h-3 w-3" />;
      case 'disputed':  return <AlertCircle className="mr-1 h-3 w-3" />;
      default:          return null;
    }
  };

  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border", getColors(status))}>
      {getIcon(status)}
      {label}
    </span>
  );
}
