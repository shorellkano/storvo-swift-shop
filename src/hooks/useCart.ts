import { useState, useEffect, useCallback } from "react";

export interface CartItem {
  product: any;
  quantity: number;
  variant?: { id:string; options:Record<string,string>; unitPrice:number; stock:number; imageUrl?:string };
}

export const cartItemKey = (item:CartItem) => item.variant ? `${item.product.id}:${item.variant.id}` : String(item.product.id);
export const cartUnitPrice = (item:CartItem) => item.variant?.unitPrice ?? Number(item.product.price);
export const cartVariantLabel = (item:CartItem) => item.variant ? Object.entries(item.variant.options).map(([name,value])=>`${name}: ${value}`).join(" · ") : "";
export function cartNext(items:CartItem[], item:CartItem):CartItem[] {
  const key=cartItemKey(item);const existing=items.find(i=>cartItemKey(i)===key);
  const cap=item.variant?.stock ?? Infinity;
  const quantity=Math.min(cap,(existing?.quantity??0)+item.quantity);
  if(!Number.isInteger(quantity)||quantity<=0)return items;
  return existing?items.map(i=>cartItemKey(i)===key?{...item,quantity}:i):[...items,{...item,quantity}];
}

const CART_PREFIX = "storvo_cart_";

export const useCart = (storeSlug: string | undefined, preview = false) => {
  const key = `${preview ? "storvo_preview_cart_" : CART_PREFIX}${storeSlug || ""}`;

  const read = (): CartItem[] => {
    if (!storeSlug || typeof window === "undefined") return [];
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const [cart, setCartState] = useState<CartItem[]>(read);

  useEffect(() => {
    setCartState(read());
  }, [key]);

  const persist = useCallback(
    (next: CartItem[]) => {
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {}
      setCartState(next);
    },
    [key]
  );

  const addToCart = useCallback(
    (product: any, qty = 1, variant?:CartItem["variant"]) => {
      const current = read();
      if (product.has_variants && !variant) return;
      persist(cartNext(current,{product,quantity:qty,variant}));
    },
    [persist,preview]
  );

  const removeFromCart = useCallback(
    (productId: string) => {
      persist(read().filter((i) => cartItemKey(i) !== productId));
    },
    [persist]
  );

  const updateQuantity = useCallback(
    (productId: string, delta: number) => {
      persist(
        read()
          .map((i) =>
            cartItemKey(i) === productId
              ? { ...i, quantity: Math.min(i.variant?.stock ?? Infinity, i.quantity + delta) }
              : i
          )
          .filter((i) => i.quantity > 0)
      );
    },
    [persist]
  );

  const clearCart = useCallback(() => {
    try {
      sessionStorage.removeItem(key);
    } catch {}
    setCartState([]);
  }, [key]);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce(
    (s, i) => s + cartUnitPrice(i) * i.quantity,
    0
  );

  return {
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    cartCount,
    cartTotal,
  };
};
