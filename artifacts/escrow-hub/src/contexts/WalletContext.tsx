import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { connect, disconnect as gsnDisconnect } from "@starknet-io/get-starknet";
import type { StarknetWindowObject } from "@starknet-io/get-starknet";

// ────────────────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────────────────

export type WalletStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export interface WalletState {
  status: WalletStatus;
  wallet: StarknetWindowObject | null;
  address: string | null;
  walletName: string | null;
  walletIcon: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  error: string | null;
}

// ────────────────────────────────────────────────────────────────────────────
// Context
// ────────────────────────────────────────────────────────────────────────────

const WalletContext = createContext<WalletState | null>(null);

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>");
  return ctx;
}

// ────────────────────────────────────────────────────────────────────────────
// Provider
// ────────────────────────────────────────────────────────────────────────────

const LAST_WALLET_KEY = "escrowhub_last_wallet";
const LAST_ACTIVITY_KEY = "escrowhub_last_activity";

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>("idle");
  const [wallet, setWallet] = useState<StarknetWindowObject | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [walletName, setWalletName] = useState<string | null>(null);
  const [walletIcon, setWalletIcon] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Attempt silent reconnect to the last used wallet on mount
  useEffect(() => {
    const lastWallet = localStorage.getItem(LAST_WALLET_KEY);
    if (!lastWallet) return;

    let cancelled = false;
    (async () => {
      try {
        const swo = await connect({
          modalMode: "neverAsk",
          modalTheme: "dark",
        });
        if (cancelled || !swo) return;
        const addr = swo.account?.address ?? null;
        if (!addr) return;
        setWallet(swo);
        setAddress(addr);
        setWalletName(swo.name ?? null);
        setWalletIcon(swo.icon ?? null);
        setStatus("connected");
      } catch {
        // Silent fail — user will click "Sign In" manually
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const connectWallet = useCallback(async () => {
    setStatus("connecting");
    setError(null);
    // Clear any stale activity timestamp so the session timer starts fresh
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    try {
      // Opens the wallet picker modal — user chooses Braavos, ArgentX, etc.
      const swo = await connect({
        modalMode: "alwaysAsk",
        modalTheme: "dark",
      });
      if (!swo) {
        // User closed the modal without selecting
        setStatus("idle");
        return;
      }
      await swo.enable({ starknetVersion: "v5" });
      const addr = swo.account?.address ?? null;
      setWallet(swo);
      setAddress(addr);
      setWalletName(swo.name ?? null);
      setWalletIcon(swo.icon ?? null);
      setStatus("connected");
      if (swo.id) localStorage.setItem(LAST_WALLET_KEY, swo.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to connect wallet";
      setError(msg);
      setStatus("error");
    }
  }, []);

  const disconnectWallet = useCallback(async () => {
    try {
      if (wallet) await gsnDisconnect(wallet);
    } finally {
      setWallet(null);
      setAddress(null);
      setWalletName(null);
      setWalletIcon(null);
      setStatus("disconnected");
      localStorage.removeItem(LAST_WALLET_KEY);
      localStorage.removeItem(LAST_ACTIVITY_KEY);
    }
  }, [wallet]);

  return (
    <WalletContext.Provider
      value={{
        status,
        wallet,
        address,
        walletName,
        walletIcon,
        connect: connectWallet,
        disconnect: disconnectWallet,
        error,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}
