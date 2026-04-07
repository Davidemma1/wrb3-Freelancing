import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";
import { Landing } from "@/pages/landing";
import { Auth } from "@/pages/auth";
import { Dashboard } from "@/pages/dashboard";
import { ContractNew } from "@/pages/contract-new";
import { ContractDetail } from "@/pages/contract-detail";
import { Onboarding } from "@/pages/onboarding";
import { Profile } from "@/pages/profile";
import { Jobs } from "@/pages/jobs";
import { JobNew } from "@/pages/job-new";
import { JobDetail } from "@/pages/job-detail";
import { WalletProvider } from "@/contexts/WalletContext";
import { UserProvider } from "@/contexts/UserContext";
import { useUser } from "@/contexts/UserContext";
import { useWallet } from "@/contexts/WalletContext";

const queryClient = new QueryClient();

function OnboardingGuard({ children }: { children: React.ReactNode }) {
  const { status, address } = useWallet();
  const { needsOnboarding, loading } = useUser();
  const [location, navigate] = useLocation();

  useEffect(() => {
    if (
      status === "connected" &&
      address &&
      !loading &&
      needsOnboarding &&
      location !== "/onboarding" &&
      location !== "/" &&
      location !== "/auth"
    ) {
      navigate("/onboarding");
    }
  }, [status, address, loading, needsOnboarding, location, navigate]);

  if (status === "connected" && loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <>{children}</>;
}

function Router() {
  return (
    <OnboardingGuard>
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/auth" component={Auth} />
        <Route path="/onboarding" component={Onboarding} />
        <Route path="/dashboard">
          <Layout><Dashboard /></Layout>
        </Route>
        <Route path="/profile">
          <Layout><Profile /></Layout>
        </Route>
        <Route path="/contract/new">
          <Layout><ContractNew /></Layout>
        </Route>
        <Route path="/contract/:id">
          {(params) => <Layout><ContractDetail id={params.id} /></Layout>}
        </Route>
        <Route path="/jobs">
          <Layout><Jobs /></Layout>
        </Route>
        <Route path="/jobs/new">
          <Layout><JobNew /></Layout>
        </Route>
        <Route path="/jobs/:id">
          {(params) => <Layout><JobDetail id={params.id} /></Layout>}
        </Route>
        <Route component={NotFound} />
      </Switch>
    </OnboardingGuard>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WalletProvider>
          <UserProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster />
          </UserProvider>
        </WalletProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
