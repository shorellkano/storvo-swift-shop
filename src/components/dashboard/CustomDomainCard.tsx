import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Globe, Loader2 } from "lucide-react";

interface Props {
  storeId: string;
  storeSlug: string;
  isPro: boolean;
  onUpgrade: () => void;
}
type Domain = { id: string; domain: string; ownership_token: string; status: string };
const db = supabase as any;

export default function CustomDomainCard({ storeId, storeSlug, isPro, onUpgrade }: Props) {
  const { toast } = useToast();
  const [domain, setDomain] = useState("");
  const [rows, setRows] = useState<Domain[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  async function refresh() {
    setLoading(true); setFailed(false);
    try {
      const { data, error } = await db.from("storvo_domain_requests")
        .select("id,domain,ownership_token,status").eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setRows(data || []);
    } catch {
      setFailed(true);
    } finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, [storeId]);
  async function requestDomain() {
    const hostname = domain.trim().toLowerCase();
    if (hostname.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(hostname)) {
      toast({ title: "Enter a domain only", description: "Example: shop.example.com (no https:// or path).", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const { error } = await db.rpc("storvo_request_domain", { p_store_id: storeId, p_domain: hostname });
      if (error) throw error;
      setDomain("");
      toast({ title: "Connection requested", description: "Add your ownership record below. Storvo will guide you through DNS setup." });
      await refresh();
    } catch (e: any) {
      toast({ title: "Unable to request domain", description: e.message || "Please try again.", variant: "destructive" });
    } finally { setBusy(false); }
  }
  async function disconnect(id: string) {
    if (!window.confirm("Disconnect this domain? Your Storvo link will remain available.")) return;
    setBusy(true);
    try {
      const { error } = await db.rpc("storvo_disconnect_domain", { p_id: id });
      if (error) throw error;
      toast({ title: "Domain disconnected" });
      await refresh();
    } catch (e: any) {
      toast({ title: "Unable to disconnect", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }
  const current = rows.find(r => r.status !== "disconnected");
  return <Card className="shadow-card">
    <CardHeader>
      <CardTitle className="flex items-center gap-2 text-lg"><Globe className="h-5 w-5 text-primary"/> Custom domain</CardTitle>
      <CardDescription>Connect a domain you already own. Assisted connection is included with Pro.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      {!isPro && <div className="rounded-lg bg-muted p-4 space-y-2">
        <p className="text-sm">Upgrade to Pro to connect your own domain.</p>
        <Button type="button" onClick={onUpgrade}>Upgrade to Pro</Button>
      </div>}
      {loading ? <Loader2 className="h-5 w-5 animate-spin"/> : failed ?
        <p className="text-sm text-destructive">Unable to load your domain status. <Button type="button" variant="link" onClick={refresh}>Retry</Button></p> :
        <>
          {!current && isPro && <div className="space-y-2">
            <label htmlFor="customDomain" className="text-sm font-medium">Your domain</label>
            <Input id="customDomain" value={domain} onChange={e => setDomain(e.target.value)} placeholder="shop.example.com" />
            <Button type="button" disabled={busy || !domain.trim()} onClick={requestDomain}>Request connection</Button>
          </div>}
          {current && <div className="rounded-lg border p-4 space-y-3">
            <div className="flex flex-wrap gap-2 items-center"><strong className="break-all">{current.domain}</strong>
              <Badge variant="outline">{current.status === "active" ? "Connected (requires active Pro)" : "Awaiting verification"}</Badge></div>
            {current.status === "pending" ? <>
              <p className="text-sm">Add a TXT record at your DNS provider to prove ownership. Then share your domain with Storvo support for the remaining setup.</p>
              <div className="rounded-md bg-muted p-3 text-sm space-y-2 break-all">
                <p>Type: TXT</p><p>Full record name: <code>_storvo-verification.{current.domain}</code></p>
                <p>Value: <code>{current.ownership_token}</code></p>
              </div>
              <p className="text-xs text-muted-foreground">Keep your existing email records. Do not change website routing until Storvo provides the correct DNS records.</p>
            </> : isPro && <a className="text-sm text-primary underline" href={`https://${current.domain}`} target="_blank" rel="noreferrer">Open connected website</a>}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={refresh}>Refresh status</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => disconnect(current.id)}>Disconnect</Button>
            </div>
          </div>}
          {!current && rows.some(r => r.status === "disconnected") && <p className="text-xs text-muted-foreground">Previously disconnected domains may need support to release them before they can be connected again.</p>}
        </>}
      <p className="text-sm text-muted-foreground">Your default link remains available: <a className="text-primary break-all" href={`https://${storeSlug}.storvo.co`} target="_blank" rel="noreferrer">{storeSlug}.storvo.co</a></p>
    </CardContent>
  </Card>;
}
