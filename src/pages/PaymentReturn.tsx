import {useState,useEffect} from "react";
import {useSearchParams,Link} from "react-router-dom";
import {supabase} from "@/integrations/supabase/client";
import {Button} from "@/components/ui/button";
import {Card,CardHeader,CardTitle,CardContent} from "@/components/ui/card";
export default function PaymentReturn(){
  const [params]=useSearchParams();
  const reference=params.get("reference")||"";
  const [status,setStatus]=useState("loading");
  const [order,setOrder]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  async function check(){
    if(busy)return;
    if(!/^storvo-live-[a-f0-9]{32}$/.test(reference)){setStatus("unavailable");return;}
    setBusy(true);
    try{
      const {data,error}=await supabase.functions.invoke("storvo-live-checkout",{body:{action:"status",reference}});
      if(error||!data?.status){setStatus("unavailable");return;}
      setStatus(data.status);setOrder(data.order_number||null);
    }catch{setStatus("unavailable");}
    finally{setBusy(false);}
  }
  useEffect(()=>{void check();},[reference]);
  return <main className="min-h-screen bg-background flex items-center justify-center p-6"><Card className="w-full max-w-md">
    <CardHeader><CardTitle>{status==="finalized"?"Payment verified":status==="paid_review"?"Payment received — under review":"Checking payment"}</CardTitle></CardHeader>
    <CardContent className="space-y-3 text-sm">
      {status==="finalized"&&order?<><p>Your payment is verified and your order is recorded.</p><Link className="text-primary underline" to={"/order/"+encodeURIComponent(order)}>View order status</Link></>:
        status==="paid_review"?<p>Payment was received, but your order needs reconciliation. Do not pay again. Contact the seller with your reference.</p>:
        <p>{status==="unavailable"?"Payment could not be checked.":"Waiting for verified confirmation."} Do not pay again. You can check again below.</p>}
      <p className="break-all text-xs text-muted-foreground">{reference}</p>
      {status!=="finalized"&&<Button type="button" variant="outline" disabled={busy} onClick={check}>{busy?"Checking…":"Check payment status"}</Button>}
    </CardContent>
  </Card></main>;
}
