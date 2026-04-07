import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useWallet } from "@/contexts/WalletContext";
import { useUser } from "@/contexts/UserContext";
import { useSessionTimeout } from "@/hooks/use-session-timeout";
import { Loader2, Zap, User, LogOut, Briefcase, LayoutDashboard, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const [location] = useLocation();
  const active = location === href || location.startsWith(href + "/");
  return (
    <Link
      href={href}
      className={
        active
          ? "text-sm font-medium text-foreground"
          : "text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
      }
    >
      {children}
    </Link>
  );
}

function UserMenu() {
  const { status, address, walletName, walletIcon, disconnect } = useWallet();
  const { user } = useUser();
  const { toast } = useToast();

  useSessionTimeout(
    async () => {
      await disconnect();
      toast({
        title: "Session expired",
        description: "You were logged out after 30 minutes of inactivity.",
      });
    },
    status === "connected"
  );

  if (status === "connecting") {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Connecting…
      </div>
    );
  }

  if (status !== "connected" || !address) return null;

  const short = `${address.slice(0, 6)}…${address.slice(-4)}`;
  const initials = (user?.username || "U").slice(0, 2).toUpperCase();
  const avatarSrc = user?.avatarUrl ?? undefined;

  const copyAddress = () => {
    navigator.clipboard.writeText(address);
    toast({ title: "Address copied!" });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2 rounded-full border px-2 py-1 hover:bg-muted transition-colors">
          <Avatar className="h-7 w-7">
            <AvatarImage src={avatarSrc} />
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">{initials}</AvatarFallback>
          </Avatar>
          <span className="text-sm font-medium hidden sm:block">
            {user ? `@${user.username}` : short}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col gap-1">
            {user && <span className="font-semibold">@{user.username}</span>}
            <span className="text-xs text-muted-foreground capitalize">{user?.role ?? "Guest"}</span>
            <button
              onClick={copyAddress}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mt-0.5"
            >
              <Copy className="h-3 w-3" />
              {short}
            </button>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile" className="flex items-center gap-2 cursor-pointer">
            <User className="h-4 w-4" />
            My profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/dashboard" className="flex items-center gap-2 cursor-pointer">
            <LayoutDashboard className="h-4 w-4" />
            Dashboard
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/jobs" className="flex items-center gap-2 cursor-pointer">
            <Briefcase className="h-4 w-4" />
            Jobs
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-red-600 focus:text-red-600 cursor-pointer"
          onClick={disconnect}
        >
          <LogOut className="h-4 w-4 mr-2" />
          Disconnect wallet
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { status } = useWallet();
  const isConnected = status === "connected";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl">
              H
            </div>
            <span className="font-bold text-xl tracking-tight">Hub</span>
          </Link>

          <nav className="flex items-center gap-5">
            <Badge
              variant="outline"
              className="hidden sm:flex items-center gap-1 text-xs font-normal text-green-600 border-green-200 bg-green-50"
            >
              <Zap className="h-3 w-3" />
              Secured Escrow
            </Badge>

            {isConnected && (
              <>
                <NavLink href="/dashboard">Dashboard</NavLink>
                <NavLink href="/jobs">Jobs</NavLink>
              </>
            )}

            {isConnected ? (
              <UserMenu />
            ) : (
              <Button variant="outline" size="sm" asChild>
                <Link href="/auth">Sign In</Link>
              </Button>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
