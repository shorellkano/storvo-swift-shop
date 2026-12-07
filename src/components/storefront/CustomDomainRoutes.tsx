import { useEffect, useState } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Storefront from "@/pages/Storefront";
import ProductPage from "@/pages/ProductPage";
import CollectionPage from "@/pages/CollectionPage";
import Checkout from "@/pages/Checkout";
import StoreLegalPage from "@/pages/StoreLegalPage";
import OrderStatus from "@/pages/OrderStatus";

export function isExternalHostname(value: string) {
  const host = value.toLowerCase();
  return !(host === "localhost" || host === "127.0.0.1" || host === "[::1]" ||
    host === "storvo.co" || host.endsWith(".storvo.co") ||
    host.endsWith(".vercel.app"));
}

function Unavailable({ failed = false }: { failed?: boolean }) {
  return <main className="min-h-screen flex flex-col items-center justify-center p-6 text-center gap-3">
    <h1 className="text-xl font-semibold">{failed ? "Website temporarily unavailable" : "Website not connected"}</h1>
    <p className="text-sm text-muted-foreground">Please contact the business or use its original Storvo link.</p>
    {failed && <button className="underline" onClick={() => window.location.reload()}>Try again</button>}
  </main>;
}

export function CustomDomainRoutes() {
  const location = useLocation();
  const [result, setResult] = useState<{ slug: string | null; failed: boolean } | null>(null);
  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const { data, error } = await (supabase as any).rpc("storvo_resolve_domain", {
          p_domain: window.location.hostname.toLowerCase(),
        });
        if (current) setResult({ slug: error ? null : data, failed: !!error });
      } catch {
        if (current) setResult({ slug: null, failed: true });
      }
    })();
    return () => { current = false; };
  }, [location.pathname]);
  if (!result) return <main className="min-h-screen grid place-items-center">Loading website…</main>;
  if (!result.slug) return <Unavailable failed={result.failed} />;
  const base = "/store/" + result.slug;
  const path = location.pathname;
  if (path !== "/" && path !== base && !path.startsWith(base + "/") && !/^\/order\/[^/]+$/.test(path)) {
    return <Unavailable />;
  }
  const resolvedLocation = path === "/" ? { ...location, pathname: base } : location;
  return <Routes location={resolvedLocation}>
    <Route path="/store/:slug" element={<Storefront />} />
    <Route path="/store/:storeSlug/p/:productSlug" element={<ProductPage />} />
    <Route path="/store/:storeSlug/c/:collectionSlug" element={<CollectionPage />} />
    <Route path="/store/:slug/checkout" element={<Checkout />} />
    <Route path="/store/:slug/:policy" element={<StoreLegalPage />} />
    <Route path="/order/:orderNumber" element={<OrderStatus />} />
    <Route path="*" element={<Unavailable />} />
  </Routes>;
}
