import { useState } from "react";
import { useStore } from "@/hooks/useStore";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "@/components/ui/card";
import { Link } from "react-router-dom";

type Test = { reference:string; status:string; amount_kobo:number; currency:string; checkout_url:string|null; verified_at:string|null };
const allowedStore="4e21f336-61e1-4baa-98ac-46800fb6956b";

export default function PaymentTest() {
  const {store,role,loading}=useStore();
  const [test,setTest]=useState<Test|null>(null);
  const [loaded,setLoaded]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function run(action:"status"|"initialize"|"verify"){
    if(busy||!store||store.id!==allowedStore||role!=="owner") return;
    setBusy(true);setMessage("");
    try {
      const {data,error}=await supabase.functions.invoke("storvo-payment-test",{body:{action,store_id:store.id}});
      if(error){
        let detail="";
        try {const body=await error.context?.json();if(typeof body?.error==="string")detail=body.error;}catch{}
        throw new Error(detail||error.message||"Test request failed");
      }
      if(data?.error)throw new Error(data.error);
      setTest(data?.test||null);setLoaded(true);
      setMessage(data?.message||"");
    }catch(e:any){setMessage(e.message||"Request failed. Refresh status before retrying.");setLoaded(false);}
    finally{setBusy(false);}
  }
  const safeLink=(()=>{try{const u=new URL(test?.checkout_url||"");return u.protocol==="https:"&&u.hostname==="checkout.paystack.com"&&!u.port&&!u.username&&!u.password&&u.pathname!=="/"?u.href:null;}catch{return null;}})();
  if(!import.meta.env.DEV||window.location.hostname!=="localhost")return null;
  return <main className="min-h-screen bg-background p-6 flex items-center justify-center">
    <Card className="w-full max-w-lg space-y-2">
      <CardHeader><CardTitle>Storvo payment sandbox</CardTitle><CardDescription>₦1,000 test transaction only. No real orders, stock or revenue will change.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        {loading?<p>Loading owner account…</p>:!store||store.id!==allowedStore||role!=="owner"?<p>Sign in as the Wigs by Layla store owner to continue.</p>:<>
          <div className="rounded-md border p-3 text-sm"><p>Store: {store.name}</p><p>Mode: test only</p><p>Amount: ₦1,000.00</p></div>
          <Button type="button" variant="outline" disabled={busy} onClick={()=>run("status")}>{busy?"Working…":"Refresh test status"}</Button>
          {loaded&&!test&&<Button type="button" className="w-full" disabled={busy} onClick={()=>run("initialize")}>Create ₦1,000 test payment</Button>}
          {test&&<div className="rounded-md border p-3 text-sm space-y-2">
            <p>Status: <strong>{test.status==="verified"?"Verified sandbox payment":test.status}</strong></p>
            <p className="break-all">Reference: {test.reference}</p>
            {test.verified_at&&<p>Verified at: {new Date(test.verified_at).toLocaleString()}</p>}
            {test.status==="pending"&&safeLink&&<a href={safeLink} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline block">Open Paystack test checkout in a new tab</a>}
            {test.status!=="verified"&&<Button type="button" disabled={busy||!loaded} onClick={()=>run("verify")}>Verify test payment</Button>}
            {test.status==="initializing"&&<p>Initialization is unresolved. Do not create another transaction.</p>}
            {test.status==="review"&&<p>Verification requires support review.</p>}
          </div>}
          {message&&<p role="status" className="text-sm text-muted-foreground">{message}</p>}
          <p className="text-xs text-muted-foreground">Use only Paystack’s official sandbox payment details. Never use a real card. Return here after checkout and click Verify test payment.</p>
        </>}
        <Link className="text-sm text-primary underline" to="/dashboard/settings">Return to settings</Link>
      </CardContent>
    </Card>
  </main>;
}
