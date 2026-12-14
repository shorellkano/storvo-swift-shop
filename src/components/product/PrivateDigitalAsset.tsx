import { useEffect, useId, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const bucket = "storvo-private-downloads";
const maxBytes = 25 * 1024 * 1024;
const rpc = supabase.rpc.bind(supabase) as (
  name: string, args: Record<string, string>,
) => PromiseLike<{ data: string | null; error: unknown }>;

export default function PrivateDigitalAsset({ productId }: { productId: string }) {
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState("");
  const [testDownload, setTestDownload] = useState<string | null>(null);
  const localSandbox = window.location.origin === "http://localhost:5000";
  const testReference = new URLSearchParams(window.location.search).get("reference");
  const returnedFromTest = testReference?.startsWith("storvo-digital-test-");

  async function runSandboxTest(action: "initialize" | "verify") {
    if (testing) return;
    setTesting(true);
    setTestDownload(null);
    setTestMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("storvo-digital-sandbox", {
        body: { action, product_id: productId, reference: testReference },
      });
      if (error) {
        const result = await error.context?.json?.().catch(() => null);
        throw new Error(result?.error || "Sandbox request failed.");
      }
      if (action === "initialize" && typeof data?.checkout_url === "string") {
        window.location.assign(data.checkout_url);
        return;
      }
      if (data?.status === "verified" && typeof data.download_url === "string") {
        setTestDownload(data.download_url);
        setTestMessage("Test payment verified. The download link is valid for two minutes.");
        return;
      }
      setTestMessage("Test payment is unverified. If you just paid, try verifying again.");
    } catch (error) {
      setTestMessage(error instanceof Error ? error.message : "Sandbox request failed.");
    } finally {
      setTesting(false);
    }
  }

  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data, error } = await rpc("storvo_digital_asset_status", { p_product_id: productId });
      if (active && !error) setFilename(data);
    })();
    return () => { active = false; };
  }, [productId]);

  async function upload() {
    if (busy || !file) return;
    if (!file.size || file.size > maxBytes || file.name.length > 180) {
      setMessage("Choose a non-empty file up to 25 MiB with a filename of at most 180 characters.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      let path = pendingPath;
      if (!path) {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Sign in as the store owner.");
        path = `${user.id}/${productId}/${crypto.randomUUID()}`;
        const { error } = await supabase.storage.from(bucket).upload(path, file, {
          upsert: false,
          contentType: "application/octet-stream",
        });
        if (error) throw new Error("Upload failed. Check your connection and try again.");
        setPendingPath(path);
      }
      const { data, error } = await rpc("storvo_attach_digital_asset", {
        p_product_id: productId,
        p_object_path: path,
        p_filename: file.name,
      });
      if (error || !data) throw new Error("File uploaded. Save the digital product first, then retry attachment.");
      setFilename(data);
      setPendingPath(null);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setMessage("Private file attached.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to attach the file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2 rounded-lg border p-4">
      <Label htmlFor={inputId}>Private product file</Label>
      <p className="text-sm text-muted-foreground">
        {filename ? `Attached file: ${filename}` : "Upload a file up to 25 MiB."}
      </p>
      <Input id={inputId} ref={inputRef} type="file" disabled={busy} onChange={(event) => {
        setFile(event.target.files?.[0] ?? null);
        setPendingPath(null);
        setMessage("");
      }} />
      <Button type="button" variant="outline" disabled={!file || busy} onClick={() => void upload()}>
        {busy ? "Saving file…" : pendingPath ? "Retry attachment" : "Upload private file"}
      </Button>
      {message && <p className="text-sm" role="status">{message}</p>}
      {localSandbox && (filename || returnedFromTest) && (
        <div className="space-y-2 border-t pt-3">
          <p className="text-sm font-medium">Paystack test checkout</p>
          <p className="text-sm text-muted-foreground">Use a test card while this product is a draft.</p>
          <Button type="button" variant="outline" disabled={testing || busy}
            onClick={() => void runSandboxTest(returnedFromTest ? "verify" : "initialize")}>
            {testing ? "Checking…" : returnedFromTest ? "Verify test payment" : "Start test payment"}
          </Button>
          {testMessage && <p className="text-sm" role="status">{testMessage}</p>}
          {testDownload && (
            <Button asChild variant="outline">
              <a href={testDownload} referrerPolicy="no-referrer">Download test file</a>
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
