import { useState, useEffect, useRef } from "react";
import { cartItemKey, cartUnitPrice, cartVariantLabel } from "@/hooks/useCart";
import { NIGERIAN_STATES, readFulfilment, splitCities } from "@/lib/fulfilment";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, CheckCircle, Download, ExternalLink, Lock, MessageCircle, ReceiptText, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const Checkout = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { cart, store: routeStore } = (location.state as any) || {};
  const [freshStore,setFreshStore]=useState<any>(null);
  const [storeChecked,setStoreChecked]=useState<string|null>(null);
  const [storeError,setStoreError]=useState(false);
  const [sandboxOwner,setSandboxOwner]=useState(false);
  const [liveReady,setLiveReady]=useState(false);
  const [liveStarted,setLiveStarted]=useState(false);
  const liveStorageKey="storvo_live_checkout_"+(routeStore?.id||"");
  useEffect(()=>{
    let active=true;setLiveReady(false);setLiveStarted(false);
    if(routeStore?.id){
      try{setLiveStarted(!!sessionStorage.getItem(liveStorageKey));}catch{}
      void (supabase as any).rpc("storvo_live_cart_ready",{p_store_id:routeStore.id}).then(({data,error}:any)=>{if(active)setLiveReady(!error&&data===true);}).catch(()=>{});
    }
    return()=>{active=false;};
  },[routeStore?.id]);
  useEffect(()=>{
    let active=true;
    setSandboxOwner(false);
    if(import.meta.env.DEV && window.location.hostname==="localhost" && routeStore?.id==="4e21f336-61e1-4baa-98ac-46800fb6956b"){
      void (async()=>{
        const {data:{user}}=await supabase.auth.getUser();
        if(!user)return;
        const {data,error}=await supabase.from("stores").select("id").eq("id",routeStore.id).eq("user_id",user.id).maybeSingle();
        if(active)setSandboxOwner(!error&&!!data);
      })().catch(()=>{if(active)setSandboxOwner(false);});
    }
    return()=>{active=false;};
  },[routeStore?.id]);
  const store=freshStore?.id===routeStore?.id ? {...routeStore,...freshStore}:routeStore;
  useEffect(()=>{if(!routeStore?.id)return;let alive=true;setStoreError(false);setStoreChecked(null);(async()=>{const {data,error}=await supabase.from("stores").select("id,delivery_fee,storefront_config").eq("id",routeStore.id).eq("is_active",true).single();if(alive){setFreshStore(data);setStoreError(!!error||!data);setStoreChecked(routeStore.id);}})().catch(()=>{if(alive){setStoreError(true);setStoreChecked(routeStore.id);}});return()=>{alive=false};},[routeStore?.id]);
  const hasPhysicalItems=Array.isArray(cart)&&cart.some((i:any)=>i.product?.product_type!=="digital");
  const cartTotal=Array.isArray(cart)?cart.reduce((sum:number,item:any)=>sum+cartUnitPrice(item)*item.quantity,0):0;
  const fulfilment=readFulfilment(store?.storefront_config?.fulfilment);
  const advanced=hasPhysicalItems&&fulfilment.mode==="advanced"&&fulfilment.checkoutEnabled;
  const [method,setMethod]=useState<""|"delivery"|"pickup">("");
  const [pickupId,setPickupId]=useState("");
  const [quoteResult,setQuoteResult]=useState<{key:string;data:any}|null>(null);
  const [submittedFulfilment,setSubmittedFulfilment]=useState<any>(null);
  const variantCart = Array.isArray(cart) && cart.some((item:any)=>item.variant || item.product?.has_variants);
  const requestRef=useRef<string|null>(null);
  const submittingRef=useRef(false);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
  });
  const quoteKey=JSON.stringify([store?.id,method,form.state,form.city,pickupId,cartTotal]);
  const quote=quoteResult?.key===quoteKey?quoteResult.data:null;
  useEffect(()=>{if(!advanced||storeChecked!==store?.id||storeError||!method||(method==="delivery"&&(!form.state||!form.city.trim()))||(method==="pickup"&&!pickupId))return;let alive=true;const timer=window.setTimeout(async()=>{try{const {data,error}=await (supabase as any).rpc("storvo_fulfilment_quote",{p_store_id:store.id,p_method:method,p_state:form.state,p_city:form.city,p_pickup_id:pickupId||null,p_subtotal:Math.round(cartTotal*100)/100});if(alive)setQuoteResult({key:quoteKey,data:error?{available:false,reason:"Unable to calculate delivery. Please refresh and try again."}:data});}catch{if(alive)setQuoteResult({key:quoteKey,data:{available:false,reason:"Unable to calculate delivery."}});}},300);return()=>{alive=false;window.clearTimeout(timer)};},[advanced,storeChecked,storeError,quoteKey]);
  const [loading, setLoading] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [digitalItems, setDigitalItems] = useState<{ name: string; url: string }[]>([]);
  const [paymentSucceeded, setPaymentSucceeded] = useState(false);
