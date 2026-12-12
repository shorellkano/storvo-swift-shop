import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  storeId: string;
  storeSlug: string;
  productId: string;
  product?: { name: string; price: number };
  reference: string | null;
};

export default function DigitalCheckout({ storeId, storeSlug, productId, product, reference }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const submitting = useRef(false);
  const tokenKey = "storvo:digital-live:" + productId;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(event.currentTarget);
    submitting.current = true;
    setBusy(true);
    setMessage("");
    setDownloadUrl("");
    try {
      let token = sessionStorage.getItem(tokenKey);
      if (!token && reference) throw new Error("Open the original checkout tab or contact the seller with your Paystack receipt.");
      if (!token) {
        token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
        sessionStorage.setItem(tokenKey, token);
      }

      const { data, error } = await supabase.functions.invoke("storvo-digital-checkout", {
        body: reference
          ? { action: "verify", reference, token }
          : { action: "initialize", token, product_id: productId, store_id: storeId,
              name: fields.get("name"), email: fields.get("email"), phone: fields.get("phone") },
      });
      if (error) {
        const result = await error.context?.json?.().catch(() => null);
        throw new Error(result?.error || "Checkout is temporarily unavailable.");
      }
      if (!reference && typeof data?.checkout_url === "string") {
        window.location.assign(data.checkout_url);
        return;
      }
      if (reference && data?.status === "verified" && typeof data.download_url === "string") {
        setDownloadUrl(data.download_url);
        setMessage("Payment verified. Order " + data.order_number + ". Your download link is valid for two minutes.");
        return;
      }
      setMessage("Payment is still unverified. If you paid, try verifying again.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Checkout failed.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg space-y-6 p-6 sm:py-16">
      <Link to={"/store/" + storeSlug} className="text-sm underline">Back to the store</Link>
      <h1 className="text-3xl font-bold">{reference ? "Your digital order" : product?.name || "Digital checkout"}</h1>
      {!reference && product && <p className="font-semibold">{new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(Number(product.price))}</p>}
      <form className="space-y-4 rounded-lg border p-5" onSubmit={submit}>
        {!reference && product && (
          <>
            <div><Label htmlFor="digital-name">Name</Label><Input id="digital-name" name="name" required maxLength={100} autoComplete="name" /></div>
            <div><Label htmlFor="digital-email">Email</Label><Input id="digital-email" name="email" type="email" required maxLength={254} autoComplete="email" /></div>
            <div><Label htmlFor="digital-phone">Phone</Label><Input id="digital-phone" name="phone" type="tel" required maxLength={20} autoComplete="tel" /></div>
          </>
        )}
        {(reference || product) && <Button type="submit" disabled={busy}>{busy ? "Checking…" : reference ? "Verify payment" : "Pay with Paystack"}</Button>}
        {!reference && !product && <p role="status">This product is unavailable.</p>}
        {message && <p role="status" className="text-sm">{message}</p>}
        {downloadUrl && <Button variant="outline" asChild><a href={downloadUrl} referrerPolicy="no-referrer">Download file</a></Button>}
      </form>
    </main>
  );
}
