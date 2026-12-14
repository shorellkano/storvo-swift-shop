import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const functionName = "storvo-digital-buyer-test";
const tokenKey = "storvo:buyer-test:";
const testPath = "/store/upbeatz-marcom-digital?buyer-test=1";

export default function DigitalBuyerTest() {
  const [params] = useSearchParams();
  const reference = params.get("reference") || params.get("trxref");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const submitting = useRef(false);

  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setMessage("");
    setDownloadUrl("");
    try {
      const token = reference ? sessionStorage.getItem(tokenKey + reference) :
        Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
      if (!token) throw new Error("Reopen the checkout in the tab where you started the test.");

      const { data, error } = await supabase.functions.invoke(functionName, {
        body: reference
          ? { action: "verify", reference, buyer_token: token }
          : { action: "initialize", email: email.trim(), code: code.trim(), buyer_token: token },
      });
      if (error) {
        const result = await error.context?.json?.().catch(() => null);
        throw new Error(result?.error || "Could not reach the buyer sandbox.");
      }
      if (!reference && data?.checkout_url && data?.reference) {
        sessionStorage.setItem(tokenKey + data.reference, token);
        window.location.assign(data.checkout_url);
      } else if (reference && data?.status === "verified" && typeof data.download_url === "string") {
        setDownloadUrl(data.download_url);
        setMessage("Test payment verified. Your download link is valid for two minutes.");
      } else {
        setMessage("Payment is unverified. The file is still locked.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Checkout failed. Please try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg space-y-6 p-6 sm:py-16">
      <Link to="/store/upbeatz-marcom-digital" className="text-sm underline">Back to Upbeatz Marcom Digital</Link>
      <div>
        <p className="text-sm text-muted-foreground">Paystack sandbox</p>
        <h1 className="mt-1 text-3xl font-bold">Two Ceremonies, One Invitation</h1>
        <p className="mt-2 text-muted-foreground">Wedding website kit · private ZIP</p>
      </div>
      <form className="space-y-4 rounded-lg border p-5" onSubmit={event => { event.preventDefault(); void submit(); }}>
        {!reference && (
          <>
            <div className="space-y-1">
              <Label htmlFor="buyer-test-email">Buyer email</Label>
              <Input id="buyer-test-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="buyer-test-code">Buyer test code</Label>
              <Input id="buyer-test-code" type="password" autoComplete="off" required minLength={64} maxLength={64} value={code} onChange={event => setCode(event.target.value)} />
            </div>
          </>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "Checking…" : reference ? "Verify test payment" : "Get access · Paystack test"}
        </Button>
        {message && <p role="status" className="text-sm">{message}</p>}
        {downloadUrl && (
          <Button asChild variant="outline" className="ml-2"><a href={downloadUrl} referrerPolicy="no-referrer">Download test ZIP</a></Button>
        )}
        {reference && <Link to={testPath} className="block text-sm underline">Start a new test</Link>}
      </form>
    </main>
  );
}
