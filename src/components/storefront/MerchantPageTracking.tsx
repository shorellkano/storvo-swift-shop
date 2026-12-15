import { useEffect, useState } from "react";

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
const sent = new Set<string>();

function loadTag(id: string, src: string) {
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function sendGooglePageView(id: string) {
  const win = browser();
  win.dataLayer ??= [];
  win.gtag ??= function () {
    win.dataLayer?.push(arguments);
  };
  win.gtag("js", new Date());
  win.gtag("config", id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  win.gtag("event", "page_view", {
    send_to: id,
    page_location: window.location.origin + window.location.pathname,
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
  win.fbq("set", "autoConfig", false, id);
  win.fbq("init", id);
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

function TrackingPreferences({ storeId, ga4, meta }: { storeId: string; ga4: string; meta: string }) {
  const storageKey = `storvo-marketing-consent:${storeId}:${ga4}:${meta}`;
  const [consent, setConsent] = useState(() => readConsent(storageKey));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (consent !== "granted") return;
    if (ga4 && !sent.has(ga4)) {
      sent.add(ga4);
      sendGooglePageView(ga4);
    }
    if (meta && !sent.has(meta)) {
      sent.add(meta);
      sendMetaPageView(meta);
    }
  }, [consent, ga4, meta]);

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

  return (
    <aside aria-label="Tracking preferences" className="border-t bg-background px-4 py-3 text-sm text-foreground">
      {editing || consent === null ? (
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <p>Allow this store to measure visits with its analytics and advertising tools?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rounded border px-3 py-1.5" onClick={() => save("denied")}>Decline</button>
            <button type="button" className="rounded bg-primary px-3 py-1.5 text-primary-foreground" onClick={() => save("granted")}>Allow tracking</button>
          </div>
        </div>
      ) : (
        <button type="button" className="underline" onClick={() => setEditing(true)}>Tracking preferences</button>
      )}
    </aside>
  );
}

export default function MerchantPageTracking({ storeId, slug, config }: {
  storeId: string;
  slug: string;
  config?: TrackingIds | null;
}) {
  if (typeof window === "undefined") return null;
  const { hostname, pathname, search, hash } = window.location;
  const isStoreHome = hostname === slug + ".storvo.co" && pathname === "/";
  const isPreviewHome = hostname.endsWith(".vercel.app") &&
    import.meta.env.VITE_STORVO_TRACKING_PREVIEW_SLUG?.trim() === slug &&
    pathname === "/store/" + slug;
  if ((!isStoreHome && !isPreviewHome) || search || hash) return null;

  const ga4 = typeof config?.ga4MeasurementId === "string" && /^G-[A-Z0-9]{4,20}$/.test(config.ga4MeasurementId)
    ? config.ga4MeasurementId : "";
  const meta = typeof config?.metaPixelId === "string" && /^\d{5,25}$/.test(config.metaPixelId)
    ? config.metaPixelId : "";
  if (!ga4 && !meta) return null;

  return <TrackingPreferences key={JSON.stringify([storeId, ga4, meta])} storeId={storeId} ga4={ga4} meta={meta} />;
}
