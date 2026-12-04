import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useVariantCheckoutReady(storeId?: string) {
  const [result,setResult]=useState<{storeId:string;ready:boolean}|null>(null);
  useEffect(()=>{
    if(!storeId)return;
    let alive=true;
    (async()=>{const {data,error}=await (supabase as any).rpc("storvo_variant_manual_ready",{p_store_id:storeId});if(alive)setResult({storeId,ready:!error&&data===true});})().catch(()=>{if(alive)setResult({storeId,ready:false});});
    return ()=>{alive=false;};
  },[storeId]);
  return Boolean(storeId && result?.storeId===storeId && result.ready);
}
