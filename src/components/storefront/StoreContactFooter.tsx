import {
  AtSign,
  Clock3,
  Facebook,
  Ghost,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Music2,
  Phone,
  ShieldCheck,
  Youtube,
  ChevronDown,
} from "lucide-react";
import { Link } from "react-router-dom";
import storvoLogo from "@/assets/storvo-logo.png";
type BusinessModel =
  | "product"
  | "service"
  | "digital";
type StoreContactFooterProps = {
  storeName: string;
  businessModel?: BusinessModel;
  storeSlug: string;
  logoUrl?: string | null;
  brandColor: string;
  accentColor?: string;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  address?: string | null;
  serviceArea?: string | null;
  openingHours?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  tiktok?: string | null;
  linkedin?: string | null;
  x?: string | null;
  youtube?: string | null;
  snapchat?: string | null;
  isPro: boolean;
  showDeliveryPolicy?: boolean;
  showReturnsPolicy?: boolean;
  onWhatsApp?: () => void;
};
type SocialPlatform =
  | "instagram"
  | "facebook"
  | "tiktok"
  | "linkedin"
  | "x"
  | "youtube"
  | "snapchat";
type SocialItem = {
  platform: SocialPlatform;
  label: string;
  value: string;
  url: string;
  Icon: typeof Instagram;
};
const cleanValue = (
  value?: string | null,
) => {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return "";
  }
  return value
    .replace(/â€¦|Â…/g, "…")
    .replace(/â€™|Â’/g, "'")
    .replace(/â€œ|â€|Â“|Â”/g, '"')
    .replace(/â€“|Â–/g, "-")
    .replace(/â€”|Â—/g, "-")
    .replace(/â‚¦|Â₦/g, "₦")
    .replace(/\s+/g, " ")
    .trim();
};
const normalisePhoneLink = (
  phone: string,
) => phone.replace(/[^\d+]/g, "");
const normaliseWhatsAppLink = (
  phone: string,
) => phone.replace(/\D/g, "");
const isFullUrl = (
  value: string,
) => /^https?:\/\//i.test(value.trim());
const cleanSocialHandle = (
  value: string,
) =>
  value
    .trim()
    .replace(/^@/, "")
    .replace(/^\/+|\/+$/g, "");
