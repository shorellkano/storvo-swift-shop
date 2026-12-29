import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

type TagCall = (...args: unknown[]) => void;
type Pixel = TagCall & {
  callMethod?: TagCall;
  queue: unknown[][];
  push: TagCall;
  loaded: boolean;
  version: string;
};
type TrackingWindow = Window & {
  dataLayer?: unknown[];
  gtag?: TagCall;
  fbq?: Pixel;
  _fbq?: Pixel;
} & Partial<Record<`ga-disable-${string}`, boolean>>;

const browser = () => window as TrackingWindow;
const initializedGoogle = new Set<string>();
const initializedMeta = new Set<string>();
const campaignKeys = new Set([
  "utm_source", "utm_medium", "utm_campaign", "utm_id", "utm_term", "utm_content",
  "gclid", "gbraid", "wbraid", "fbclid",
]);

function loadTag(id: string, src: string) {
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function sendGooglePageView(id: string, pageUrl: string) {
  const win = browser();
  win.dataLayer ??= [];
  win.gtag ??= function () {
    win.dataLayer?.push(arguments);
  };
  if (!initializedGoogle.has(id)) {
    if (initializedGoogle.size === 0) win.gtag("js", new Date());
    win.gtag("config", id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    initializedGoogle.add(id);
  }
  win.gtag("event", "page_view", {
    send_to: id,
    page_location: pageUrl,
    page_referrer: "",
  });
  loadTag("storvo-merchant-gtag", "https://www.googletagmanager.com/gtag/js?id=" + id);
}

function sendMetaPageView(id: string) {
  const win = browser();
  if (!win.fbq) {
    const queue: unknown[][] = [];
    const pixel: Pixel = Object.assign(
      (...args: unknown[]) => {
        if (pixel.callMethod) Reflect.apply(pixel.callMethod, pixel, args);
        else queue.push(args);
      },
      { queue, push: (...args: unknown[]) => pixel(...args), loaded: true, version: "2.0" },
    );
    win.fbq = pixel;
    win._fbq = pixel;
  }
  if (!initializedMeta.has(id)) {
    win.fbq("set", "autoConfig", false, id);
    win.fbq("init", id);
    initializedMeta.add(id);
  }
  win.fbq("trackSingle", id, "PageView");
  loadTag("storvo-merchant-fbq", "https://connect.facebook.net/en_US/fbevents.js");
}

type Consent = "granted" | "denied";
type TrackingIds = { ga4MeasurementId?: string; metaPixelId?: string };

function readConsent(key: string): Consent | null {
  try {
    const value = localStorage.getItem(key);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

function TrackingPreferences({ storeId, ga4, meta, pageUrl, canSendMeta }: {
  storeId: string;
  ga4: string;
  meta: string;
  pageUrl: string | null;
  canSendMeta: boolean;
}) {
  const storageKey = `storvo-marketing-consent:${storeId}:${ga4}:${meta}`;
  const [consent, setConsent] = useState(() => readConsent(storageKey));
  const [editing, setEditing] = useState(false);
  const lastGooglePage = useRef<string | null>(null);
  const lastMetaPage = useRef<string | null>(null);
  const canSend = Boolean(pageUrl && (ga4 || (meta && canSendMeta)));
  const hasTracking = Boolean(ga4 || meta);
  const expanded = editing || (canSend && hasTracking && consent === null);

  useEffect(() => {
    if (!pageUrl) {
      lastGooglePage.current = null;
      lastMetaPage.current = null;
      return;
    }
    if (consent !== "granted") return;
    if (ga4 && lastGooglePage.current !== pageUrl) {
      sendGooglePageView(ga4, pageUrl);
      lastGooglePage.current = pageUrl;
    }
    if (meta && canSendMeta && lastMetaPage.current !== pageUrl) {
      sendMetaPageView(meta);
      lastMetaPage.current = pageUrl;
    }
  }, [pageUrl, canSendMeta, consent, ga4, meta]);

  function save(value: Consent) {
    if (value === "denied" && consent === "granted") {
      if (ga4) browser()[`ga-disable-${ga4}`] = true;
      if (meta) browser().fbq?.("consent", "revoke");
    }
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      // The visitor's choice still applies to this page.
    }
    if (value === "granted" && consent === "denied") {
      if (ga4) browser()[`ga-disable-${ga4}`] = false;
      if (meta) browser().fbq?.("consent", "grant");
    }
    setConsent(value);
    setEditing(false);
  }

  const initialPrompt = expanded && !editing;
  return (
    <aside aria-label="Tracking preferences" className={initialPrompt
      ? "pointer-events-none fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 text-sm text-foreground lg:bottom-3"
      : "mx-auto max-w-7xl px-4 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] text-sm text-foreground lg:pb-6"}>
      <div className="pointer-events-auto w-fit max-w-full rounded-lg border bg-background shadow-md">
        {expanded ? (
          <div className="max-w-sm space-y-3 px-4 py-3">
            <p>{hasTracking
              ? "Allow this website to measure visits with its analytics and advertising tools?"
              : "This website has no optional analytics or advertising tags configured."}</p>
            {hasTracking && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="rounded border px-3 py-2" onClick={() => save("denied")}>Decline</button>
                <button type="button" className="rounded bg-primary px-3 py-2 text-primary-foreground" onClick={() => save("granted")}>Allow tracking</button>
              </div>
            )}
            {editing && (!canSend || consent !== null || !hasTracking) && (
              <button type="button" className="underline" onClick={() => setEditing(false)}>Close preferences</button>
            )}
          </div>
        ) : (
          <button type="button" aria-expanded={false} className="min-h-11 rounded-lg px-3 underline" onClick={() => setEditing(true)}>Tracking preferences</button>
        )}
      </div>
    </aside>
  );
}

export default function MerchantTrackingLayout() {
  const { slug } = useParams();
  const location = useLocation();
  const { user, loading } = useAuth();
  const { data: store } = useQuery({
    queryKey: ["merchant-tracking", slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const { data, error } = await supabase.from("stores")
        .select("id, user_id, storefront_config")
        .eq("slug", slug!)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { hostname, origin, pathname } = window.location;
  const storefrontPath = "/store/" + slug;
  const route = location.pathname === "/" ? storefrontPath : location.pathname.replace(/\/$/, "");
  const relativePath = route.slice(storefrontPath.length);
  const isLandingPage = route === storefrontPath ||
    (route.startsWith(storefrontPath + "/") && /^\/(p|c)\/[^/]+$/.test(relativePath));
  const isMerchantHost = hostname === slug + ".storvo.co";
  const isAllowedPreview = hostname.endsWith(".vercel.app") &&
    import.meta.env.VITE_STORVO_TRACKING_PREVIEW_SLUG?.trim() === slug;
  const canSend = !loading && Boolean(store) && user?.id !== store?.user_id &&
    isLandingPage && (isMerchantHost || isAllowedPreview);

  const url = new URL(pathname, origin);
  const campaign = new URLSearchParams(location.search);
  let canSendMeta = !location.hash;
  campaign.forEach((value, key) => {
    if (campaignKeys.has(key)) url.searchParams.append(key, value);
    else if (key !== "page" || (value !== "about" && value !== "career")) canSendMeta = false;
  });
  // Personal site subpages use a query parameter for routing.
  const personalPage = campaign.get("page");
  if (personalPage === "about" || personalPage === "career") url.searchParams.set("page", personalPage);

  const config = (store?.storefront_config as { marketingTracking?: TrackingIds } | null)?.marketingTracking;
  const ga4 = typeof config?.ga4MeasurementId === "string" && /^G-[A-Z0-9]{4,20}$/.test(config.ga4MeasurementId)
    ? config.ga4MeasurementId : "";
  const meta = typeof config?.metaPixelId === "string" && /^\d{5,25}$/.test(config.metaPixelId)
    ? config.metaPixelId : "";

  return (
    <>
      <Outlet />
      {store && <TrackingPreferences key={JSON.stringify([store.id, ga4, meta])} storeId={store.id} ga4={ga4} meta={meta} pageUrl={canSend ? url.href : null} canSendMeta={canSendMeta} />}
    </>
  );
}
