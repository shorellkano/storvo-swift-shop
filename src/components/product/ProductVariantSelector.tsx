import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Variant = { id:string; options:Record<string,string>; color_hex:string|null; color_name:string|null; price_override:number|null; stock_quantity:number; is_active:boolean };
const currency = (n:number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN"}).format(n);
const swatch = (hex:string|null) => hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : undefined;

export function useProductVariants(product:any) {
  const [rows,setRows] = useState<Variant[]>([]);
  const [selected,setSelected] = useState<Record<string,string>>({});
  const [state,setState] = useState<"loading"|"ready"|"error">("loading");
  useEffect(()=>{
    let alive=true;
    setRows([]);setSelected({});setState("loading");
    if (!product?.id || !product.has_variants) return;
    (async()=>{
      const {data,error} = await (supabase as any).from("product_variants").select("id,option_values,size,color_name,color_hex,price_override,stock_quantity,is_active").eq("product_id",product.id).eq("is_active",true).order("created_at");
      if (!alive) return;
      if (error) {setState("error");return;}
      setRows((data||[]).map((v:any)=>{
        const options = v.option_values && typeof v.option_values === "object" && !Array.isArray(v.option_values) && Object.keys(v.option_values).length ? Object.fromEntries(Object.entries(v.option_values).filter(([,value])=>typeof value==="string")) : Object.fromEntries([["Size",v.size],["Colour",v.color_name]].filter(([,value])=>value && value!=="Not applicable"));
        return {...v,options};
      }));setState("ready");
    })().catch(()=>{if(alive)setState("error");});
    return ()=>{alive=false;};
  },[product?.id,product?.has_variants]);
  const names = Array.from(new Set(rows.flatMap(row=>Object.keys(row.options))));
  let config=product?.variant_options;
  if(typeof config==="string") {try{config=JSON.parse(config);}catch{config=null;}}
  const ordered=Array.isArray(config?.options)?config.options.map((o:any)=>o.name).filter((name:string)=>names.includes(name)):[];
  const dimensions=Array.from(new Set<string>([...ordered,...names])).map(name=>({name,values:Array.from(new Set(rows.map(row=>row.options[name]).filter(Boolean)))}));
  const complete=dimensions.length>0 && dimensions.every(d=>!!selected[d.name]);
  const match=complete?rows.find(row=>dimensions.every(d=>row.options[d.name]===selected[d.name])):undefined;
  const amount=match?.price_override!=null?Number(match.price_override):Number(product?.price||0);
  const prices=rows.map(row=>Number(row.price_override??product?.price??0)).filter(Number.isFinite);
  const priceLabel=!match&&prices.length&&Math.min(...prices)!==Math.max(...prices)?`From ${currency(Math.min(...prices))}`:currency(!match&&prices.length?Math.min(...prices):amount);
  const colourKey=dimensions.find(d=>["colour","color"].includes(d.name.toLowerCase()))?.name;
  return {rows,selected,setSelected,state,dimensions,complete,match,amount,priceLabel,colour:colourKey?selected[colourKey]:undefined};
}

export function colourImages(images:any[],colour?:string) {
  if(!colour) return images;
  const primary=images.find(img=>String(img.color_name||"").toLowerCase()===colour.toLowerCase());
  return primary?images.map(img=>img===primary?{...img,display_order:-1}:img):images;
}

export default function ProductVariantSelector({model,brandColor}:{model:ReturnType<typeof useProductVariants>;brandColor:string}) {
  if(model.state==="loading")return <p className="text-sm text-muted-foreground">Loading options…</p>;
  if(model.state==="error")return <p role="status" className="text-sm text-muted-foreground">Unable to load options. Please try again later.</p>;
  if(!model.dimensions.length)return <p className="text-sm text-muted-foreground">No options are available.</p>;
  return <section className="space-y-4 rounded-xl border border-border/60 p-4" aria-label="Product options">
    {model.dimensions.map(({name,values})=><fieldset key={name} className="space-y-2">
      <legend className="text-sm font-semibold">{name}{model.selected[name]?`: ${model.selected[name]}`:""}</legend>
      <div className="flex flex-wrap gap-2">{values.map(value=>{
        const chosen=model.selected[name]===value;
        const candidates=model.rows.filter(r=>r.options[name]===value);
        const available=candidates.some(r=>r.stock_quantity>0 && Object.entries(model.selected).every(([key,selected])=>key===name||r.options[key]===selected));
        const hex=["colour","color"].includes(name.toLowerCase())?swatch(candidates.find(r=>r.color_name===value)?.color_hex??null):undefined;
        return <button type="button" key={value} aria-pressed={chosen} onClick={()=>model.setSelected(prev=>{const next={...prev};if(chosen)delete next[name];else next[name]=value;return next;})} className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-sm ${available?"":"opacity-60"}`} style={chosen?{borderColor:brandColor,boxShadow:`0 0 0 1px ${brandColor}`}:{}}>{hex&&<span className="h-5 w-5 rounded-full border" style={{background:hex}}/>}{value}</button>;
      })}</div>
    </fieldset>)}
    <p aria-live="polite" className="text-sm text-muted-foreground">{!model.complete?"Select one value for each option.":!model.match?"This combination is unavailable.":model.match.stock_quantity>0?`${model.match.stock_quantity} in stock`:"This combination is out of stock."}</p>
    <button type="button" className="text-xs underline underline-offset-2" onClick={()=>model.setSelected({})}>Clear selection</button>
  </section>;
}