const [emailConfirmationSent, setEmailConfirmationSent] = useState(false);

  const paymentMode =
  store?.storefront_config?.payment?.mode === "paystack" ||
  store?.storefront_config?.payment?.mode === "both"
    ? store.storefront_config.payment.mode
    : "manual";

const allowManual = paymentMode === "manual" || paymentMode === "both";

  if (!cart || !store) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">No cart data. Please go back to the store.</p>
      </div>
    );
  }

  if (storeChecked!==store.id) return <div className="flex min-h-screen items-center justify-center"><p>Loading checkout settings…</p></div>;
  if (storeError) return <div className="flex min-h-screen flex-col items-center justify-center gap-4"><p>Unable to load current store settings.</p><Button onClick={()=>navigate(`/store/${slug}`)}>Return to store</Button></div>;
  if (!allowManual) return <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center"><p>Online checkout is temporarily unavailable. Please contact the seller for payment arrangements.</p><Button variant="outline" onClick={()=>navigate(`/store/${slug}`)}>Return to store</Button></div>;
  if ((advanced && cart.some((item:any)=>item.product?.product_type!=="physical")) || cart.some((item:any)=>item.product?.has_variants && !item.variant)) {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center"><p>Advanced or variant orders currently require manual payment, physical products and a complete selection for each item.</p><Button variant="outline" onClick={()=>navigate(`/store/${slug}`)}>Return to store</Button></div>;
  }

