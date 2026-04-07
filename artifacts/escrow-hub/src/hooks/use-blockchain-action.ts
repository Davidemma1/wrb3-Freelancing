/**
 * useEscrowAction
 *
 * Custodial escrow model (Option 1):
 *  - All escrow logic lives in the PostgreSQL backend (REST API)
 *  - Starkzap / Cartridge is used only for wallet identity (the user's real address)
 *  - This hook wraps every API mutation with uniform loading state and toast feedback
 */

import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";

interface RunOptions {
  action: () => Promise<unknown>;
  onSuccess?: () => void | Promise<void>;
  successMessage?: string;
  successDescription?: string;
  errorMessage?: string;
}

export function useBlockchainAction() {
  const { toast } = useToast();
  const [isPending, setIsPending] = useState(false);

  const run = useCallback(
    async (opts: RunOptions) => {
      setIsPending(true);
      try {
        const result = await opts.action();
        toast({
          title: opts.successMessage ?? "Done",
          description: opts.successDescription ?? "Escrow state updated successfully.",
        });
        await opts.onSuccess?.();
        return result;
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : opts.errorMessage ?? "Action failed";
        toast({ title: "Error", description: msg, variant: "destructive" });
        throw err;
      } finally {
        setIsPending(false);
      }
    },
    [toast],
  );

  return { run, isPending };
}
