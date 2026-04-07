import { useState, useEffect } from "react";
import { RpcProvider, Contract } from "starknet";

// USDC contract address on Starknet Sepolia
const USDC_ADDRESS = "0x053c91253bc9682c04929ca02ed00b3e423f6710d2ee7e0d5ebb06f3ecf368a8";
const USDC_DECIMALS = 6;

const ERC20_ABI = [
  {
    name: "balanceOf",
    type: "function",
    inputs: [{ name: "account", type: "core::starknet::contract_address::ContractAddress" }],
    outputs: [{ type: "core::integer::u256" }],
    state_mutability: "view",
  },
] as const;

const provider = new RpcProvider({ nodeUrl: "https://starknet-sepolia.public.blastapi.io/rpc/v0_7" });

export function useWalletBalance(address: string | null) {
  const [balance, setBalance] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) {
      setBalance(null);
      return;
    }

    let cancelled = false;

    async function fetchBalance() {
      setLoading(true);
      setError(null);
      try {
        const contract = new Contract(ERC20_ABI as any, USDC_ADDRESS, provider);
        const result = await contract.balanceOf(address!);
        if (cancelled) return;
        // result is a uint256 (BigInt)
        const raw = typeof result === "bigint" ? result : BigInt(result?.toString?.() ?? "0");
        const formatted = (Number(raw) / Math.pow(10, USDC_DECIMALS)).toFixed(2);
        setBalance(formatted);
      } catch {
        if (!cancelled) {
          setBalance("0.00");
          setError("Could not fetch balance");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchBalance();
    const interval = setInterval(fetchBalance, 30_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [address]);

  return { balance, loading, error };
}