const fulfilmentQuote=submittedFulfilment||quote;
const deliveryFee=advanced ? Number(fulfilmentQuote?.available?fulfilmentQuote.fee:0) : hasPhysicalItems?Number(store.delivery_fee||0):0;
const orderTotal=cartTotal+deliveryFee;
  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(amount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading || orderComplete || !allowManual || liveStarted) return;
    if (advanced && (!quote?.available || !method)) { toast.error("Select an available delivery or pickup option."); return; }
    submittingRef.current=true; setLoading(true);
    try {
      if (!requestRef.current) requestRef.current=crypto.randomUUID();
      const customer=advanced&&method==="pickup"?{...form,address:"",city:"",state:""}:form;
      const {data,error}=await (supabase as any).rpc(advanced?"storvo_create_fulfilment_manual_order":"storvo_create_standard_manual_order",{p_store_id:store.id,p_request_id:requestRef.current,p_customer:customer,p_items:cart.map((item:any)=>({product_id:item.product.id,variant_id:item.variant?.id??null,quantity:item.quantity})),p_expected_total:Math.round(orderTotal*100)/100,...(advanced?{p_method:method,p_pickup_id:method==="pickup"?pickupId:null}:{})});
      if(error || !data?.order_number)throw new Error("Unable to place order. Check stock, prices and details, then try again.");
      setSubmittedFulfilment(data.fulfilment); setOrderNumber(data.order_number); setPaymentSucceeded(false); setOrderComplete(true); setDigitalItems([]); setEmailConfirmationSent(false);
      try{sessionStorage.removeItem(`storvo_cart_${slug}`);}catch{}
      toast.success("Order placed. The seller will confirm payment.");
    } catch(error:any) { toast.error(error?.message || "Unable to place order."); }
    finally { setLoading(false); submittingRef.current=false; }
  };

  const handleLiveCheckout=async()=>{
    if(!liveReady||loading||submittingRef.current||!hasPhysicalItems||cart.some((i:any)=>i.product?.product_type!=="physical"))return;
    const formElement=document.getElementById("checkout-form") as HTMLFormElement|null;
    if(!formElement?.reportValidity()||!/^\S+@\S+\.\S+$/.test(form.email.trim())){toast.error("Complete your details, including email, for online payment.");return;}
    if(advanced&&(!quote?.available||!method)){toast.error("Select available fulfilment.");return;}
    submittingRef.current=true;setLoading(true);
    try{
      const payload={store_id:store.id,items:cart.map((i:any)=>({product_id:i.product.id,variant_id:i.variant?.id??null,quantity:i.quantity})),
        expected_total:Math.round(orderTotal*100)/100,method:advanced?method:"delivery",pickup_id:advanced&&method==="pickup"?pickupId:null,
        customer:advanced&&method==="pickup"?{...form,address:"",city:"",state:""}:form};
      const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(payload)));
      const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
      const prior=JSON.parse(sessionStorage.getItem(liveStorageKey)||"null");
      if(prior&&prior.hash!==hash)throw new Error("A previous online checkout is pending. Return to its payment link or contact the seller before starting another.");
      const request_id=prior?.request_id||crypto.randomUUID();
      sessionStorage.setItem(liveStorageKey,JSON.stringify({request_id,hash}));
      setLiveStarted(true);
      const {data,error}=await supabase.functions.invoke("storvo-live-checkout",{body:{action:"initialize",request_id,...payload}});
      if(error||data?.error)throw new Error("Unable to start payment. Retry with the same checkout details or contact the seller.");
      if(data?.reference&&!data.checkout_url){window.location.assign("https://app.storvo.co/payment-return?reference="+encodeURIComponent(data.reference));return;}
      const url=new URL(data?.checkout_url||"");
      if(url.protocol!=="https:"||url.hostname!=="checkout.paystack.com"||url.username||url.password||url.port)throw new Error("Payment link unavailable");
      window.location.assign(url.href);
    }catch(e:any){toast.error(e.message||"Online checkout unavailable");}
    finally{setLoading(false);submittingRef.current=false;}
  };

  const handleSandboxCheckout=async()=>{
    if(!sandboxOwner||!hasPhysicalItems||cart.some((item:any)=>item.product?.product_type!=="physical")||loading||submittingRef.current)return;
    if(advanced&&(!quote?.available||!method)){toast.error("Select available delivery or pickup first.");return;}
    submittingRef.current=true;setLoading(true);
    try{
      const {data,error}=await supabase.functions.invoke("storvo-cart-payment-test",{body:{
        action:"initialize",store_id:store.id,
        items:cart.map((item:any)=>({product_id:item.product.id,variant_id:item.variant?.id??null,quantity:item.quantity})),
        expected_total:Math.round(orderTotal*100)/100,method:advanced?method:"delivery",
        state:advanced&&method==="delivery"?form.state:"",city:advanced&&method==="delivery"?form.city:"",
        pickup_id:advanced&&method==="pickup"?pickupId:null,
      }});
      if(error){
        let detail="";
        try{const body=await error.context?.json();if(typeof body?.error==="string")detail=body.error;}catch{}
        throw new Error(detail||error.message||"Sandbox initialization failed");
      }
      if(!data?.test)throw new Error(data?.error||"Sandbox initialization unavailable");
      navigate("/dashboard/cart-payment-test");
    }catch(e:any){toast.error(e.message||"Sandbox initialization failed. Check the sandbox status before retrying.");}
    finally{setLoading(false);submittingRef.current=false;}
  };

  if (orderComplete) {
    const hasDigital = digitalItems.length > 0;
    const hasPhysical = cart.some((i: any) => i.product.product_type !== "digital");
    const brandColor = store.brand_color || "#6366F1";

    return (
      <div className="min-h-screen bg-background px-4 py-10">
        <div className="mx-auto max-w-md space-y-4">
          {/* Confirmation header */}
          <div className="rounded-2xl border border-border/60 bg-card p-8 shadow-card text-center">
            <CheckCircle className="mx-auto h-16 w-16 text-emerald-500" />
            <h1 className="mt-4 font-display text-2xl font-bold text-foreground">Order placed!</h1>
            <p className="mt-1 text-muted-foreground text-sm">{store.name}</p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2">
              <ReceiptText className="h-4 w-4 text-muted-foreground" />
              <span className="font-mono font-semibold text-foreground">#{orderNumber}</span>
            </div>
            {form.email && (
  <p className="mt-3 text-xs text-muted-foreground">
    {emailConfirmationSent ? (
      <>
        Confirmation sent to{" "}
        <span className="font-medium">
          {form.email}
        </span>
      </>
    ) : (
      <>
        Order recorded for{" "}
        <span className="font-medium">
          {form.email}
        </span>
      </>
    )}
  </p>
)}
          </div>

          {/* Order items */}
          <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-card">
            <h2 className="mb-3 font-semibold text-foreground">Order items</h2>
            <div className="space-y-2">
              {cart.map((item: any) => (
                <div key={cartItemKey(item)} className="flex justify-between text-sm">
                  <span className="text-foreground font-medium">
                    {item.product.name} × {item.quantity}{item.variant && <span className="block text-xs text-muted-foreground">{cartVariantLabel(item)}</span>}
                    {item.product.product_type === "digital" && (
                      <span className="ml-1.5 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">Digital</span>
                    )}
                  </span>
                  <span className="text-muted-foreground">{formatCurrency(cartUnitPrice(item) * item.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 border-t border-border pt-3 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatCurrency(cartTotal)}</span>
              </div>
              {(deliveryFee > 0 || (advanced && fulfilmentQuote?.available)) && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{advanced&&fulfilmentQuote?.method==="pickup"?"Pickup":"Delivery"}</span>
                  <span>{formatCurrency(deliveryFee)}</span>
                </div>
              )}
             <div className="flex justify-between font-bold text-base pt-1">
  <span>
    {paymentSucceeded
      ? "Total Paid"
      : "Order Total"}
  </span>

  <span style={{ color: brandColor }}>
    {formatCurrency(orderTotal)}
  </span>
</div>
            </div>
          </div>

          {/* Digital downloads */}
          {hasDigital && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/20 p-5">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-400">
                <Download className="h-4 w-4" /> Your downloads are ready
              </p>
              <div className="space-y-2">
                {digitalItems.map((item, i) => (
                  <a
                    key={i}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-xl bg-white dark:bg-emerald-900/20 border border-emerald-100 px-3 py-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 transition-colors"
                  >
                    <span className="truncate">{item.name}</span>
                    <ExternalLink className="ml-2 h-3.5 w-3.5 shrink-0" />
                  </a>
                ))}
              </div>
              <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-500">Save these links - they won't appear again.</p>
            </div>
          )}

          {/* Physical delivery note */}
          {hasPhysical && (
            <div className="rounded-2xl border border-border/60 bg-card p-4 text-sm text-muted-foreground">
              {submittedFulfilment?.method==="pickup"?<><p className="font-semibold">Pickup: {submittedFulfilment.label}</p><p>{submittedFulfilment.pickup?.address}</p><p>{submittedFulfilment.pickup?.hours}</p><p>{submittedFulfilment.pickup?.instructions}</p><p>The seller will contact you when your order is ready.</p></>:<>The seller will contact you at <span className="font-medium text-foreground">{form.phone}</span> to arrange delivery.{submittedFulfilment?.estimate&&<p>Estimated delivery: {submittedFulfilment.estimate}</p>}</>}
            </div>
          )}

          {/* Action buttons */}
          <div className="space-y-3">
            <Button
              variant="hero"
              size="lg"
              className="w-full gap-2"
              onClick={() => navigate(`/order/${orderNumber}`)}
              data-testid="button-view-order"
            >
              <ReceiptText className="h-4 w-4" /> View Order Status
            </Button>

            {store.whatsapp_number && (
              <Button
                size="lg"
                className="w-full gap-2 font-semibold"
                style={{ background: "#25D366" }}
                onClick={() =>
                  window.open(
                    `https://wa.me/${store.whatsapp_number.replace(/\D/g, "")}?text=Hi! I just placed order %23${orderNumber} on your Storvo store.`,
                    "_blank"
                  )
                }
                data-testid="button-whatsapp-seller"
              >
                <MessageCircle className="h-4 w-4" /> Contact Seller
              </Button>
            )}

            <Button
              variant="outline"
              size="lg"
              className="w-full gap-2"
              onClick={() => navigate(`/store/${slug}`)}
              data-testid="button-continue-shopping"
            >
              <ShoppingBag className="h-4 w-4" /> Continue Shopping
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const brandColor = store.brand_color || "#6366F1";

  return (
    <div className="min-h-screen bg-background py-8 px-4">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center gap-3">
          <button
            onClick={() => navigate(`/store/${slug}`, { state: { restoredCart: cart } })}
            className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="font-display text-2xl font-bold text-foreground">Checkout</h1>
          
        </div>

        <div className="grid gap-6 md:grid-cols-5">
          <div className="md:col-span-3">
            <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-card">
              <h2 className="mb-4 font-display font-semibold text-foreground">
                {hasPhysicalItems ? "Your Details & Fulfilment" : "Your Details"}
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4" id="checkout-form">
                <div>
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    data-testid="input-name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    maxLength={100}
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    data-testid="input-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    required
                    maxLength={20}
                  />
                </div>
                <div>
                  <Label htmlFor="email">
Email (optional)
                  </Label>
                  <Input
                    id="email"
                    data-testid="input-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
maxLength={255} placeholder="Optional" />
                </div>
                {advanced&&<section className="space-y-3 rounded-lg border p-3"><h3 className="font-semibold text-sm">How would you like to receive your order?</h3><div className="grid gap-2 sm:grid-cols-2">{fulfilment.deliveryEnabled&&<button type="button" aria-pressed={method==="delivery"} onClick={()=>{if(method!=="delivery"){setMethod("delivery");setQuoteResult(null)}}} className={`rounded-lg border p-3 text-left text-sm ${method==="delivery"?"border-primary bg-primary/5":""}`}>Delivery</button>}{fulfilment.pickupEnabled&&<button type="button" aria-pressed={method==="pickup"} onClick={()=>{if(method!=="pickup"){setMethod("pickup");setQuoteResult(null)}}} className={`rounded-lg border p-3 text-left text-sm ${method==="pickup"?"border-primary bg-primary/5":""}`}>Free pickup</button>}</div>{method==="pickup"&&<div className="space-y-2">{fulfilment.pickups.map(p=><button type="button" key={p.id} aria-pressed={pickupId===p.id} onClick={()=>{if(pickupId!==p.id){setPickupId(p.id);setQuoteResult(null)}}} className={`w-full rounded-lg border p-3 text-left ${pickupId===p.id?"border-primary bg-primary/5":""}`}><p className="text-sm font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.address}, {p.city}, {p.state}</p>{p.hours&&<p className="text-xs text-muted-foreground">{p.hours}</p>}{p.instructions&&<p className="text-xs text-muted-foreground">{p.instructions}</p>}</button>)}</div>}{method&&quote?.available&&<p className="text-sm font-medium text-emerald-700">{quote.label} · {quote.fee===0?"Free":formatCurrency(Number(quote.fee))}{quote.estimate?` · ${quote.estimate}`:""}</p>}{method&&quote&&!quote.available&&<p className="text-xs text-destructive">{quote.reason}</p>}</section>}
                {hasPhysicalItems && (!advanced || method==="delivery") && (
                  <>
                    <div>
                      <Label htmlFor="address">Delivery Address</Label>
                      <Input
                        id="address"
                        data-testid="input-address"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        required
                        maxLength={255}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="city">City</Label>
                        <Input
                          id="city"
                          list={advanced?"delivery-areas":undefined}
                          data-testid="input-city"
                          value={form.city}
                          onChange={(e) => setForm({ ...form, city: e.target.value })}
                          required
                          maxLength={100}
                        />
                        {advanced&&<datalist id="delivery-areas">{Array.from(new Set(fulfilment.zones.filter(z=>z.state===form.state).flatMap(z=>splitCities(z.cities)))).map(city=><option key={city} value={city}/>)}</datalist>}
                      </div>
                      <div>
                        <Label htmlFor="state">State</Label>
                        {advanced?<select id="state" required className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={form.state} onChange={e=>setForm({...form,state:e.target.value,city:""})}><option value="">Select state</option>{NIGERIAN_STATES.map(state=><option key={state}>{state}</option>)}</select>:<Input
                          id="state"
                          data-testid="input-state"
                          value={form.state}
                          onChange={(e) => setForm({ ...form, state: e.target.value })}
                          required
                          maxLength={100}
                        />}
                      </div>
                    </div>
                  </>
                )}
              </form>
            </div>
          </div>

          <div className="md:col-span-2">
            <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-card sticky top-4">
              <h2 className="mb-4 font-display font-semibold text-foreground">Order Summary</h2>
              <div className="space-y-3">
                {cart.map((item: any) => (
                  <div key={cartItemKey(item)} className="flex justify-between text-sm">
                    <span className="text-foreground">
                      {item.product.name} × {item.quantity}{item.variant && <span className="block text-xs text-muted-foreground">{cartVariantLabel(item)}</span>}
                      {item.product.product_type === "digital" && (
                        <span className="ml-1.5 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">Digital</span>
                      )}
                    </span>
                    <span className="text-muted-foreground">{formatCurrency(cartUnitPrice(item) * item.quantity)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-2 border-t border-border pt-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatCurrency(cartTotal)}</span>
                </div>
                {(deliveryFee > 0 || (advanced && fulfilmentQuote?.available)) && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{advanced&&fulfilmentQuote?.method==="pickup"?"Pickup":"Delivery"}</span>
                    <span>{formatCurrency(deliveryFee)}</span>
                  </div>
                )}
                {advanced&&!quote?.available&&<p className="text-xs text-muted-foreground">Select a destination or pickup location to calculate the final total.</p>}
                <div className="flex justify-between font-bold text-base">
                  <span>Total</span>
                  <span style={{ color: brandColor }}>{formatCurrency(orderTotal)}</span>
                </div>
              </div>
<Button
  form="checkout-form"
  type="submit"
  size="lg"
  data-testid="button-place-order"
  className="mt-6 w-full transition-all duration-150 active:scale-95"
  style={{ background: brandColor }}
  disabled={loading || liveStarted || (advanced && !quote?.available)}
>
  {loading ? (
    <>
      <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent inline-block" />
      Processing...
    </>
  ) : (
    advanced&&!quote?.available?"Select fulfilment":`Place Order · ${formatCurrency(orderTotal)}`
  )}
</Button>

{liveReady&&hasPhysicalItems&&!cart.some((i:any)=>i.product?.product_type!=="physical")&&(
  <Button type="button" className="mt-3 w-full" disabled={loading||(advanced&&!quote?.available)} onClick={handleLiveCheckout}>
    {liveStarted?"Resume online payment":"Pay online with Paystack"}
  </Button>
)}
{liveStarted&&<p className="mt-2 text-xs text-muted-foreground">An online checkout was started. Resume the same payment or contact the seller before placing another order.</p>}

{sandboxOwner&&hasPhysicalItems&&!cart.some((item:any)=>item.product?.product_type!=="physical")&&(
  <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 space-y-2">
    <p className="text-xs font-semibold">Owner-only sandbox</p>
    <p className="text-xs text-muted-foreground">Use this for Paystack testing. Real orders, stock and revenue are not changed. Do not click Place Order for this test.</p>
    <Button type="button" variant="outline" className="w-full" disabled={loading||(advanced&&!quote?.available)} onClick={handleSandboxCheckout}>Test Paystack · {formatCurrency(orderTotal)}</Button>
  </div>
)}
<p className="mt-3 text-center text-xs text-muted-foreground">Manual payment. The seller verifies payment before fulfilling your order.</p>
{allowManual && (
    <p className="mt-2 text-center text-xs text-muted-foreground">
      The seller will confirm your order
      and payment details directly with you.
    </p>
  )}

                  

     
              
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
