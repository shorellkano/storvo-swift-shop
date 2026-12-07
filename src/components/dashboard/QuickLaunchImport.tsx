import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { readDrafts, validateDrafts, type DraftRow, type ImportKind } from "@/lib/quicklaunchCsv";

type Props = { storeId: string; kind: ImportKind; onImported: () => void };
const productTemplate = "name,description,price\r\nSample product,Replace this description,3000\r\n";
const serviceTemplate = "name,description,price,pricing_type\r\nSample consultation,Replace this description,,quote\r\n";

export default function QuickLaunchImport({ storeId, kind, onImported }: Props) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState("");
  const [rows, setRows] = useState<DraftRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const rowErrors = rows ? validateDrafts(rows, kind) : [];
  const template = kind === "products" ? productTemplate : serviceTemplate;
  function download() {
    const url = URL.createObjectURL(new Blob([template], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "storvo-" + kind + "-template.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function preview(text: string) {
    setError(""); setRows(null);
    try { setRows(readDrafts(text, kind)); }
    catch (e) { setError(e instanceof Error ? e.message : "Invalid CSV"); }
  }
  async function loadFile(file?: File) {
    if (!file) return;
    setRows(null); setError("");
    if (file.size > 200000) { setError("Select a CSV smaller than 200 KB."); return; }
    try { const text = await file.text(); setRaw(text); preview(text); }
    catch { setError("Could not read this file."); }
  }
  function update(i: number, field: keyof DraftRow, value: string) {
    setRows(old => old?.map((r, j) => j === i ? { ...r, [field]: value } : r) || null);
  }
  async function save() {
    if (!rows || rows.length === 0 || rowErrors.some(Boolean) || busy) return;
    setBusy(true); setError("");
    try {
      const { data, error: failure } = await (supabase as any).rpc("storvo_quicklaunch_import", {
        p_store_id: storeId, p_kind: kind, p_rows: rows.map(r => ({ name: r.name.trim(), description: r.description.trim(), price: r.price.trim(), pricing_type: r.pricing_type })),
      });
      if (failure) throw failure;
      toast.success(String(data) + " drafts imported. Review images and details before activating.");
      setRows(null); setRaw(""); setOpen(false);
      if (fileRef.current) fileRef.current.value = "";
      onImported();
    } catch (e: any) { setError(e.message || "Import failed. Check the catalogue before retrying."); }
    finally { setBusy(false); }
  }
  return <Card className="mb-6 border-primary/20">
    <CardHeader className="flex flex-row flex-wrap justify-between gap-3">
      <div><CardTitle className="text-lg">Storvo QuickLaunch</CardTitle>
        <CardDescription>Import up to {kind === "products" ? 20 : 10} {kind} as unpublished drafts. Owner access and active Pro required.</CardDescription></div>
      <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(v => !v)}><Upload className="mr-2 h-4 w-4"/>{open ? "Close import" : "Import CSV"}</Button>
    </CardHeader>
    {open && <CardContent className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={download}>Download CSV template</Button>
        <Input ref={fileRef} type="file" accept=".csv,text/csv" disabled={busy} className="max-w-xs" onChange={e => void loadFile(e.target.files?.[0])}/>
      </div>
      <label className="block text-sm font-medium" htmlFor="quicklaunch-csv">Or paste CSV text</label>
      <Textarea id="quicklaunch-csv" value={raw} disabled={busy} rows={4} placeholder={template} onChange={e => { setRaw(e.target.value); setRows(null); setError(""); }}/>
      <Button type="button" variant="outline" disabled={busy || !raw.trim()} onClick={() => preview(raw)}>Preview catalogue</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {rows && <div className="space-y-3">
        <p className="text-sm font-medium">{rows.length} drafts ready for review. Changes below are used for import.</p>
        {rows.map((r, i) => <div key={i} className="rounded-lg border p-3 space-y-2">
          <label className="text-xs font-medium">Item {i+1} name<Input aria-label={"Name " + (i+1)} value={r.name} disabled={busy} onChange={e => update(i,"name",e.target.value)}/></label>
          {kind === "services" && <label className="text-xs font-medium">Pricing type<select className="block w-full rounded-md border bg-background p-2 text-sm" value={r.pricing_type} disabled={busy} onChange={e => update(i,"pricing_type",e.target.value)}><option value="fixed">Fixed</option><option value="from">From</option><option value="quote">Quote required</option>{!["fixed","from","quote"].includes(r.pricing_type) && <option value={r.pricing_type}>Invalid - select pricing</option>}</select></label>}
          <label className="text-xs font-medium">Price (₦)<Input value={r.price} disabled={busy} inputMode="decimal" onChange={e => update(i,"price",e.target.value)}/></label>
          <label className="text-xs font-medium">Description<Textarea value={r.description} disabled={busy} rows={2} onChange={e => update(i,"description",e.target.value)}/></label>
          {rowErrors[i] && <p className="text-xs text-destructive">{rowErrors[i]}</p>}
        </div>)}
        <p className="text-xs text-muted-foreground">No existing item will be overwritten. Add original images, collections and stock details in the catalogue before publishing. Digital downloads must remain unpublished until secure delivery is enabled.</p>
        <Button type="button" disabled={busy || rowErrors.some(Boolean)} onClick={save}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Import {rows.length} drafts</Button>
      </div>}
    </CardContent>}
  </Card>;
}
