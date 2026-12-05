export const NIGERIAN_STATES = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT Abuja","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"] as const;

export type DeliveryZoneDraft = {id:string; name:string; state:string; cities:string; fee:string; estimate:string};
export type PickupDraft = {id:string; name:string; address:string; state:string; city:string; hours:string; instructions:string};
export type FulfilmentDraft = {mode:"legacy"|"advanced"; checkoutEnabled:boolean; deliveryEnabled:boolean; nationwideEnabled:boolean; nationwideFee:string; nationwideEstimate:string; freeDeliveryThreshold:string; zones:DeliveryZoneDraft[]; pickupEnabled:boolean; pickups:PickupDraft[]};
const obj=(v:unknown):Record<string,unknown>=>v && typeof v==="object" && !Array.isArray(v)?v as Record<string,unknown>:{};
const str=(v:unknown)=>typeof v==="string"?v:typeof v==="number"&&Number.isFinite(v)?String(v):"";
const money=(v:string)=>/^\d+(\.\d{1,2})?$/.test(v.trim())&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1000000000;
const normal=(v:string)=>v.trim().toLowerCase().replace(/\s+/g," ");
export const splitCities=(v:string)=>Array.from(new Map(v.split(/[,\n]/).map(s=>s.trim()).filter(Boolean).map(s=>[normal(s),s])).values());
export const newDeliveryZone=():DeliveryZoneDraft=>({id:crypto.randomUUID(),name:"",state:"",cities:"",fee:"",estimate:""});
export const newPickup=():PickupDraft=>({id:crypto.randomUUID(),name:"",address:"",state:"",city:"",hours:"",instructions:""});

export function readFulfilment(value:unknown):FulfilmentDraft {
  const x=obj(value), delivery=obj(x.delivery), nationwide=obj(delivery.nationwide), pickup=obj(x.pickup);
  return {mode:x.mode==="advanced"?"advanced":"legacy",checkoutEnabled:x.checkoutEnabled===true,deliveryEnabled:delivery.enabled!==false,nationwideEnabled:nationwide.enabled===true,nationwideFee:str(nationwide.fee),nationwideEstimate:str(nationwide.estimate),freeDeliveryThreshold:str(delivery.freeThreshold),zones:(Array.isArray(delivery.zones)?delivery.zones:[]).slice(0,50).map((item,i)=>{const z=obj(item);return {id:str(z.id)||`zone-${i}`,name:str(z.name),state:str(z.state),cities:Array.isArray(z.cities)?z.cities.filter(v=>typeof v==="string").join(", "):str(z.cities),fee:str(z.fee),estimate:str(z.estimate)};}),pickupEnabled:pickup.enabled===true,pickups:(Array.isArray(pickup.locations)?pickup.locations:[]).slice(0,20).map((item,i)=>{const p=obj(item);return {id:str(p.id)||`pickup-${i}`,name:str(p.name),address:str(p.address),state:str(p.state),city:str(p.city),hours:str(p.hours),instructions:str(p.instructions)};})};
}

export function validateFulfilment(d:FulfilmentDraft):string|null {
  if(d.mode==="legacy")return null;
  if(!d.deliveryEnabled&&!d.pickupEnabled)return "Enable delivery or pickup.";
  if(d.deliveryEnabled){
    if(!d.nationwideEnabled&&!d.zones.length)return "Add at least one delivery zone or a nationwide rate.";
    if(d.nationwideEnabled&&!money(d.nationwideFee))return "Enter a valid nationwide delivery fee.";
    if(d.freeDeliveryThreshold.trim()&&(!money(d.freeDeliveryThreshold)||Number(d.freeDeliveryThreshold)<=0))return "Free delivery threshold must be greater than zero, or blank.";
    const zoneKeys=new Set<string>();
    for(const z of d.zones){
      if(!z.name.trim()||!NIGERIAN_STATES.includes(z.state as typeof NIGERIAN_STATES[number])||!money(z.fee))return "Each delivery zone needs a name, state and valid fee.";
      const key=normal(z.state)+":"+splitCities(z.cities).map(normal).sort().join(",");
      if(zoneKeys.has(key))return "Two delivery zones cover the same area. Combine or rename their coverage.";zoneKeys.add(key);
      if(splitCities(z.cities).some(c=>c.length>100))return "Each town or city must be 100 characters or fewer.";
    }
    for(let i=0;i<d.zones.length;i++)for(let j=i+1;j<d.zones.length;j++){
      const a=d.zones[i],b=d.zones[j];if(a.state!==b.state)continue;const ac=splitCities(a.cities).map(normal),bc=splitCities(b.cities).map(normal);
      if(ac.length&&bc.length&&ac.some(c=>bc.includes(c)))return "A city is in more than one delivery zone. Keep city coverage unique; a state-wide zone can be its fallback.";
    }
  }
  if(d.pickupEnabled){if(!d.pickups.length)return "Add a pickup location.";for(const p of d.pickups)if(!p.name.trim()||!p.address.trim()||!p.city.trim()||!NIGERIAN_STATES.includes(p.state as typeof NIGERIAN_STATES[number]))return "Each pickup location needs a name, address, city and state.";}
  return null;
}

export function serializeFulfilment(d:FulfilmentDraft){
  const asMoney=(v:string)=>money(v)?Number(v):null;
  return {version:1,mode:d.mode,checkoutEnabled:d.mode==="advanced"&&d.checkoutEnabled,delivery:{enabled:d.deliveryEnabled,nationwide:{enabled:d.nationwideEnabled,fee:asMoney(d.nationwideFee),estimate:d.nationwideEstimate.trim()},freeThreshold:asMoney(d.freeDeliveryThreshold),zones:d.zones.map(z=>({id:z.id,name:z.name.trim(),state:z.state,cities:splitCities(z.cities),fee:asMoney(z.fee),estimate:z.estimate.trim()}))},pickup:{enabled:d.pickupEnabled,locations:d.pickups.map(p=>({id:p.id,name:p.name.trim(),address:p.address.trim(),state:p.state,city:p.city.trim(),hours:p.hours.trim(),instructions:p.instructions.trim()}))}};
}
