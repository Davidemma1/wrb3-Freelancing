import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useWallet } from "@/contexts/WalletContext";

export interface UserProfile {
  walletAddress: string;
  role: "client" | "freelancer";
  email: string;
  username: string;
  avatarPath: string | null;
  avatarUrl: string | null;
  linkedin: string | null;
  twitter: string | null;
  tiktok: string | null;
  instagram: string | null;
  portfolioUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

interface UserContextValue {
  user: UserProfile | null;
  loading: boolean;
  needsOnboarding: boolean;
  refetch: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => void;
}

const UserContext = createContext<UserContextValue | null>(null);

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be used inside <UserProvider>");
  return ctx;
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const { address, status } = useWallet();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const fetchUser = useCallback(async (addr: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/users/${addr}`);
      if (res.status === 404) {
        setUser(null);
        setNeedsOnboarding(true);
      } else if (res.ok) {
        const data = await res.json();
        setUser(data);
        setNeedsOnboarding(false);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const refetch = useCallback(async () => {
    if (address) await fetchUser(address);
  }, [address, fetchUser]);

  const updateProfile = useCallback((updates: Partial<UserProfile>) => {
    setUser(prev => prev ? { ...prev, ...updates } : null);
  }, []);

  useEffect(() => {
    if (status === "connected" && address) {
      fetchUser(address);
    } else if (status === "disconnected" || status === "idle") {
      setUser(null);
      setNeedsOnboarding(false);
      setLoading(false);
    }
  }, [status, address, fetchUser]);

  return (
    <UserContext.Provider value={{ user, loading, needsOnboarding, refetch, updateProfile }}>
      {children}
    </UserContext.Provider>
  );
}
