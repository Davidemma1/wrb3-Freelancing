import { useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Wallet } from "lucide-react";
import { useWallet } from "@/contexts/WalletContext";
import { useToast } from "@/hooks/use-toast";

export function Auth() {
  const [, setLocation] = useLocation();
  const { connect, status, error } = useWallet();
  const { toast } = useToast();

  useEffect(() => {
    if (status === "connected") {
      setLocation("/dashboard");
    }
  }, [status, setLocation]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Connection failed",
        description: error,
        variant: "destructive",
      });
    }
  }, [error, toast]);

  const isConnecting = status === "connecting";

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <div className="inline-flex h-12 w-12 rounded-xl bg-primary text-primary-foreground items-center justify-center font-bold text-2xl mb-6 shadow-sm">
            H
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome to Hub</h1>
          <p className="text-muted-foreground mt-2">Connect your Starknet wallet to manage escrow contracts</p>
        </div>

        <Card className="border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle>Connect Wallet</CardTitle>
            <CardDescription>
              Use any Starknet wallet — Braavos, ArgentX, or others.
              Make sure it is set to <strong>Starknet Sepolia</strong> testnet.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              className="w-full h-12 text-base font-medium"
              onClick={connect}
              disabled={isConnecting}
            >
              {isConnecting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting…
                </>
              ) : (
                <>
                  <Wallet className="mr-2 h-4 w-4" />
                  Connect Starknet Wallet
                </>
              )}
            </Button>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <WalletOption
                name="Braavos"
                description="Mobile & browser"
                logo="https://braavos.app/favicon.ico"
              />
              <WalletOption
                name="ArgentX"
                description="Browser extension"
                logo="https://www.argent.xyz/favicon.ico"
              />
            </div>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">
                  Starknet Sepolia Testnet
                </span>
              </div>
            </div>

            <p className="text-xs text-center text-muted-foreground leading-relaxed">
              No tokens are required to browse. To create or deposit into a contract,
              your wallet must be connected to Starknet Sepolia.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function WalletOption({
  name,
  description,
  logo,
}: {
  name: string;
  description: string;
  logo: string;
}) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
      <img
        src={logo}
        alt={name}
        className="h-7 w-7 rounded"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = "none";
        }}
      />
      <div>
        <div className="text-sm font-medium">{name}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
    </div>
  );
}
