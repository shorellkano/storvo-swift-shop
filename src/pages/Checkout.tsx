import { useState, useEffect, useRef } from "react";
import { cartItemKey, cartUnitPrice, cartVariantLabel } from "@/hooks/useCart";
import { useVariantCheckoutReady } from "@/hooks/useVariantCheckoutReady";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, CheckCircle, Download, ExternalLink, Lock, MessageCircle, ReceiptText, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

declare global {
  interface Window {
    PaystackPop?: any;
  }
}

const usePaystackScript = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (window.PaystackPop) { setReady(true); return; }
    const script = document.createElement("script");
    script.src = "https://js.paystack.co/v1/inline.js";
    script.onload = () => setReady(true);
    document.body.appendChild(script);
    return () => { /* keep script for reuse */ };
  }, []);
  return ready;
};

const Checkout = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { cart, store } = (location.state as any) || {};
  const variantCart = Array.isArray(cart) && cart.some((item:any)=>item.variant || item.product?.has_variants);
  const variantReady=useVariantCheckoutReady(variantCart ? store?.id : undefined);
  const requestRef=useRef<string|null>(null);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
  });
  const [loading, setLoading] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [digitalItems, setDigitalItems] = useState<{ name: string; url: string }[]>([]);
  const [placedOrder, setPlacedOrder] = useState<any>(null);
  const [paymentSucceeded, setPaymentSucceeded] = useState(false);
const [emailConfirmationSent, setEmailConfirmationSent] = useState(false);

  const paystackScriptReady = usePaystackScript();
  const paystackPublicKey = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY as string | undefined;
  const paymentMode =
  store?.storefront_config?.payment?.mode === "paystack" ||
  store?.storefront_config?.payment?.mode === "both"
    ? store.storefront_config.payment.mode
    : "manual";

const paystackAvailable =
  !!paystackPublicKey &&
  paystackScriptReady;

const allowManual =
  paymentMode === "manual" ||
  paymentMode === "both";

const allowPaystack =
  paymentMode === "paystack" ||
  paymentMode === "both";

const [selectedPaymentMethod, setSelectedPaymentMethod] =
  useState<"manual" | "paystack">(
    !variantCart && paymentMode === "paystack"
      ? "paystack"
      : "manual",
  );

  if (!cart || !store) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">No cart data. Please go back to the store.</p>
      </div>
    );
  }

  if (variantCart && (!allowManual || cart.some((item:any)=>item.product?.product_type!=="physical" || (item.product?.has_variants && !item.variant)))) {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center"><p>Variant orders currently require manual payment, physical products and a complete selection for each item.</p><Button variant="outline" onClick={()=>navigate(`/store/${slug}`)}>Return to store</Button></div>;
  }

 const hasPhysicalItems = cart.some(
  (i: any) => i.product.product_type !== "digital",
);

const cartTotal = cart.reduce(
  (sum: number, item: any) =>
    sum + cartUnitPrice(item) * item.quantity,
  0,
);

const deliveryFee =
  hasPhysicalItems && store?.delivery_fee
    ? Number(store.delivery_fee)
    : 0;

