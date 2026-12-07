import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Link } from "react-router-dom";
import { PROFILE_FIELDS, parseProfile, validateProfileField, normalizeProfile, type ProfileValues, type ProfileField } from "@/lib/quicklaunchProfile";

type Props = {
  storeId: string;
  ownerId: string;
  model: "product" | "digital" | "service";
  existing: ProfileValues;
  onApply: (values: ProfileValues) => void;
  onLogo: () => void;
  onPreview: () => void;
  disabled?: boolean;
};
const template = PROFILE_FIELDS.map(([,label]) => label + ": ").join("\n");
function readChecks(key: string): string[] {
  try { const data = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(data) ? data.filter(x => typeof x === "string") : []; }
  catch { return []; }
}

export default function QuickLaunchProfile({storeId,ownerId,model,existing,onApply,onLogo,onPreview,disabled}: Props) {
  const [open,setOpen] = useState(false);
  const [raw,setRaw] = useState("");
  const [draft,setDraft] = useState<ProfileValues | null>(null);
  const [chosen,setChosen] = useState<ProfileField[]>([]);
  const [error,setError] = useState("");
  const [applied,setApplied] = useState(false);
  const key = "storvo-quicklaunch:" + ownerId + ":" + storeId;
  const [checked,setChecked] = useState<string[]>(() => readChecks(key));
  const [storageWarning,setStorageWarning] = useState(false);
  useEffect(() => { setChecked(readChecks(key)); }, [key]);
  function toggle(id: string) {
    const next = checked.includes(id) ? checked.filter(x=>x!==id) : [...checked,id];
    setChecked(next);
    try { localStorage.setItem(key,JSON.stringify(next)); } catch { setStorageWarning(true); }
  }
  function preview() {
    setApplied(false); setError(""); setDraft(null); setChosen([]);
    try {
      const fields = parseProfile(raw);
      setDraft(fields);
      setChosen(PROFILE_FIELDS.map(([k])=>k).filter(k=>fields[k] !== undefined));
    } catch(e) { setError(e instanceof Error ? e.message : "Invalid profile."); }
  }
  const items: [string,string][] = [
    ["identity","Business name, description, logo and brand colours reviewed"],
    ["contact","Public contact details and social links verified"],
    ["catalogue",model==="service"?"Services, prices, images and enquiry buttons reviewed":"Catalogue, prices, images and item availability reviewed"],
    [model==="service"?"enquiries":model==="digital"?"digital-delivery":"delivery",model==="service"?"Test enquiry received by the business":model==="digital"?"Secure digital delivery verified before publication":"Delivery zones, pickup and fulfilment reviewed"],
    ["payment",model==="service"?"Agreed payment process confirmed":"Enabled payment method tested; online payments only if verified"],
    ["domain","Website link opens; custom domain verified if requested"],
    ["approval","Merchant reviewed the mobile and desktop website and approved the content"],
  ];
  const completed=items.filter(([id])=>checked.includes(id)).length;
  const invalid=chosen.some(k=>!!validateProfileField(k,draft?.[k]||""));
  function apply(){
    if (!draft || !chosen.length || invalid || disabled) return;
    const values:ProfileValues={};
    chosen.forEach(k=>{values[k]=normalizeProfile(k,draft[k]||"");});
    onApply(values); setApplied(true); setDraft(null);
    // Existing manual review marks are no longer reliable after a profile change.
    const next=checked.filter(x=>!["identity","contact","approval"].includes(x));setChecked(next);
    try { localStorage.setItem(key,JSON.stringify(next)); } catch { setStorageWarning(true); }
  }
  return <Card className="shadow-card border-primary/25">
    <CardHeader>
      <CardTitle className="text-lg">Storvo QuickLaunch • Assisted setup</CardTitle>
      <CardDescription>Prepare public business information in one pass. Review every change before saving your website.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={disabled} onClick={()=>setOpen(v=>!v)}>{open?"Close profile import":"Import business profile"}</Button>
        <Button type="button" variant="outline" disabled={disabled} onClick={onLogo}>Upload original logo</Button>
        <Button type="button" variant="outline" asChild><Link to={model==="service"?"/dashboard/services":"/dashboard/products"}>Import {model==="service"?"services":"products"}</Link></Button>
      </div>
      {open && <div className="space-y-3 rounded-lg border p-4">
        <p className="text-sm text-muted-foreground">Use one field per line. Include only public, merchant-approved information. Empty fields never overwrite existing content. Do not paste passwords, payment or private account details.</p>
        <Button type="button" variant="secondary" size="sm" onClick={()=>{setRaw(template);setDraft(null);setError("");setApplied(false);}} disabled={disabled}>Load blank template</Button>
        <Textarea aria-label="Business profile text" rows={8} value={raw} disabled={disabled} placeholder={"Business name: Example business\nDescription: A short introduction\nInstagram: @example"} onChange={e=>{setRaw(e.target.value);setDraft(null);setApplied(false);setError("");}}/>
        <Button type="button" disabled={disabled||!raw.trim()} onClick={preview}>Review profile</Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {draft && <div className="space-y-3">
          <p className="text-sm font-medium">Select fields to fill into Settings:</p>
          {PROFILE_FIELDS.filter(([k])=>draft[k]!==undefined).map(([k,label])=>{
            const selected=chosen.includes(k), warning=selected?validateProfileField(k,draft[k]||""):"";
            return <div key={k} className="space-y-1 border rounded-md p-3">
              <label className="flex gap-2 items-center text-sm font-medium"><input type="checkbox" checked={selected} disabled={disabled} onChange={()=>setChosen(old=>selected?old.filter(x=>x!==k):[...old,k])}/>{label}</label>
              <p className="text-xs text-muted-foreground break-words">Current: {existing[k]||"Not set"}</p>
              {k==="description"||k==="about"?<Textarea value={draft[k]||""} aria-label={label} disabled={disabled||!selected} rows={3} onChange={e=>setDraft(old=>({...old,[k]:e.target.value}))}/>:<Input value={draft[k]||""} aria-label={label} disabled={disabled||!selected} onChange={e=>setDraft(old=>({...old,[k]:e.target.value}))}/>}
              {warning&&<p className="text-xs text-destructive">{warning}</p>}
            </div>;
          })}
          <Button type="button" disabled={disabled||!chosen.length||invalid} onClick={apply}>Fill settings ({chosen.length})</Button>
        </div>}
        {applied&&<p role="status" className="text-sm text-primary">Settings filled, not saved. Review the form below, then click Save Settings when approved.</p>}
      </div>}
      <div className="space-y-3 border-t pt-4">
        <div className="flex items-center justify-between"><h3 className="font-semibold text-sm">Launch review checklist</h3><span className="text-xs text-muted-foreground">{completed}/{items.length} manually checked</span></div>
        <div className="h-2 bg-muted rounded-full overflow-hidden"><div className="h-full bg-primary" style={{width:(completed/items.length*100)+"%"}}/></div>
        {items.map(([id,label])=><label key={id} className="flex gap-3 items-start text-sm"><input type="checkbox" className="mt-1" checked={checked.includes(id)} onChange={()=>toggle(id)}/><span>{label}</span></label>)}
        <p className="text-xs text-muted-foreground">This checklist is a manual reminder saved on this browser for this store. It does not publish, certify or enable any feature. Recheck after changes. {storageWarning?"Browser storage unavailable; checks are temporary.":""}</p>
        <Button type="button" variant="outline" onClick={onPreview}>View published website</Button>
      </div>
    </CardContent>
  </Card>;
}
