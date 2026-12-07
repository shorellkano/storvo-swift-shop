import {useState} from "react";
import {useStore} from "@/hooks/useStore";
import {supabase} from "@/integrations/supabase/client";
import {Button} from "@/components/ui/button";
import {Card,CardHeader,CardContent,CardTitle,CardDescription} from "@/components/ui/card";
import {Link} from "react-router-dom";

const allowedStore="4e21f336-61e1-4baa-98ac-46800fb6956b";
const money=(n:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN"}).format(n);
export default function CartPaymentTest(){
  const {store,role,loading}=useStore();
  const [test,setTest]=useState<any>(null);
  const [loaded,setLoaded]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [finalized,setFinalized]=useState<any>(null);
  async function finalizeTest(){
    if(busy||store?.id!==allowedStore||role!=="owner"||test?.status!=="verified")return;
    setBusy(true);setMessage("");
    try{
      const {data,error}=await (supabase as any).rpc("storvo_finalize_test_cart",{p_store_id:store.id});
      if(error||!data?.test_order_id)throw new Error(error?.message||"Test finalization failed");
      setFinalized(data);
    }catch(e:any){setMessage(e.message||"Test finalization failed");}
    finally{setBusy(false);}
  }
  async function run(action:"status"|"verify"){
    if(busy||store?.id!==allowedStore||role!=="owner")return;
    setBusy(true);setMessage("");
    try{
      const {data,error}=await supabase.functions.invoke("storvo-cart-payment-test",{body:{action,store_id:store.id}});
      if(error){let detail="";try{const body=await error.context?.json();if(typeof body?.error==="string")detail=body.error;}catch{}throw new Error(detail||error.message);}
      if(data?.error)throw new Error(data.error);
      setTest(data?.test||null);setLoaded(true);setMessage(data?.message||"");
    }catch(e:any){setMessage(e.message||"Unable to load sandbox");setLoaded(false);}
    finally{setBusy(false);}
  }
  const link=(()=>{try{const u=new URL(test?.checkout_url||"");return u.protocol==="https:"&&u.hostname==="checkout.paystack.com"&&!u.username&&!u.password&&!u.port&&u.pathname!=="/"?u.href:null;}catch{return null;}})();
  if(!import.meta.env.DEV||window.location.hostname!=="localhost")return null;
  return <main className="min-h-screen bg-background p-5 flex items-center justify-center"><Card className="w-full max-w-xl">
    <CardHeader><CardTitle>Storvo cart payment sandbox</CardTitle><CardDescription>Test only. This is not an actual order or a stock reservation.</CardDescription></CardHeader>
    <CardContent className="space-y-4">
      {loading?<p>Loading…</p>:store?.id!==allowedStore||role!=="owner"?<p>Sign in as Wigs by Layla's owner.</p>:<>
        <Button variant="outline" disabled={busy} onClick={()=>run("status")}>{busy?"Working…":"Refresh test status"}</Button>
        {loaded&&!test&&<p>Start a test from the store checkout using the Test Paystack button.</p>}
        {test&&<>
          <div className="rounded-md border p-3 space-y-2 text-sm">
            <p>Status: <strong>{test.status==="verified"?"Verified sandbox cart payment":test.status}</strong></p>
            <p className="break-all">Reference: {test.reference}</p>
            {(test.lines||[]).map((line:any)=><div key={line.product_id+":"+line.variant_id} className="border-t pt-2"><p>{line.name} × {line.quantity} — {money(Number(line.unit_price)*line.quantity)}</p>
              {line.options&&<p className="text-xs text-muted-foreground">{Object.entries(line.options).map(([k,v])=>k+": "+v).join(" · ")}</p>}
              {test.status==="verified"&&<p className="text-xs text-muted-foreground">{line.stock_before==null?"Inventory not tracked":"Simulated stock: "+line.stock_before+" → "+line.stock_after+" (actual stock unchanged)"}</p>}
            </div>)}
            <p>Subtotal: {money(Number(test.subtotal))}</p><p>{test.fulfilment?.label||"Fulfilment"}: {money(Number(test.fee))}</p>
            <p className="font-semibold">Total: {money(Number(test.amount_kobo)/100)}</p>
            {test.status==="pending"&&link&&<a className="block underline text-primary" href={link} target="_blank" rel="noopener noreferrer">Open Paystack test checkout in new tab</a>}
            {test.status!=="verified"&&<Button disabled={busy||!loaded} onClick={()=>run("verify")}>Verify test payment</Button>}
            {test.verified_at&&<p>Verified: {new Date(test.verified_at).toLocaleString()}</p>}
          </div>
          {test.status==="verified"&&<p className="text-sm text-emerald-700">Test payment confirmed. No customer, order, live payment, stock or revenue was changed.</p>}
          {test.status==="verified"&&<div className="rounded-md border border-amber-500/40 p-3 space-y-2">
            <p className="text-sm font-semibold">Atomic order finalisation rehearsal</p>
            <p className="text-xs text-muted-foreground">Create one test-only order, item and payment record. No actual stock is deducted.</p>
            <Button type="button" disabled={busy} onClick={finalizeTest}>{finalized?"Repeat finalisation check":"Finalize verified test order"}</Button>
            {finalized&&<div className="text-sm space-y-1">
              <p className="font-semibold text-emerald-700">{finalized.already_finalized?"Same test order returned — no duplicate":"Test order finalized"}</p>
              <p className="break-all">Test order ID: {finalized.test_order_id}</p>
              <p>Status: {finalized.status} · {money(Number(finalized.total))}</p>
            </div>}
          </div>}
        </>}
        {message&&<p role="status" className="text-sm text-muted-foreground">{message}</p>}
        <p className="text-xs text-muted-foreground">Use only official Paystack test card details. Do not pay with a real card.</p>
      </>}
      <Link className="text-primary underline text-sm" to="/store/wigs-by-layla">Return to store</Link>
    </CardContent>
  </Card></main>;
}
