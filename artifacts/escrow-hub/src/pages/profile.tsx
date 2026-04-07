import { useState, useRef } from "react";
import { useWallet } from "@/contexts/WalletContext";
import { useUser } from "@/contexts/UserContext";
import { useFileUpload } from "@/hooks/use-file-upload";
import { useWalletBalance } from "@/hooks/use-wallet-balance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  Upload, Loader2, Save, Copy, ExternalLink,
  Linkedin, Twitter, Globe, Instagram, Coins
} from "lucide-react";
import { SiTiktok } from "react-icons/si";
import { cn } from "@/lib/utils";

export function Profile() {
  const { address } = useWallet();
  const { user, refetch, updateProfile } = useUser();
  const { balance, loading: balanceLoading } = useWalletBalance(address);
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  // Edit form state
  const [form, setForm] = useState({
    username: user?.username ?? "",
    linkedin: user?.linkedin ?? "",
    twitter: user?.twitter ?? "",
    tiktok: user?.tiktok ?? "",
    instagram: user?.instagram ?? "",
    portfolioUrl: user?.portfolioUrl ?? "",
    avatarPath: user?.avatarPath ?? null as string | null,
  });

  const { upload, uploading } = useFileUpload({
    onSuccess: (result) => {
      setForm(prev => ({ ...prev, avatarPath: result.objectPath }));
    },
  });

  const startEdit = () => {
    setForm({
      username: user?.username ?? "",
      linkedin: user?.linkedin ?? "",
      twitter: user?.twitter ?? "",
      tiktok: user?.tiktok ?? "",
      instagram: user?.instagram ?? "",
      portfolioUrl: user?.portfolioUrl ?? "",
      avatarPath: user?.avatarPath ?? null,
    });
    setAvatarPreview(null);
    setEditing(true);
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarPreview(URL.createObjectURL(file));
    await upload(file);
  };

  const handleSave = async () => {
    if (!address) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/users/${address}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.username.trim() || undefined,
          avatarPath: form.avatarPath,
          linkedin: form.linkedin.trim() || null,
          twitter: form.twitter.trim() || null,
          tiktok: form.tiktok.trim() || null,
          instagram: form.instagram.trim() || null,
          portfolioUrl: form.portfolioUrl.trim() || null,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      const updated = await res.json();
      updateProfile(updated);
      await refetch();
      setEditing(false);
      setAvatarPreview(null);
      toast({ title: "Profile updated!" });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Update failed", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const copyAddress = () => {
    if (address) navigator.clipboard.writeText(address);
    toast({ title: "Address copied!" });
  };

  if (!user) return null;

  const avatarSrc = editing
    ? (avatarPreview ?? (user.avatarPath ? `/api/storage${user.avatarPath}` : undefined))
    : (user.avatarUrl ?? undefined);

  const initials = (user.username || "U").slice(0, 2).toUpperCase();

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Profile</h1>
        {!editing ? (
          <Button variant="outline" onClick={startEdit}>Edit profile</Button>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => { setEditing(false); setAvatarPreview(null); }}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || uploading}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        )}
      </div>

      {/* Avatar + identity */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start gap-6">
            <div className="relative">
              <Avatar className="h-24 w-24">
                <AvatarImage src={avatarSrc} />
                <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">{initials}</AvatarFallback>
              </Avatar>
              {editing && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md hover:bg-primary/90 transition-colors"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                </button>
              )}
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
            </div>

            <div className="flex-1 space-y-3">
              {editing ? (
                <div className="grid gap-1.5">
                  <Label>Username</Label>
                  <Input value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))} />
                </div>
              ) : (
                <div>
                  <h2 className="text-xl font-semibold">@{user.username}</h2>
                  <Badge variant="secondary" className="mt-1 capitalize">{user.role}</Badge>
                </div>
              )}

              {/* USDC Balance */}
              <div className="flex items-center gap-2 text-sm">
                <Coins className="h-4 w-4 text-green-500" />
                <span className="text-muted-foreground">USDC Balance:</span>
                {balanceLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <span className="font-semibold">{balance ?? "0.00"} USDC</span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Account (locked) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account details</CardTitle>
          <CardDescription>These cannot be changed</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-1.5">
            <Label className="text-muted-foreground text-xs">Email address</Label>
            <div className="bg-muted rounded-md px-3 py-2 text-sm">{user.email}</div>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-muted-foreground text-xs">Wallet address</Label>
            <div className="flex items-center gap-2">
              <div className="bg-muted rounded-md px-3 py-2 text-sm font-mono flex-1 truncate">{address}</div>
              <Button variant="ghost" size="icon" className="shrink-0" onClick={copyAddress}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Social links */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Social links</CardTitle>
          <CardDescription>Help others find you across the web</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {editing ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Linkedin className="h-4 w-4 text-muted-foreground shrink-0" />
                <Input placeholder="LinkedIn URL" value={form.linkedin} onChange={e => setForm(p => ({ ...p, linkedin: e.target.value }))} />
              </div>
              <div className="flex items-center gap-3">
                <Twitter className="h-4 w-4 text-muted-foreground shrink-0" />
                <Input placeholder="X (Twitter) URL" value={form.twitter} onChange={e => setForm(p => ({ ...p, twitter: e.target.value }))} />
              </div>
              <div className="flex items-center gap-3">
                <SiTiktok className="h-4 w-4 text-muted-foreground shrink-0" />
                <Input placeholder="TikTok URL" value={form.tiktok} onChange={e => setForm(p => ({ ...p, tiktok: e.target.value }))} />
              </div>
              <div className="flex items-center gap-3">
                <Instagram className="h-4 w-4 text-muted-foreground shrink-0" />
                <Input placeholder="Instagram URL" value={form.instagram} onChange={e => setForm(p => ({ ...p, instagram: e.target.value }))} />
              </div>
              <div className="flex items-center gap-3">
                <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                <Input placeholder="Portfolio / website URL" value={form.portfolioUrl} onChange={e => setForm(p => ({ ...p, portfolioUrl: e.target.value }))} />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {[
                { icon: <Linkedin className="h-4 w-4" />, label: "LinkedIn", value: user.linkedin },
                { icon: <Twitter className="h-4 w-4" />, label: "X / Twitter", value: user.twitter },
                { icon: <SiTiktok className="h-4 w-4" />, label: "TikTok", value: user.tiktok },
                { icon: <Instagram className="h-4 w-4" />, label: "Instagram", value: user.instagram },
                { icon: <Globe className="h-4 w-4" />, label: "Portfolio", value: user.portfolioUrl },
              ].map(({ icon, label, value }) => (
                <div key={label} className={cn("flex items-center gap-3 text-sm", !value && "opacity-40")}>
                  <span className="text-muted-foreground">{icon}</span>
                  <span className="text-muted-foreground w-24 shrink-0">{label}</span>
                  {value ? (
                    <a href={value} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate flex items-center gap-1">
                      {value} <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-muted-foreground">Not set</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Swap section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Token swap</CardTitle>
          <CardDescription>Swap USDC ↔ STRK via AVNU on Starknet Sepolia</CardDescription>
        </CardHeader>
        <CardContent>
          <a
            href="https://app.avnu.fi/?tokenFrom=0x53c91253bc9682c04929ca02ed00b3e423f6710d2ee7e0d5ebb06f3ecf368a8&tokenTo=0x4718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" className="w-full gap-2">
              <ExternalLink className="h-4 w-4" />
              Open AVNU Swap
            </Button>
          </a>
          <p className="text-xs text-muted-foreground mt-2 text-center">Opens AVNU DEX — gasless swaps available via AVNU paymaster</p>
        </CardContent>
      </Card>
    </div>
  );
}
