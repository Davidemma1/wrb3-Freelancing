import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  useCreateContract, 
  useDepositFunds,
  CreateContractBodyToken 
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/contexts/WalletContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Plus, Trash2, ArrowRight, ArrowLeft, Loader2, CheckCircle2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

const contractSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  clientAddress: z.string().min(1, "Client address is required"),
  token: z.nativeEnum(CreateContractBodyToken),
  milestones: z.array(z.object({
    description: z.string().min(5, "Description must be at least 5 characters"),
    amount: z.string().refine(val => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Amount must be a positive number"),
  })).min(1, "At least one milestone is required"),
});

type ContractFormValues = z.infer<typeof contractSchema>;

export function ContractNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { address: walletAddress } = useWallet();
  const [step, setStep] = useState(1);
  const [createdContractId, setCreatedContractId] = useState<number | null>(null);
  
  const createContract = useCreateContract();
  const depositFunds = useDepositFunds();

  const form = useForm<ContractFormValues>({
    resolver: zodResolver(contractSchema),
    defaultValues: {
      title: "",
      description: "",
      clientAddress: walletAddress ?? "",
      token: CreateContractBodyToken.USDC,
      milestones: [{ description: "", amount: "" }],
    },
  });

  // Keep clientAddress in sync if wallet connects after mount
  useEffect(() => {
    if (walletAddress) {
      form.setValue("clientAddress", walletAddress);
    }
  }, [walletAddress, form]);

  const { fields, append, remove } = useFieldArray({
    name: "milestones",
    control: form.control,
  });

  const totalAmount = form.watch("milestones").reduce((sum, m) => sum + (parseFloat(m.amount) || 0), 0);
  const token = form.watch("token");

  const onSubmit = (data: ContractFormValues) => {
    createContract.mutate(
      { data },
      {
        onSuccess: (contract) => {
          setCreatedContractId(contract.id);
          setStep(4); // Deposit step
          toast({
            title: "Contract Created",
            description: "Your contract has been created successfully. Next, deposit funds.",
          });
        },
        onError: () => {
          toast({
            title: "Error",
            description: "Failed to create contract. Please try again.",
            variant: "destructive",
          });
        }
      }
    );
  };

  const handleDeposit = () => {
    if (!createdContractId) return;
    
    depositFunds.mutate(
      { id: createdContractId, data: { walletAddress: walletAddress ?? "0xDemo...User1" } },
      {
        onSuccess: () => {
          toast({
            title: "Funds Deposited",
            description: "Funds have been securely locked in escrow.",
          });
          setLocation(`/contract/${createdContractId}`);
        },
        onError: () => {
          toast({
            title: "Error",
            description: "Failed to deposit funds. Please try again.",
            variant: "destructive",
          });
        }
      }
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Create Contract</h1>
        <p className="text-muted-foreground">Setup a secure milestone-based contract.</p>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center justify-between relative pb-8">
        <div className="absolute top-4 left-0 w-full h-0.5 bg-border -z-10" />
        {[
          { num: 1, label: "Details" },
          { num: 2, label: "Milestones" },
          { num: 3, label: "Review" },
          { num: 4, label: "Deposit" }
        ].map((s) => (
          <div key={s.num} className="flex flex-col items-center gap-2 bg-background px-2">
            <div className={`h-8 w-8 rounded-full flex items-center justify-center font-semibold text-sm border-2 ${
              step === s.num ? 'border-primary bg-primary text-primary-foreground' :
              step > s.num ? 'border-primary bg-primary/10 text-primary' :
              'border-muted bg-muted text-muted-foreground'
            }`}>
              {step > s.num ? <CheckCircle2 className="h-4 w-4" /> : s.num}
            </div>
            <span className={`text-xs font-medium ${step >= s.num ? 'text-foreground' : 'text-muted-foreground'}`}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          {step === 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Contract Details</CardTitle>
                <CardDescription>Basic information about the project.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Website Redesign" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Describe the scope of work..." className="min-h-[100px]" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="clientAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client Address</FormLabel>
                      <FormControl>
                        <Input readOnly {...field} />
                      </FormControl>
                      <FormDescription>Your connected wallet — automatically set</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="token"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Payment Token</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a token" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={CreateContractBodyToken.USDC}>USDC (Circle)</SelectItem>
                          <SelectItem value={CreateContractBodyToken.USDT}>USDT (Tether)</SelectItem>
                          <SelectItem value={CreateContractBodyToken.DAI}>DAI</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription>Stablecoin used for all contract payments</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
              <CardFooter className="flex justify-end">
                <Button type="button" onClick={async () => {
                  const isValid = await form.trigger(['title', 'description', 'clientAddress', 'freelancerAddress', 'token']);
                  if (isValid) setStep(2);
                }}>
                  Next Step <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <CardHeader>
                <CardTitle>Milestones</CardTitle>
                <CardDescription>Break down the project into deliverable phases.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {fields.map((field, index) => (
                  <div key={field.id} className="flex gap-4 items-start p-4 border rounded-xl bg-muted/20">
                    <div className="flex-1 space-y-4">
                      <FormField
                        control={form.control}
                        name={`milestones.${index}.description`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Milestone {index + 1}</FormLabel>
                            <FormControl>
                              <Input placeholder="e.g. Initial wireframes" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`milestones.${index}.amount`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Amount ({token})</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" min="0" placeholder="1000.00" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    {fields.length > 1 && (
                      <Button type="button" variant="ghost" size="icon" className="mt-8 text-destructive" onClick={() => remove(index)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                
                <Button type="button" variant="outline" className="w-full border-dashed" onClick={() => append({ description: "", amount: "" })}>
                  <Plus className="mr-2 h-4 w-4" /> Add Milestone
                </Button>
                
                <div className="flex justify-between items-center p-4 bg-primary/5 text-primary rounded-xl border border-primary/20">
                  <span className="font-semibold">Total Contract Value</span>
                  <span className="text-xl font-bold">{formatCurrency(totalAmount, token)}</span>
                </div>
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button type="button" variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft className="mr-2 h-4 w-4" /> Back
                </Button>
                <Button type="button" onClick={async () => {
                  const isValid = await form.trigger(['milestones']);
                  if (isValid) setStep(3);
                }}>
                  Review <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <CardHeader>
                <CardTitle>Review Contract</CardTitle>
                <CardDescription>Verify details before creating the contract.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-2 gap-6 p-4 rounded-xl border bg-muted/20">
                  <div>
                    <div className="text-sm font-medium text-muted-foreground mb-1">Title</div>
                    <div className="font-medium">{form.getValues("title")}</div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-muted-foreground mb-1">Total Value</div>
                    <div className="font-bold text-primary">{formatCurrency(totalAmount, token)}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-sm font-medium text-muted-foreground mb-1">Description</div>
                    <div className="text-sm text-foreground/80">{form.getValues("description")}</div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-muted-foreground mb-1">Client</div>
                    <div className="text-sm">{form.getValues("clientAddress")}</div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-muted-foreground mb-1">Freelancer</div>
                    <div className="text-sm">{form.getValues("freelancerAddress")}</div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-3">Milestones</h4>
                  <div className="space-y-2">
                    {form.getValues("milestones").map((m, i) => (
                      <div key={i} className="flex justify-between items-center p-3 border rounded-lg">
                        <div className="text-sm font-medium">{i + 1}. {m.description}</div>
                        <div className="font-semibold">{formatCurrency(m.amount, token)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button type="button" variant="ghost" onClick={() => setStep(2)} disabled={createContract.isPending}>
                  <ArrowLeft className="mr-2 h-4 w-4" /> Edit Milestones
                </Button>
                <Button type="submit" disabled={createContract.isPending}>
                  {createContract.isPending ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</>
                  ) : (
                    "Create Contract"
                  )}
                </Button>
              </CardFooter>
            </Card>
          )}
        </form>
      </Form>

      {step === 4 && (
        <Card className="border-primary/50 shadow-md">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <CardTitle className="text-2xl">Contract Created</CardTitle>
            <CardDescription>
              Your contract is ready. You must deposit the total amount to start the project.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center pt-6">
            <div className="p-6 bg-muted rounded-2xl mb-8">
              <div className="text-sm font-medium text-muted-foreground mb-2">Total Amount Required</div>
              <div className="text-4xl font-bold text-primary tracking-tight">
                {formatCurrency(totalAmount, token)}
              </div>
              <div className="mt-4 text-xs text-muted-foreground max-w-sm mx-auto">
                Funds will be held in secured escrow and released to the freelancer only upon your approval of each milestone.
              </div>
            </div>
            
            <div className="flex flex-col items-center justify-center gap-3">
              <Button size="lg" className="w-full max-w-md h-12 text-lg" onClick={handleDeposit} disabled={depositFunds.isPending}>
                {depositFunds.isPending ? (
                  <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Depositing...</>
                ) : (
                  "Deposit Funds"
                )}
              </Button>
              <Button variant="ghost" className="w-full max-w-md text-muted-foreground" onClick={() => setLocation(`/contract/${createdContractId}`)}>
                I'll deposit later
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