const orderTotal = cartTotal + deliveryFee;
  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(amount);

  const finishOrder = async (
  orderId: string,
  orderNum: string,
  paid: boolean,
) => {
  setPaymentSucceeded(paid);

  // Only fulfil stock and digital delivery after confirmed payment
  if (paid) {
    await supabase
      .from("orders")
      .update({
        status: "paid",
      })
      .eq("id", orderId);

    await supabase
      .from("payments")
      .update({
        status: "success",
      })
      .eq("order_id", orderId);

    // Reduce stock only after payment succeeds
    for (const item of cart) {
      if (
        item.product.track_inventory &&
        item.product.product_type === "physical"
      ) {
        await supabase
          .from("products")
          .update({
            stock_quantity: Math.max(
              0,
              item.product.stock_quantity -
                item.quantity,
            ),
          })
          .eq(
            "id",
            item.product.id,
          );
      }
    }

    // Unlock digital downloads only after payment succeeds
    const digital = cart
      .filter(
        (item: any) =>
          item.product.product_type ===
            "digital" &&
          item.product.digital_file_url,
      )
      .map((item: any) => ({
        name: item.product.name,
        url:
          item.product
            .digital_file_url,
      }));

    setDigitalItems(digital);
  } else {
    // Pending/manual orders must not reduce stock
    // or reveal paid digital downloads
    setDigitalItems([]);
  }

  setOrderNumber(orderNum);
  setOrderComplete(true);

  toast.success(
    paid
      ? "Payment successful! Order confirmed."
      : "Order placed successfully!",
  );

  // Clear session cart after order creation
  try {
    sessionStorage.removeItem(
      `storvo_cart_${slug}`,
    );
  } catch {}

  // Attempt email notification and only report success if confirmed
  try {
    const { error } =
      await supabase.functions.invoke(
        "send-order-email",
        {
          body: {
            orderId,
          },
        },
      );

    setEmailConfirmationSent(
      !error,
    );
  } catch {
    setEmailConfirmationSent(
      false,
    );
  }
};

  const createOrderRecord = async () => {
    const { data: customer, error: custErr } = await supabase
      .from("customers")
      .insert({
        store_id: store.id,
        name: form.name,
        phone: form.phone,
        email: form.email || null,
        address: form.address,
        city: form.city,
        state: form.state,
      })
      .select()
      .single();

    if (custErr) throw custErr;

    const orderNum = `ORD-${Date.now().toString(36).toUpperCase()}`;
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        store_id: store.id,
        customer_id: customer.id,
        order_number: orderNum,
        subtotal: cartTotal,
        delivery_fee: deliveryFee,
        total: orderTotal,
        status: "pending",
        delivery_address: form.address,
        city: form.city,
        state: form.state,
      })
      .select()
      .single();

    if (orderErr) throw orderErr;

    const items = cart.map((item: any) => ({
      order_id: order.id,
      product_id: item.product.id,
      quantity: item.quantity,
      unit_price: Number(item.product.price),
      total: cartUnitPrice(item) * item.quantity,
    }));
    await supabase.from("order_items").insert(items);

    await supabase.from("payments").insert({
      order_id: order.id,
      store_id: store.id,
      amount: orderTotal,
      status: "pending",
    });

    return { order, orderNum };
  };

 const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();

  if (
    selectedPaymentMethod === "paystack" &&
    !form.email
  ) {
    toast.error(
      "Email is required for online payment.",
    );
    return;
  }

  if (
    selectedPaymentMethod === "paystack" &&
    !paystackAvailable
  ) {
    toast.error(
      "Online payment is temporarily unavailable. Please try again.",
    );
    return;
  }

  setLoading(true);

  try {
    if (variantCart) {
      if (!variantReady || !allowManual) throw new Error("Variant checkout is not available yet.");
      if (!requestRef.current) requestRef.current=crypto.randomUUID();
      const {data,error}=await (supabase as any).rpc("storvo_create_variant_manual_order",{p_store_id:store.id,p_request_id:requestRef.current,p_customer:form,p_items:cart.map((item:any)=>({product_id:item.product.id,variant_id:item.variant?.id??null,quantity:item.quantity})),p_expected_total:Math.round(orderTotal*100)/100});
      if(error || !data?.order_number)throw new Error("Unable to place order. Check stock and prices, then try again.");
      setOrderNumber(data.order_number);setPaymentSucceeded(false);setOrderComplete(true);setDigitalItems([]);setEmailConfirmationSent(false);
      try{sessionStorage.removeItem(`storvo_cart_${slug}`);}catch{}
      toast.success("Order placed. The seller will confirm payment.");setLoading(false);return;
    }
    const { order, orderNum } =
      await createOrderRecord();

    setPlacedOrder({
      id: order.id,
      num: orderNum,
    });

    if (
      selectedPaymentMethod === "paystack" &&
      paystackAvailable &&
      form.email
    ) {
      const handler =
        window.PaystackPop.setup({
          key: paystackPublicKey,
          email: form.email,
          amount: Math.round(
            orderTotal * 100,
          ),
          currency: "NGN",
          ref: `order_${order.id}_${Date.now()}`,
          metadata: {
            order_id: order.id,
            store_id: store.id,
            customer_name: form.name,
            customer_phone: form.phone,
          },
          ...(store.paystack_subaccount_code
            ? {
                subaccount:
                  store.paystack_subaccount_code,
                bearer: "subaccount",
              }
            : {}),

          onSuccess: async () => {
            await finishOrder(
              order.id,
              orderNum,
              true,
            );
          },

          onCancel: async () => {
            toast.info(
              paymentMode === "both"
                ? "Payment cancelled. Your order remains pending."
                : "Payment cancelled. Your order has not been paid.",
            );

            await finishOrder(
              order.id,
              orderNum,
              false,
            );
          },
        });

      handler.openIframe();
      setLoading(false);
    } else {
      await finishOrder(
        order.id,
        orderNum,
        false,
      );

      setLoading(false);
    }
  } catch (error: any) {
    toast.error(
      error?.message ||
        "Unable to place order.",
    );

    setLoading(false);
  }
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
            <h1 className="mt-4 font-display text-2xl font-bold text-foreground">Order Confirmed!</h1>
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
            <h2 className="mb-3 font-semibold text-foreground">Items Purchased</h2>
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
              {deliveryFee > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Delivery</span>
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
              The seller will contact you at <span className="font-medium text-foreground">{form.phone}</span> to arrange delivery.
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
          {selectedPaymentMethod === "paystack" && allowPaystack && (            <span className="ml-auto flex items-center gap-1 text-xs text-emerald-600 font-medium">
              <Lock className="h-3 w-3" /> Secured by Paystack
            </span>
          )}
        </div>

        <div className="grid gap-6 md:grid-cols-5">
          <div className="md:col-span-3">
            <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-card">
              <h2 className="mb-4 font-display font-semibold text-foreground">
                {hasPhysicalItems ? "Delivery Details" : "Your Details"}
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
Email{selectedPaymentMethod === "paystack" ? " (required for online payment)" : " (optional)"}
                  </Label>
                  <Input
                    id="email"
                    data-testid="input-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
required={selectedPaymentMethod === "paystack"}                    maxLength={255}
placeholder={
  selectedPaymentMethod === "paystack"
    ? "you@example.com"
    : "Optional"
}                  />
                </div>
                {hasPhysicalItems && (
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
                          data-testid="input-city"
                          value={form.city}
                          onChange={(e) => setForm({ ...form, city: e.target.value })}
                          required
                          maxLength={100}
                        />
                      </div>
                      <div>
                        <Label htmlFor="state">State</Label>
                        <Input
                          id="state"
                          data-testid="input-state"
                          value={form.state}
                          onChange={(e) => setForm({ ...form, state: e.target.value })}
                          required
                          maxLength={100}
                        />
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
                {deliveryFee > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Delivery</span>
                    <span>{formatCurrency(deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base">
                  <span>Total</span>
                  <span style={{ color: brandColor }}>{formatCurrency(orderTotal)}</span>
                </div>
              </div>
{paymentMode === "both" && !variantCart && (
  <div className="mt-5 space-y-3">
    <p className="text-sm font-semibold text-foreground">
      How would you like to pay?
    </p>

    <button
      type="button"
      onClick={() =>
        setSelectedPaymentMethod("paystack")
      }
      className={`w-full rounded-xl border p-4 text-left transition ${
        selectedPaymentMethod === "paystack"
          ? "border-primary bg-primary/5"
          : "border-border"
      }`}
    >
      <p className="font-semibold">
        Pay online
      </p>

      <p className="mt-1 text-xs text-muted-foreground">
        Pay securely online with Paystack.
      </p>
    </button>

    <button
      type="button"
      onClick={() =>
        setSelectedPaymentMethod("manual")
      }
      className={`w-full rounded-xl border p-4 text-left transition ${
        selectedPaymentMethod === "manual"
          ? "border-primary bg-primary/5"
          : "border-border"
      }`}
    >
      <p className="font-semibold">
        Place order and pay manually
      </p>

      <p className="mt-1 text-xs text-muted-foreground">
        The seller will confirm payment
        and delivery with you.
      </p>
    </button>
  </div>
)}

<Button
  form="checkout-form"
  type="submit"
  size="lg"
  data-testid="button-place-order"
  className="mt-6 w-full transition-all duration-150 active:scale-95"
  style={{ background: brandColor }}
  disabled={loading || (variantCart && !variantReady)}
>
  {loading ? (
    <>
      <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent inline-block" />
      Processing...
    </>
  ) : selectedPaymentMethod === "paystack" ? (
    `Pay ${formatCurrency(orderTotal)}`
  ) : (
    `Place Order · ${formatCurrency(orderTotal)}`
  )}
</Button>

{variantCart && <p className="mt-3 text-center text-xs text-muted-foreground">{variantReady ? "Variant orders use manual payment. Stock is confirmed by the seller before payment is marked paid." : "Checking variant checkout availability…"}</p>}
{selectedPaymentMethod === "manual" &&
  allowManual && (
    <p className="mt-2 text-center text-xs text-muted-foreground">
      The seller will confirm your order
      and payment details directly with you.
    </p>
  )}

{selectedPaymentMethod === "paystack" &&
  allowPaystack && (
    <p className="mt-2 text-center text-xs text-muted-foreground">
      Your order will be confirmed after
      successful online payment.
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
