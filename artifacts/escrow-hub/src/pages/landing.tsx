import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Zap, TrendingUp, CheckCircle2 } from "lucide-react";

export function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="container mx-auto px-4 h-20 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl">
            H
          </div>
          <span className="font-bold text-xl tracking-tight">Hub</span>
        </div>
        <nav className="flex items-center gap-4">
          <Link href="/auth" className="text-sm font-medium hover:text-primary transition-colors">
            Sign In
          </Link>
          <Link href="/auth">
            <Button>Get Started</Button>
          </Link>
        </nav>
      </header>

      <main className="flex-1">
        <section className="py-24 md:py-32 container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center space-y-8">
            <div className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent bg-secondary text-secondary-foreground">
              Gasless. Secure. Yield-bearing.
            </div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight">
              Freelance escrow, <br/>
              <span className="text-primary">without the friction.</span>
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Professional milestone-based contracts with Web2-level UX. Post work, deposit funds, track progress, and get paid. No wallets or gas fees required.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Link href="/auth">
                <Button size="lg" className="w-full sm:w-auto text-lg h-12 px-8">
                  Sign In to Start
                </Button>
              </Link>
              <Link href="/auth">
                <Button size="lg" variant="outline" className="w-full sm:w-auto text-lg h-12 px-8">
                  View Demo
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="py-24 bg-muted/50 border-t">
          <div className="container mx-auto px-4">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold tracking-tight mb-4">How it works</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">A seamless process for both clients and freelancers.</p>
            </div>
            
            <div className="grid md:grid-cols-3 gap-12 max-w-5xl mx-auto">
              <div className="space-y-4">
                <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Zap className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-semibold">1. Create Contract</h3>
                <p className="text-muted-foreground">Define milestones, set amounts, and choose your preferred stablecoin.</p>
              </div>
              <div className="space-y-4">
                <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-semibold">2. Secure Deposit</h3>
                <p className="text-muted-foreground">Funds are locked securely and earn yield while work is being completed.</p>
              </div>
              <div className="space-y-4">
                <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <TrendingUp className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-semibold">3. Release Payment</h3>
                <p className="text-muted-foreground">Review submitted work and release funds instantly with no gas fees.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-24 container mx-auto px-4 border-t">
          <div className="bg-card border rounded-3xl p-8 md:p-16 max-w-5xl mx-auto flex flex-col md:flex-row items-center gap-12 shadow-sm">
            <div className="flex-1 space-y-6">
              <h2 className="text-3xl font-bold tracking-tight">Earn yield while you work</h2>
              <p className="text-lg text-muted-foreground">
                Deposited funds don't just sit there. They are put to work in low-risk DeFi protocols, generating yield that can offset platform fees or be distributed as a bonus.
              </p>
              <ul className="space-y-3">
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  <span>Automatic stablecoin yield generation</span>
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  <span>Fully transparent interest tracking</span>
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  <span>No lock-up periods or hidden fees</span>
                </li>
              </ul>
            </div>
            <div className="flex-1 w-full bg-muted rounded-2xl p-6 border shadow-inner">
              <div className="space-y-4">
                <div className="flex justify-between items-center pb-4 border-b">
                  <span className="font-medium text-muted-foreground">Locked Value</span>
                  <span className="text-xl font-bold">$12,450.00 USDC</span>
                </div>
                <div className="flex justify-between items-center pb-4 border-b">
                  <span className="font-medium text-muted-foreground">Current APY</span>
                  <span className="text-primary font-semibold">4.8%</span>
                </div>
                <div className="flex justify-between items-center pt-2">
                  <span className="font-medium">Total Yield Earned</span>
                  <span className="text-2xl font-bold text-primary">+$142.50</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="py-8 border-t">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          &copy; {new Date().getFullYear()} Escrow Hub. A decentralized showcase.
        </div>
      </footer>
    </div>
  );
}
