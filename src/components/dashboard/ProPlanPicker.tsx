import LaunchCircleRefund from "@/components/billing/LaunchCircleRefund";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Check, Crown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface ProPlanPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storeId: string | null;
  reason?: "limit" | "general";
}
const plans = [
  { offer: "monthly", name: "Monthly Pro", price: "₦3,500", detail: "One month of Pro" },
  { offer: "annual", name: "Annual Pro", price: "₦35,000", detail: "One year of Pro" },
  { offer: "launch_circle", name: "Launch Circle", price: "₦24,500", detail: "First year • 30% off annual • first 100 merchants" },
];
type Payment = { reference: string; offer: string; amount_kobo: number; status: string; checkout_url: string | null; expires_at: string | null };
type Billing = { enabled: boolean; launch_available: boolean; payment: Payment | null };
const safeUrl = (value: string | null) => {
  try { const url = new URL(value || ""); return url.origin === "https://checkout.paystack.com" ? url.href : null; } catch { return null; }
};
export default function ProPlanPicker({ open, onOpenChange, storeId, reason = "general" }: ProPlanPickerProps) {
  const [billing, setBilling] = useState<Billing | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const test = import.meta.env.DEV && window.location.hostname === "localhost" && storeId === "4e21f336-61e1-4baa-98ac-46800fb6956b";
  const invoke = async (action: string, offer?: string) => {
    const { data, error } = await supabase.functions.invoke("storvo-subscription-checkout", {
      body: { action, store_id: storeId, mode: test ? "test" : "live", offer },
    });
    if (error || data?.error) throw new Error(data?.error || "Billing request unavailable.");
    return data;
  };
  useEffect(() => {
    if (!open || !storeId) {
      setBilling(null);
      setChoice(null);
      return;
    }
    let cancelled = false;
    setBilling(null); setMessage(""); setBusy(true);
    invoke("status").then(data => { if (!cancelled) setBilling(data); })
      .catch(() => { if (!cancelled) setMessage("Billing unavailable. Refresh status."); })
      .finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [open, storeId]);
  const payment = billing?.payment;
  const pending = payment?.status === "pending";
  const verified = payment?.status === "verified";
  const link = safeUrl(payment?.checkout_url ?? null);
  const defaultOffer = billing ? (billing.enabled && billing.launch_available ? "launch_circle" : "monthly") : undefined;
  const launchSelectable = billing?.launch_available || (pending && payment?.offer === "launch_circle");
  const priorOffer = pending ? payment?.offer : defaultOffer;
  const selected = choice === "launch_circle" && !launchSelectable ? priorOffer : choice ?? priorOffer;
  const run = async (action: string) => {
    if (busy || !storeId) return;
    setBusy(true); setMessage("");
    try {
      const data = await invoke(action, selected);
      if (action === "status") setBilling(data);
      else setBilling(old => old ? { ...old, payment: data.payment } : null);
    } catch {
      setMessage("Unable to complete the request. Refresh billing status before retrying.");
    } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-4 overflow-hidden sm:max-w-lg">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle className="flex items-center gap-2"><Crown className="h-5 w-5 text-primary" />{reason === "limit" ? "Unlock more with Pro" : "Choose your Pro plan"}</DialogTitle>
          <DialogDescription>Prepaid access. No automatic renewal for these offers.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain pr-1">

        {test && <p className="rounded-lg bg-muted p-3 text-sm font-medium">Owner-only sandbox. No actual subscription or Launch Circle slot will change.</p>}
        <div className="space-y-2">
          {plans.map(plan => <button type="button" key={plan.offer}
            aria-pressed={selected === plan.offer}
            disabled={busy || !billing || (test && verified) || (plan.offer === "launch_circle" && !launchSelectable)}
            onClick={() => setChoice(plan.offer)}
            className={`w-full rounded-xl border p-3 text-left ${selected === plan.offer ? "border-primary bg-primary/5" : "border-border disabled:opacity-60"}`}>
            <span className="flex justify-between gap-2 font-semibold"><span>{plan.name}</span><span>{plan.price}</span></span>
            <span className="text-xs text-muted-foreground">{plan.detail}</span>
          </button>)}
        </div>
        {pending && payment && <div className="space-y-3 rounded-xl border p-4 text-sm">
          <p className="font-semibold">Pending: {plans.find(p => p.offer === payment.offer)?.name} • ₦{(payment.amount_kobo / 100).toLocaleString("en-NG")}</p>
          <p className="text-muted-foreground">
            {selected === payment.offer
              ? "Resume this payment using the link below."
              : "This link still pays for the pending plan. Resolve that payment before starting checkout for another plan."}
          </p>
          {!test && link && payment.offer === "launch_circle" && <LaunchCircleRefund />}
          {link ? <a className="block text-primary underline" href={link} target="_blank" rel="noopener noreferrer">Open Paystack checkout in a new tab</a> : <p>Checkout requires review; do not start another payment.</p>}
          <Button disabled={busy} onClick={() => run("verify")}>Verify payment</Button>
        </div>}
        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          {["Up to 500 products", "Custom domains", "Sales analytics", "Priority support", "Remove Storvo branding", "0% platform fee"].map(feature => <span className="flex gap-1" key={feature}><Check className="h-4 w-4 text-primary shrink-0" />{feature}</span>)}
        </div>
        <Button variant="outline" disabled={busy} onClick={() => run("status")}>Refresh billing status</Button>
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}

        {verified && <p className="text-sm text-green-700">{test ? "Verified sandbox subscription. Actual Pro access unchanged." : "Payment verified. Refresh your settings to see updated access."}</p>}
        {!test && !pending && selected === "launch_circle" && billing?.enabled && <LaunchCircleRefund />}
        {!pending && !(test && verified) && <Button variant="hero" disabled={busy || !billing?.enabled || (selected === "launch_circle" && !billing.launch_available)} onClick={() => run("initialize")}>{busy ? "Please wait…" : "Continue to Paystack"}</Button>}
        {billing && !billing.enabled && <p className="text-xs text-muted-foreground">Online subscription checkout is not enabled yet.</p>}
        {!pending && <p className="text-xs text-muted-foreground">Launch Circle is a first-year discount; future renewals use the then-current price. {test ? "Use only official test payment options." : ""}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