export const createSocialUrl = (
  platform: SocialPlatform,
  rawValue: string,
) => {
  const value = rawValue.trim();
  if (!value) {
    return "";
  }
  if (isFullUrl(value)) {
    return value;
  }
  const withoutDomain = value
    .replace(
      /^(www\.)?(instagram\.com|facebook\.com|fb\.com|tiktok\.com|linkedin\.com|x\.com|twitter\.com|youtube\.com|youtu\.be|snapchat\.com)\//i,
      "",
    )
    .replace(/^@/, "")
    .replace(/^\/+|\/+$/g, "");
  switch (platform) {
    case "instagram":
      return `https://instagram.com/${withoutDomain}`;
    case "facebook":
      return `https://facebook.com/${withoutDomain}`;
    case "tiktok":
      return `https://tiktok.com/@${withoutDomain.replace(
        /^@/,
        "",
      )}`;
    case "linkedin":
      if (
        /^(company|in)\//i.test(
          withoutDomain,
        )
      ) {
        return `https://linkedin.com/${withoutDomain}`;
      }
      return `https://linkedin.com/in/${withoutDomain}`;
    case "x":
      return `https://x.com/${withoutDomain}`;
    case "youtube":
      if (
        /^(channel|c|user)\//i.test(
          withoutDomain,
        ) ||
        withoutDomain.startsWith("@")
      ) {
        return `https://youtube.com/${withoutDomain}`;
      }
      return `https://youtube.com/@${withoutDomain}`;
    case "snapchat":
      return `https://snapchat.com/add/${withoutDomain}`;
    default:
      return "";
  }
};
const displaySocialValue = (
  platform: SocialPlatform,
  value: string,
) => {
  if (isFullUrl(value)) {
    try {
      const parsed = new URL(value);
      const path = parsed.pathname
        .replace(/^\/+|\/+$/g, "");
      if (path) {
        const finalPart =
          path.split("/").filter(Boolean).pop() ||
          path;
        return platform === "linkedin"
          ? finalPart
          : `@${finalPart.replace(/^@/, "")}`;
      }
      return parsed.hostname.replace(
        /^www\./,
        "",
      );
    } catch {
      return value;
    }
  }
  const cleaned = cleanSocialHandle(
    value.replace(
      /^(www\.)?(instagram\.com|facebook\.com|fb\.com|tiktok\.com|linkedin\.com|x\.com|twitter\.com|youtube\.com|youtu\.be|snapchat\.com)\//i,
      "",
    ),
  );
  if (platform === "linkedin") {
    return cleaned
      .replace(/^(company|in)\//i, "")
      .replace(/^@/, "");
  }
  return `@${cleaned.replace(/^@/, "")}`;
};
const StoreContactFooter = ({
  storeName,
  storeSlug,
  businessModel = "product",
  logoUrl,
  brandColor,
  phone,
  whatsapp,
  email,
  address,
  serviceArea,
  openingHours,
  instagram,
  facebook,
  tiktok,
  linkedin,
  x,
  youtube,
  snapchat,
  isPro,
  showDeliveryPolicy = true,
  showReturnsPolicy = true,
  onWhatsApp,
}: StoreContactFooterProps) => {
  const safePhone = cleanValue(phone);
  const safeWhatsApp =
    cleanValue(whatsapp);
  const safeEmail =
    cleanValue(email);
  const safeAddress =
    cleanValue(address);
  const safeServiceArea =
    cleanValue(serviceArea);
  const safeOpeningHours =
    cleanValue(openingHours);
  const isService = businessModel === "service";
  const isRetail = businessModel === "product";
  const socialItems = (
    [
      {
        platform: "instagram",
        label: "Instagram",
        value: cleanValue(instagram),
        url: createSocialUrl(
          "instagram",
          cleanValue(instagram),
        ),
        Icon: Instagram,
      },
      {
        platform: "facebook",
        label: "Facebook",
        value: cleanValue(facebook),
        url: createSocialUrl(
          "facebook",
          cleanValue(facebook),
        ),
        Icon: Facebook,
      },
      {
        platform: "tiktok",
        label: "TikTok",
        value: cleanValue(tiktok),
        url: createSocialUrl(
          "tiktok",
          cleanValue(tiktok),
        ),
        Icon: Music2,
      },
      {
        platform: "linkedin",
        label: "LinkedIn",
        value: cleanValue(linkedin),
        url: createSocialUrl(
          "linkedin",
          cleanValue(linkedin),
        ),
        Icon: Linkedin,
      },
      {
        platform: "x",
        label: "X",
        value: cleanValue(x),
        url: createSocialUrl(
          "x",
          cleanValue(x),
        ),
        Icon: AtSign,
      },
      {
        platform: "youtube",
        label: "YouTube",
        value: cleanValue(youtube),
        url: createSocialUrl(
          "youtube",
          cleanValue(youtube),
        ),
        Icon: Youtube,
      },
      {
        platform: "snapchat",
        label: "Snapchat",
        value: cleanValue(snapchat),
        url: createSocialUrl(
          "snapchat",
          cleanValue(snapchat),
        ),
        Icon: Ghost,
      },
    ] satisfies SocialItem[]
  ).filter(
    (item) =>
      Boolean(item.value) &&
      Boolean(item.url),
  );
  const hasContactDetails = Boolean(
    safePhone ||
      safeWhatsApp ||
      safeEmail ||
      safeAddress ||
      safeServiceArea ||
      safeOpeningHours ||
      socialItems.length > 0,
  );
  const legalLinks = [
  {
    label: "Privacy Policy",
    path: `/store/${storeSlug}/privacy`,
    visible: true,
  },
  {
    label: "Terms and Conditions",
    path: `/store/${storeSlug}/terms`,
    visible: true,
  },
  {
    label:
      businessModel === "digital"
        ? "Refund Policy"
        : "Returns and Refunds",
    path: `/store/${storeSlug}/refunds`,
    visible:
      businessModel === "product" ||
      businessModel === "digital",
  },
  {
    label: "Delivery Policy",
    path: `/store/${storeSlug}/delivery`,
    visible:
      businessModel === "product",
  },
  {
    label: "Digital Access Policy",
    path: `/store/${storeSlug}/digital-access`,
    visible:
      businessModel === "digital",
  },
  {
    label: "Cancellation Policy",
    path: `/store/${storeSlug}/cancellations`,
    visible:
      businessModel === "service",
  },
  {
    label: "Cookie Policy",
    path: `/store/${storeSlug}/cookies`,
    visible: true,
  },
].filter((item) => item.visible);
    return (
    <>
      {hasContactDetails && <section id="store-contact" className="scroll-mt-32 rounded-2xl px-5 py-6 sm:px-8" style={{backgroundColor: brandColor + "0D", border: `1px solid ${brandColor}25`}}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><h2 className="text-xl font-semibold" style={{color: brandColor}}>{isService ? "Contact us" : "Here to help"}</h2><p className="mt-1 text-sm text-muted-foreground">Get in touch with {storeName}.</p></div>
          <div className="flex flex-wrap gap-2">
            {safeWhatsApp && <a href={`https://wa.me/${normaliseWhatsAppLink(safeWhatsApp)}`} target="_blank" rel="noopener noreferrer" onClick={onWhatsApp ? (event) => { event.preventDefault(); onWhatsApp(); } : undefined} className="inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white" style={{backgroundColor:brandColor}}><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
            {safeEmail && <a href={`mailto:${safeEmail}`} className="inline-flex min-h-10 items-center gap-2 rounded-full border bg-white px-4 text-sm font-semibold" style={{color: brandColor}}><Mail className="h-4 w-4" /> Email</a>}
            {safePhone && <a href={`tel:${normalisePhoneLink(safePhone)}`} className="inline-flex min-h-10 items-center gap-2 rounded-full border bg-white px-4 text-sm font-semibold" style={{color:brandColor}}><Phone className="h-4 w-4" /> Call</a>}
          </div>
        </div>
        {socialItems.length > 0 && <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider" style={{color:brandColor}}>Follow us</span>
          {socialItems.map(({platform, label, url, Icon}) => <a key={platform} href={url} target="_blank" rel="noopener noreferrer" title={label} aria-label={`Follow ${storeName} on ${label}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-white transition hover:opacity-75" style={{color:brandColor}}><Icon className="h-5 w-5" /></a>)}
        </div>}
        {(safeAddress || safeOpeningHours || safeServiceArea) && <details className="mt-4 border-t pt-3">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold" style={{color:brandColor}}>{isService ? "Business information" : "Store information"} <ChevronDown className="h-4 w-4" /></summary>
          <div className="mt-3 space-y-2 text-sm text-muted-foreground">
            {safeAddress && <p className="flex gap-2"><MapPin className="h-4 w-4 shrink-0" />{safeAddress}</p>}
            {safeOpeningHours && <p className="flex gap-2"><Clock3 className="h-4 w-4 shrink-0" />{safeOpeningHours}</p>}
            {safeServiceArea && <p>{safeServiceArea}</p>}
          </div>
        </details>}
      </section>}
            <footer className="overflow-hidden rounded-t-3xl border border-border/60 bg-card">
        <div className={isRetail ? "mx-auto max-w-7xl px-4 py-6 sm:px-8" : "mx-auto max-w-7xl px-6 py-10 sm:px-8"}>
          <div className="grid gap-8 md:grid-cols-[1fr_1.4fr]">
            <div>
              <div className="flex items-center gap-3">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={`${storeName} logo`}
                    className="h-11 w-11 rounded-xl object-contain"
                  />
                ) : (
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-lg font-black text-white"
                    style={{
                      backgroundColor:
                        brandColor,
                    }}
                  >
                    {storeName
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="font-display text-lg font-black text-foreground">
                    {storeName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isRetail ? "Online store" : "Powered commerce and business website"}
                  </p>
                </div>
              </div>
              {!isService && !isRetail && <div className="mt-5 flex items-center gap-2 text-sm text-muted-foreground">
                <ShieldCheck
                  className="h-4 w-4"
                  style={{
                    color: brandColor,
                  }}
                />
                Securely hosted on Storvo
              </div>}
            </div>
            <div>
              {isRetail ? <details className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-wider" style={{color:brandColor}}>Policies & information <ChevronDown className="h-4 w-4" /></summary>
                <nav className="mt-4 grid grid-cols-2 gap-3">
                  {legalLinks.map(item => <Link key={item.path} to={item.path} className="text-sm text-muted-foreground hover:text-foreground">{item.label}</Link>)}
                </nav>
              </details> : <><p className="text-xs font-black uppercase tracking-[0.18em] text-muted-foreground">
                Policies and information
              </p>
              <nav className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
                {legalLinks.map(
                  (item) => (
                    <Link
                      key={
                        item.path
                      }
                      to={
                        item.path
                      }
                      className="text-sm font-semibold text-muted-foreground transition hover:text-foreground"
                    >
                      {item.label}
                    </Link>
                  ),
                )}
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById(
                        "store-contact",
                      )
                      ?.scrollIntoView({
                        behavior:
                          "smooth",
                        block:
                          "start",
                      });
                  }}
                  className="text-left text-sm font-semibold text-muted-foreground transition hover:text-foreground"
                >
                  Contact
                </button>
              </nav></>}
            </div>
          </div>
          <div className="mt-9 flex flex-col gap-4 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              ©{" "}
              {new Date().getFullYear()}{" "}
              {storeName}. All rights reserved.
            </p>
            {!isPro && (
              <a
                href="https://app.storvo.co"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 font-semibold text-foreground"
              >
                <img
                  src={storvoLogo}
                  alt="Storvo"
                  className="h-5 w-auto"
                />
                Powered by Storvo
              </a>
            )}
          </div>
        </div>
      </footer>
    </>
  );
};
export default StoreContactFooter;
