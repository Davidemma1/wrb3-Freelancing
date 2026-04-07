import { useState } from "react";
import { useLocation } from "wouter";
import { useWallet } from "@/contexts/WalletContext";
import { useUser } from "@/contexts/UserContext";
import { useFileUpload } from "@/hooks/use-file-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { Briefcase, User, Upload, Loader2, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Onboarding() {
  const { address } = useWallet();
  const { refetch } = useUser();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const [step, setStep] = useState<"role" | "details">("role");
  const [role, setRole] = useState<"client" | "freelancer" | null>(null);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [linkedin, setLinkedin] = useState("");
  const [twitter, setTwitter] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [instagram, setInstagram] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { upload, uploading } = useFileUpload({
    onSuccess: (result) => {
      setAvatarPath(result.objectPath);
    },
  });

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const preview = URL.createObjectURL(file);
    setAvatarPreview(preview);
    await upload(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address || !role) return;

    if (!email.trim() || !username.trim()) {
      toast({ title: "Required fields missing", description: "Email and username are required.", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/users/${address}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          email: email.trim(),
          username: username.trim(),
          avatarPath: avatarPath ?? undefined,
          linkedin: linkedin.trim() || undefined,
          twitter: twitter.trim() || undefined,
          tiktok: tiktok.trim() || undefined,
          instagram: instagram.trim() || undefined,
          portfolioUrl: portfolioUrl.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to create profile");
      }

      await refetch();
      toast({ title: "Profile created!", description: "Welcome to Escrow Hub." });
      navigate("/dashboard");
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Could not create profile",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!address) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Please connect your wallet first.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="h-12 w-12 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-2xl mx-auto mb-4">
            H
          </div>
          <h1 className="text-3xl font-bold">Welcome to Escrow Hub</h1>
          <p className="text-muted-foreground mt-2">Set up your profile to get started</p>
        </div>

        {/* Step: Role selection */}
        {step === "role" && (
          <div className="space-y-4">
            <p className="text-center text-sm text-muted-foreground mb-6">I want to use Escrow Hub as a...</p>
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setRole("client")}
                className={cn(
                  "flex flex-col items-center gap-4 p-6 rounded-xl border-2 transition-all",
                  role === "client"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-muted-foreground/40"
                )}
              >
                <div className={cn(
                  "h-14 w-14 rounded-full flex items-center justify-center",
                  role === "client" ? "bg-primary text-primary-foreground" : "bg-muted"
                )}>
                  <Briefcase className="h-7 w-7" />
                </div>
                <div className="text-center">
                  <div className="font-semibold text-lg">Client</div>
                  <div className="text-sm text-muted-foreground mt-1">Post jobs, create contracts, hire talent</div>
                </div>
                {role === "client" && <CheckCircle2 className="h-5 w-5 text-primary" />}
              </button>

              <button
                onClick={() => setRole("freelancer")}
                className={cn(
                  "flex flex-col items-center gap-4 p-6 rounded-xl border-2 transition-all",
                  role === "freelancer"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-muted-foreground/40"
                )}
              >
                <div className={cn(
                  "h-14 w-14 rounded-full flex items-center justify-center",
                  role === "freelancer" ? "bg-primary text-primary-foreground" : "bg-muted"
                )}>
                  <User className="h-7 w-7" />
                </div>
                <div className="text-center">
                  <div className="font-semibold text-lg">Freelancer</div>
                  <div className="text-sm text-muted-foreground mt-1">Find work, earn USDC, build your portfolio</div>
                </div>
                {role === "freelancer" && <CheckCircle2 className="h-5 w-5 text-primary" />}
              </button>
            </div>

            <Button
              className="w-full mt-4"
              disabled={!role}
              onClick={() => setStep("details")}
            >
              Continue as {role === "client" ? "Client" : role === "freelancer" ? "Freelancer" : "..."}
            </Button>
          </div>
        )}

        {/* Step: Profile details */}
        {step === "details" && (
          <Card>
            <CardHeader>
              <CardTitle>Complete your profile</CardTitle>
              <CardDescription>This information will be visible to other users on the platform.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Avatar upload */}
                <div className="flex flex-col items-center gap-3">
                  <Avatar className="h-20 w-20">
                    <AvatarImage src={avatarPreview ?? undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary text-2xl">
                      {username ? username[0].toUpperCase() : "?"}
                    </AvatarFallback>
                  </Avatar>
                  <Label htmlFor="avatar-upload" className="cursor-pointer">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground border rounded-md px-3 py-1.5 transition-colors">
                      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      {uploading ? "Uploading..." : "Upload photo"}
                    </div>
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarChange}
                      disabled={uploading}
                    />
                  </Label>
                </div>

                {/* Required fields */}
                <div className="grid gap-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="email">Email address *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="username">Username *</Label>
                    <Input
                      id="username"
                      value={username}
                      onChange={e => setUsername(e.target.value)}
                      placeholder="yourname"
                      required
                    />
                  </div>
                </div>

                {/* Wallet address (read-only) */}
                <div className="grid gap-1.5">
                  <Label className="text-muted-foreground">Connected wallet</Label>
                  <div className="bg-muted rounded-md px-3 py-2 text-sm font-mono text-muted-foreground truncate">
                    {address}
                  </div>
                </div>

                {/* Optional socials */}
                <div className="space-y-3">
                  <p className="text-sm font-medium text-muted-foreground">Social links (optional)</p>
                  <div className="grid gap-3">
                    <Input value={linkedin} onChange={e => setLinkedin(e.target.value)} placeholder="LinkedIn URL" />
                    <Input value={twitter} onChange={e => setTwitter(e.target.value)} placeholder="X (Twitter) URL" />
                    <Input value={tiktok} onChange={e => setTiktok(e.target.value)} placeholder="TikTok URL" />
                    <Input value={instagram} onChange={e => setInstagram(e.target.value)} placeholder="Instagram URL" />
                    <Input value={portfolioUrl} onChange={e => setPortfolioUrl(e.target.value)} placeholder="Portfolio / website URL" />
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button type="button" variant="outline" className="flex-1" onClick={() => setStep("role")}>
                    Back
                  </Button>
                  <Button type="submit" className="flex-1" disabled={submitting || uploading}>
                    {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating…</> : "Create profile"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
