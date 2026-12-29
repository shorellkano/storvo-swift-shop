import { readGroupBusinesses } from "@/components/storefront/BusinessDirectory";
import { generateStorefrontContent } from "@/storefront/storefrontContentGenerator";
import ServiceEnquiryModal from "@/components/storefront/ServiceEnquiryModal";
import PersonalWebsite from "@/components/storefront/PersonalWebsite";
import { useEffect, useState } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
const db = supabase as any;
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ShoppingCart,
  MessageCircle,
  Share2,
  Store,
  X,
  Check,
  ArrowLeft,
  HandshakeIcon,
  Copy,
  Zap,
  Search,
  BadgeCheck,
  LockKeyhole,
  Truck,
  Play,
} from "lucide-react";import ProductImageCarousel from "@/components/product/ProductImageCarousel";
import VerifiedBadge from "@/components/VerifiedBadge";
import { toast } from "sonner";
import StoreContactFooter from "@/components/storefront/StoreContactFooter";
import ShareSheet from "@/components/dashboard/ShareSheet";
import CartDrawer from "@/components/storefront/CartDrawer";
import ServiceWebsite from "@/components/storefront/ServiceWebsite";
import StoreHero from "@/components/storefront/StoreHero";
import PhysicalStoreHero from "@/components/storefront/PhysicalStoreHero";
import { extractRetailPalette, buttonColor, safeHex, retailTheme, type RetailPalette } from "@/components/storefront/retailBrand";
import { useCart } from "@/hooks/useCart";

const SOCIAL_DOMAINS: Record<string, string> = {
  "instagram.com": "Instagram",
  "tiktok.com": "TikTok",
  "facebook.com": "Facebook",
  "snapchat.com": "Snapchat",
  "wa.me": "WhatsApp",
  "t.co": "Twitter / X",
  "twitter.com": "Twitter / X",
  "x.com": "X (Twitter)",
  "telegram.org": "Telegram",
  "pinterest.com": "Pinterest",
  "youtube.com": "YouTube",
};

const REF_MAP: Record<string, string> = {
  instagram: "Instagram", ig: "Instagram", insta: "Instagram",
  tiktok: "TikTok", tt: "TikTok",
  facebook: "Facebook", fb: "Facebook",
  whatsapp: "WhatsApp", wa: "WhatsApp",
  twitter: "Twitter / X", tw: "Twitter / X", x: "X (Twitter)",
  snapchat: "Snapchat", snap: "Snapchat",
  telegram: "Telegram", tg: "Telegram",
};

const readTrafficSource = (): string => {
  const params = new URLSearchParams(window.location.search);
  const source = (params.get("utm_source") || "").trim().toLowerCase();
  if (source) {
    return REF_MAP[source] || (["email", "newsletter", "e-mail", "google", "google ads", "youtube", "pinterest"].includes(source) ? source : "other");
  }

  const ref = (params.get("ref") || "").trim().toLowerCase();
  if (REF_MAP[ref]) return REF_MAP[ref];

  try {
    const url = new URL(document.referrer);
    const host = url.hostname.toLowerCase();
    if (host === window.location.hostname) return "direct";
    const socialDomain = Object.keys(SOCIAL_DOMAINS).find((domain) => host === domain || host.endsWith("." + domain));
    if (socialDomain) return SOCIAL_DOMAINS[socialDomain];
    if (host === "whatsapp.com" || host.endsWith(".whatsapp.com")) return "WhatsApp";
    if (host === "google.com" || host.endsWith(".google.com")) return "Google";
    return "other";
  } catch {
    return "direct";
  }
};

const detectSocialSource = (): string | null => {
  const ref = document.referrer;
  for (const domain of Object.keys(SOCIAL_DOMAINS)) {
    if (ref.includes(domain)) return SOCIAL_DOMAINS[domain];
  }
  const params = new URLSearchParams(window.location.search);
  const refParam = (params.get("ref") || params.get("utm_source") || "").toLowerCase();
  if (refParam && REF_MAP[refParam]) return REF_MAP[refParam];
  return null;
};


type ServiceItem = {
  title: string;
  description: string;
  imageUrl?: string;
};

type ProcessStep = {
  title: string;
  description: string;
};

type GalleryItem = {
  title: string;
  description: string;
  imageUrl: string;
  date?: string;
  location?: string;
};

type UpcomingEvent = {
  title: string;
  description: string;
  date: string;
  location?: string;
};

const asObject = (value: unknown): Record<string, any> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};

const firstString = (...values: unknown[]) => {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
};

const cleanDisplayText = (value: unknown) =>
  String(value || "")
    .replace(/â€¦|Â…/g, "…")
    .replace(/â€™|Â’/g, "'")
    .replace(/â€œ|â€|Â“|Â”/g, '"')
    .replace(/â€“|Â–/g, "-")
    .replace(/â€”|Â—/g, "-")
    .replace(/â‚¦|Â₦/g, "₦")
    .replace(/\s+/g, " ")
    .trim();

const normaliseServiceItems = (value: unknown): ServiceItem[] =>
  Array.isArray(value)
    ? value
        .map((item: any) => ({
          title: cleanDisplayText(item?.title),
          description: cleanDisplayText(item?.description),
        }))
        .filter((item) => item.title)
        .slice(0, 8)
    : [];

const normaliseProcessSteps = (value: unknown): ProcessStep[] =>
  Array.isArray(value)
    ? value
        .map((item: any) => ({
          title: cleanDisplayText(item?.title),
          description: cleanDisplayText(item?.description),
        }))
        .filter((item) => item.title)
        .slice(0, 4)
    : [];

const normaliseStrings = (value: unknown, limit = 8): string[] =>
  Array.isArray(value)
    ? value
        .map((item) => cleanDisplayText(item))
        .filter(Boolean)
        .slice(0, limit)
    : [];

const normaliseGalleryItems = (value: unknown): GalleryItem[] =>
  Array.isArray(value)
    ? value
        .map((item: any) => ({
          title: cleanDisplayText(item?.title),
          description: cleanDisplayText(item?.description),
          imageUrl: firstString(item?.imageUrl, item?.image_url),
          date: firstString(item?.date) || undefined,
          location: cleanDisplayText(item?.location) || undefined,
        }))
        .filter((item) => item.title && item.imageUrl)
        .slice(0, 30)
    : [];

const normaliseUpcomingEvents = (value: unknown): UpcomingEvent[] =>
  Array.isArray(value)
    ? value
        .map((item: any) => ({
          title: cleanDisplayText(item?.title),
          description: cleanDisplayText(item?.description),
          date: firstString(item?.date),
          location: cleanDisplayText(item?.location) || undefined,
        }))
        .filter((item) => item.title && item.date)
        .slice(0, 8)
    : [];

const resolveBusinessModel = (store: any): "product" | "service" | "digital" => {
  const config = asObject(store?.storefront_config);
  const homepage = asObject(config.homepage);
  const storefront = asObject(config.storefront);

  const configured = [
    config.businessModel,
    config.business_model,
    config.storefrontType,
    homepage.storefrontType,
    storefront.type,
    storefront.mode,
    config.fulfilmentType,
  ].find(value => ["service", "product", "digital"].includes(value));

  if (configured === "service") return "service";
  if (configured === "digital") return "digital";
  return "product";
};

const resolveServiceContent = (store: any) => {
  const config = asObject(store?.storefront_config);
  const generated = asObject(config.generatedContent);
  const homepage = asObject(config.homepage);
  const founder = asObject(homepage.founder);
  const branding = asObject(config.branding);
  const brand = asObject(config.brand);

  const convertedProduct = resolveBusinessModel(store) === "service" &&
    /^featured products$/i.test(firstString(generated.featuredLabel));
  const isGroup = config.groupWebsite ?? config.category === "business-group";
  const catering = !isGroup && (config.category === "event-catering" ||
    /\b(bbq|barbecue|grill(?:s|ing|ed)?|catering|asun|small chops)\b/i.test(
      [config.offering, homepage.heroHeadline, homepage.heroDescription, store?.description].join(" "),
    ));
  const serviceDefaults = convertedProduct ? generateStorefrontContent({
    businessName: firstString(store?.name),
    businessModel: "service",
    category: catering ? "event-catering" : "professional-services-neutral",
    offering: firstString(config.offering),
    targetAudience: firstString(config.targetAudience),
    uniqueSellingPoint: firstString(config.uniqueSellingPoint),
    serviceArea: firstString(homepage.serviceArea, config.serviceArea),
  }) : undefined;

  const services = normaliseServiceItems(
    homepage.services ?? generated.services,
  );
  const trustPoints = normaliseStrings(
    homepage.trustPoints ?? generated.trustPoints,
    4,
  );
  const processSteps = normaliseProcessSteps(
    homepage.processSteps ?? generated.processSteps,
  );
  const reasons = normaliseStrings(
    homepage.reasons ?? generated.reasons,
    5,
  );

  const galleryItems = normaliseGalleryItems(homepage.galleryItems);
  const upcomingEvents = normaliseUpcomingEvents(homepage.upcomingEvents);

  return {
    headline: firstString(
      homepage.heroHeadline,
      generated.headline,
      store?.name,
    ),
    introduction: firstString(
      homepage.heroDescription,
      generated.introduction,
      generated.shortDescription,
      store?.description,
    ),
    aboutTitle: firstString(
      homepage.aboutTitle,
      generated.aboutTitle,
      `About ${store?.name || "the business"}`,
    ),
    aboutText: firstString(
      homepage.aboutText,
      generated.aboutText,
      store?.description,
    ),
    serviceArea: typeof homepage.serviceArea === "string" ? homepage.serviceArea.trim() : firstString(config.serviceArea),
    primaryCta: firstString(
      homepage.primaryCta,
      config.primaryAction,
      "View services",
    ),
    secondaryCta: firstString(
      homepage.secondaryCta,
      config.secondaryAction,
      "Make an enquiry",
    ),
    enquiryButtonText: firstString(
      homepage.enquiryButtonText,
      "Make an enquiry",
    ),
    services,
    trustPoints: serviceDefaults && trustPoints.length > 0 && trustPoints.every((point) => /^(Quality products|Direct support|Secure checkout|Reliable ordering)$/i.test(point))
      ? serviceDefaults.trustPoints : trustPoints,
    processSteps: serviceDefaults && processSteps.length > 0 && processSteps.every((step) => /^(Browse the collection|Place your order|Receive your order)$/i.test(step.title))
      ? catering ? [
        { title: "Tell us about your event", description: "Share your date, venue and guest count." },
        { title: "Choose your menu", description: "Discuss your preferred grills, sides and serving options." },
        { title: "Review your quote", description: "Confirm the menu and arrangements with the catering team." },
      ] : serviceDefaults.processSteps : processSteps,
    catering,
    showTrustInformation: (homepage.showTrustStrip ?? asObject(config.storefront).showTrustStrip) !== false,
    showServices: homepage.showFeaturedSection !== false,
    reasons: catering && (!reasons.length || reasons.every((reason) => /^(Easy online ordering|Clear product information|Secure checkout|Direct customer support|Professional service|Clear communication|Reliable delivery|Support built around your needs)$/i.test(reason)))
      ? ["Outdoor BBQ and live grilling", "Menus tailored to your occasion", "Portions planned around your guest count", "Quotes based on your event details"]
      : serviceDefaults && reasons.length > 0 && reasons.every((reason) => /^(Easy online ordering|Clear product information|Secure checkout|Direct customer support)$/i.test(reason))
      ? serviceDefaults.reasons : reasons,
    galleryItems:
      homepage.showGallery === false ? [] : galleryItems,
    upcomingEvents:
      homepage.showUpcomingEvents === false ? [] : upcomingEvents,
    brandColor: firstString(
      homepage.primaryColor,
      branding.primaryColor,
      brand.primaryColor,
      config.primaryColor,
      store?.brand_color,
      "#4F46E5",
    ),
    accentColor: firstString(
      homepage.accentColor,
      branding.accentColor,
      brand.accentColor,
      config.accentColor,
      "#7C3AED",
    ),
    founderEnabled: Boolean(
      founder.enabled ??
        homepage.founderEnabled ??
        config.founderEnabled ??
        false,
    ),
    founderSectionTitle: firstString(
      founder.sectionLabel,
      founder.sectionTitle,
      homepage.founderSectionTitle,
      "Meet the founder",
    ),
    founderName: firstString(founder.name, homepage.founderName),
    founderRole: firstString(founder.role, homepage.founderRole),
    founderPhotoUrl: firstString(
      founder.photoUrl,
      founder.imageUrl,
      homepage.founderPhotoUrl,
      homepage.founderImageUrl,
    ) || null,
    founderBio: firstString(founder.biography, founder.bio, homepage.founderBio),
    founderQuote: firstString(founder.quote, homepage.founderQuote),
    founderProfileUrl: firstString(
      founder.profileUrl,
      homepage.founderProfileUrl,
    ),
    founderButtonText: firstString(
      founder.buttonText,
      homepage.founderButtonText,
      "Learn more",
    ),
    heroEyebrow: firstString(
      /^featured products$/i.test(firstString(homepage.heroEyebrow)) && serviceDefaults
        ? serviceDefaults.featuredLabel : homepage.heroEyebrow,
      serviceDefaults?.featuredLabel,
      generated.featuredLabel,
      "Professional services",
    ),
    aboutHighlightHeading: firstString(
      homepage.aboutHighlightHeading,
      "Thoughtful service from enquiry to delivery.",
    ),
    servicesHeading: firstString(homepage.sectionTitle, generated.sectionTitle, "Featured services"),
    servicesIntroduction: firstString(
      /^Browse available products and find what suits you\.?$/i.test(firstString(homepage.servicesIntroduction)) && serviceDefaults
        ? serviceDefaults.sectionSubtitle : homepage.servicesIntroduction,
      serviceDefaults?.sectionSubtitle,
      generated.sectionSubtitle,
      "Explore the main ways the business can support you.",
    ),
    whyChooseHeading: firstString(
      catering && /^Professional service, clearly delivered\.?$/i.test(firstString(homepage.whyChooseHeading))
        ? undefined : homepage.whyChooseHeading,
      catering ? "Outdoor grills and catering for your occasion" : "Professional service, clearly delivered.",
    ),
  };
};

const Storefront = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [store, setStore] = useState<any>(null);
  const [logoPalette, setLogoPalette] = useState<{ url: string; palette: RetailPalette } | null>(null);
  useEffect(() => {
    let active = true;
    const url = store?.logo_url;
    if (url && resolveBusinessModel(store) === "product" && store?.storefront_config?.branding?.retailColorMode !== "manual") {
      void extractRetailPalette(url).then(palette => { if (active && palette) setLogoPalette({ url, palette }); });
    }
    return () => { active = false; };
  }, [store?.logo_url, store?.storefront_config?.branding?.retailColorMode, store?.id]);
  const [products, setProducts] = useState<any[]>([]);
  const [shopCollections,setShopCollections]=useState<any[]>([]);
  const [serviceRecords, setServiceRecords] = useState<ServiceItem[]>([]);
  const [showContactEnquiry, setShowContactEnquiry] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const { cart, addToCart: hookAddToCart, updateQuantity, removeFromCart, cartCount, cartTotal } = useCart(slug);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [isOwner, setIsOwner] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [shareTarget, setShareTarget] = useState<{ url: string; title: string; text?: string } | null>(null);
  const [isSocialMode, setIsSocialMode] = useState(false);
  const [socialSource, setSocialSource] = useState<string | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<any[]>([]);
  const [selectedGalleryItem, setSelectedGalleryItem] = useState<GalleryItem | null>(null);
  useEffect(() => {
    if (!selectedGalleryItem) return;
    const close = (event: KeyboardEvent) => {if(event.key==="Escape") setSelectedGalleryItem(null);};
    window.addEventListener("keydown",close);
    return ()=>window.removeEventListener("keydown",close);
  }, [selectedGalleryItem]);
const [searchQuery, setSearchQuery] = useState("");
const [activeCategory, setActiveCategory] = useState("All");
  // Make Offer state
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerSubmitting, setOfferSubmitting] = useState(false);
  const [offerSent, setOfferSent] = useState(false);
  const [offerForm, setOfferForm] = useState({ buyerName: "", buyerPhone: "", offeredPrice: "", message: "" });

  useEffect(() => {
    const source = detectSocialSource();
    if (source) { setIsSocialMode(true); setSocialSource(source); }
  }, []);

  useEffect(() => {
    const fetchStore = async () => {
      const { data: storeData } = await supabase
        .from("stores")
        .select("*")
        .eq("slug", slug)
        .eq("is_active", true)
        .single();

      if (!storeData) { setLoading(false); return; }
      setStore(storeData);

      const businessModel = resolveBusinessModel(storeData);
      const serviceStore = businessModel === "service";
      const digitalStore = businessModel === "digital";

      const personalLayout = asObject(storeData.storefront_config).personalLayout;
      const personalSite = personalLayout === "personal-brand" || personalLayout === "portfolio";
      document.title = `${storeData.name} | ${
        personalSite ? (personalLayout === "portfolio" ? "Portfolio" : "Personal Website") : serviceStore ? "Services" : digitalStore ? "Digital products" : "Shop"
      } on Storvo`;
      const setMeta = (property: string, content: string) => {
        let el = document.querySelector(`meta[property="${property}"]`) || document.querySelector(`meta[name="${property}"]`);
        if (!el) {
          el = document.createElement("meta");
          if (property.startsWith("og:")) el.setAttribute("property", property);
          else el.setAttribute("name", property);
          document.head.appendChild(el);
        }
        el.setAttribute("content", content);
      };
      setMeta("og:title", document.title);
      setMeta("og:description", storeData.description || `${personalSite ? "Learn more about" : serviceStore ? "Explore services from" : "Shop"} ${storeData.name} on Storvo`);
      if (storeData.logo_url) setMeta("og:image", storeData.logo_url);
      setMeta("og:url", window.location.href);
      setMeta("og:type", "website");

      const { data: { user } } = await supabase.auth.getUser();
      if (user && user.id === storeData.user_id) setIsOwner(true);
if (!user || user.id !== storeData.user_id) {
  const visitKey = `storvo-store-view-${storeData.id}`;

  const alreadyTracked =
    sessionStorage.getItem(visitKey);

  if (!alreadyTracked) {
    try {
      const { error: viewError } = await db
        .from("store_views")
        .insert({
          store_id: storeData.id,
          source: readTrafficSource(),
          path: window.location.pathname,
        });

      if (!viewError) {
        sessionStorage.setItem(
          visitKey,
          "1",
        );
      }
    } catch {
      // Visitor tracking must never break the storefront.
    }
  }
}
     const { data: proStatus, error: proStatusError } = await db.rpc(
  "storefront_is_pro",
  {
    p_store_slug: storeData.slug,
  }
);

if (proStatusError) {
  console.error("Could not verify storefront plan:", proStatusError);
}

setIsPro(proStatus === true);
      if (serviceStore) {
  const {
    data: serviceRows,
    error: serviceError,
 } = await db
  .from("services")
    .select(
      "id,name,short_description,description,display_order,is_active,service_images(image_url,display_order)",
    )
    .eq(
      "store_id",
      storeData.id,
    )
    .eq(
      "is_active",
      true,
    )
    .order(
      "display_order",
      {
        ascending: true,
      },
    )
    .order(
      "created_at",
      {
        ascending: true,
      },
    );

  if (serviceError) {
    console.error(
      "Could not load storefront services:",
      serviceError,
    );
  }

  const liveServices =
    (serviceRows || []).map(
      (service: any) => ({
        imageUrl: Array.isArray(service.service_images)
          ? firstString(...service.service_images.slice().sort(
              (a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0),
            ).map((image: any) => image.image_url))
          : undefined,
        title:
          cleanDisplayText(
            service.name,
          ),

        description:
          cleanDisplayText(
            service.short_description ||
              service.description,
          ),
      }),
    );

  setServiceRecords(
    liveServices,
  );

  setProducts([]);
  setShopCollections([]);
  setLoading(false);

  return;
}

      const { data: prods } = await supabase
        .from("products")
        .select("*, product_images(*), product_videos(*)")
        .eq("store_id", storeData.id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      const productList = prods || [];
      setProducts(productList);
      if(!digitalStore){
        const {data:collectionRows,error:collectionError}=await db.from("collections").select("id,name,slug,description,cover_image_url,display_order,collection_products(product_id,display_order)").eq("store_id",storeData.id).eq("is_active",true).order("display_order").order("name");
        if(!collectionError){const byId=new Map(productList.map((p:any)=>[p.id,p]));setShopCollections((collectionRows||[]).map((c:any)=>{const items=(c.collection_products||[]).slice().sort((a:any,b:any)=>a.display_order-b.display_order).map((r:any)=>byId.get(r.product_id)).filter(Boolean);const first=items[0] as any;return {...c,count:items.length,image:c.cover_image_url||first?.product_images?.slice().sort((a:any,b:any)=>a.display_order-b.display_order)[0]?.image_url};}).filter((c:any)=>c.count>0));}else setShopCollections([]);
      }else setShopCollections([]);
      setLoading(false);

      const productSlug = new URLSearchParams(window.location.search).get("product");
      if (productSlug) {
        const target = productList.find((p: any) => p.slug === productSlug);
        if (target) {
          if (target.has_variants && target.slug) { navigate(`/store/${slug}/p/${target.slug}`); return; }
          setSelectedProduct(target);
          trackProductView(target.id, storeData.id);
        }
      }
    };

    fetchStore();
  }, [slug]);

  const trackProductView = async (productId: string, storeId: string) => {
    try {
      await db
  .from("product_views")
  .insert({ product_id: productId, store_id: storeId });
    } catch {
      // View tracking never breaks storefront
    }
  };

  const openProduct = (product: any, storeId: string) => {
    if (product.has_variants && product.slug) { navigate(`/store/${slug}/p/${product.slug}`); return; }
    setSelectedProduct(product);
    setRelatedProducts([]);
    setOfferSent(false);
    setOfferForm({ buyerName: "", buyerPhone: "", offeredPrice: "", message: "" });
    trackProductView(product.id, storeId);

    // Fetch related products
    db
  .from("product_related")
      .select("related_product_id, display_order, products:related_product_id(id, name, price, product_images(image_url, display_order))")
      .eq("product_id", product.id)
      .order("display_order")
      .then(({ data }) => {
        const items = (data || []).map((r: any) => r.products).filter(Boolean);
        setRelatedProducts(items);
      });

    // Update OG tags for product sharing
    const setMeta = (property: string, content: string) => {
      let el = document.querySelector(`meta[property="${property}"]`);
      if (!el) { el = document.createElement("meta"); el.setAttribute("property", property); document.head.appendChild(el); }
      el.setAttribute("content", content);
    };
    const mainImg = product.product_images?.[0]?.image_url;
    if (mainImg) setMeta("og:image", mainImg);
    setMeta("og:title", `${product.name} - ${formatCurrency(Number(product.price))} | ${store?.name}`);
    setMeta("og:description", product.description || `Buy ${product.name} from ${store?.name} on Storvo`);
  };

  const addToCart = (product: any) => {
    if (product.has_variants) { if(product.slug) navigate(`/store/${slug}/p/${product.slug}`); return; }
    hookAddToCart(product);
    const id = product.id;
    setAddedIds((prev) => ({ ...prev, [id]: true }));
    setTimeout(() => setAddedIds((prev) => { const next = { ...prev }; delete next[id]; return next; }), 2000);
    toast.success("Added to cart!");
  };

  const advancedDelivery=store?.storefront_config?.fulfilment?.mode==="advanced"&&store?.storefront_config?.fulfilment?.checkoutEnabled===true&&cart.some(i=>i.product.product_type!=="digital");
  const deliveryFee = advancedDelivery ? 0 : store?.delivery_fee ? Number(store.delivery_fee) : 0;
  const orderTotal = cartTotal + deliveryFee;

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(amount);

  const productShareUrl = (product: any) =>
    product.slug
      ? `${window.location.origin}/store/${slug}/p/${product.slug}`
      : `${window.location.origin}/store/${slug}`;

  const shareProduct = (product: any) => {
    const url = productShareUrl(product);
    const text = `Check out ${product.name} - ${formatCurrency(Number(product.price))}`;
    setShareTarget({ url, title: product.name, text });
  };

  const openWhatsApp = (product: any) => {
    if (store.whatsapp_number) {
      window.open(`https://wa.me/${store.whatsapp_number}?text=Hi, I'm interested in ${product.name} (${formatCurrency(Number(product.price))}) ${productShareUrl(product)}`, "_blank");
    } else {
      toast.error("Seller hasn't added a WhatsApp number yet");
    }
  };

  const copyLink = (product: any) => {
    navigator.clipboard.writeText(productShareUrl(product)).then(() => toast.success("Link copied!"));
  };

  const submitOffer = async () => {
    if (!selectedProduct || !store) return;
    if (!offerForm.buyerName || !offerForm.buyerPhone || !offerForm.offeredPrice) {
      toast.error("Please fill in your name, phone number, and offer amount");
      return;
    }
    setOfferSubmitting(true);
    try {
      const { error } = await db.from("price_offers").insert({
        product_id: selectedProduct.id,
        store_id: store.id,
        buyer_name: offerForm.buyerName,
        buyer_phone: offerForm.buyerPhone,
        offered_price: parseFloat(offerForm.offeredPrice),
        message: offerForm.message || null,
      } as any);
      if (error) throw error;
      setOfferSent(true);
      toast.success("Offer sent to seller!");
    } catch (err: any) {
      toast.error(err.message || "Failed to send offer");
    } finally {
      setOfferSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
        <Store className="mb-4 h-16 w-16 text-muted-foreground" />
        <h1 className="font-display text-2xl font-bold text-foreground">Store not found</h1>
        <p className="mt-2 text-muted-foreground">This store doesn't exist or has been deactivated.</p>
        <Link to="/"><Button variant="hero" className="mt-6">Go to Storvo</Button></Link>
      </div>
    );
  }

  const businessModel = resolveBusinessModel(store);
  const isServiceStore = businessModel === "service";
  const isDigitalStore = businessModel === "digital";
  const serviceContent = resolveServiceContent(store);
  const publicContact = asObject(store.storefront_config?.publicContact);
  const publicPhone = typeof publicContact.phone === "string" ? publicContact.phone.trim() : firstString(store.business_phone, store.phone_number);
  const publicEmail = typeof publicContact.email === "string" ? publicContact.email.trim() : firstString(store.business_email);
  const publicAddress = typeof publicContact.address === "string" ? publicContact.address.trim() : firstString(store.business_address);
  const publicHours = typeof publicContact.openingHours === "string" ? publicContact.openingHours.trim() : firstString(store.opening_hours, store.storefront_config?.homepage?.openingHours);
  const physical = businessModel === "product";
  const autoPalette = physical && store.storefront_config?.branding?.retailColorMode !== "manual" && logoPalette?.url === store.logo_url ? logoPalette?.palette : undefined;
  const isUpbeatzDigital = isDigitalStore && slug === "upbeatz-marcom-digital";
  const digitalPrimary = firstString(store.storefront_config?.homepage?.primaryColor, store.storefront_config?.branding?.primaryColor, store.brand_color);
  const digitalAccent = firstString(store.storefront_config?.homepage?.accentColor, store.storefront_config?.branding?.accentColor, store.storefront_config?.accentColor);
  const brandColor = physical
    ? buttonColor(autoPalette?.primaryColor || safeHex(store.brand_color, serviceContent.brandColor))
    : isDigitalStore ? safeHex(digitalPrimary, isUpbeatzDigital ? "#481B30" : "#312044")
    : store.brand_color || serviceContent.brandColor || "#6366F1";
  const accentColor = physical
    ? safeHex(autoPalette?.accentColor || store.storefront_config?.branding?.accentColor, brandColor)
    : isDigitalStore ? safeHex(digitalAccent, isUpbeatzDigital ? "#BE966C" : "#D9B888")
    : serviceContent.accentColor || brandColor;
  const digitalCtaTextColor = buttonColor(accentColor) === accentColor.toLowerCase()
    ? "#ffffff"
    : accentColor.toLowerCase() === "#be966c" ? "#481B30" : "#141414";

  const openBusinessWhatsApp = (message?: string) => {
    const phone = String(store.whatsapp_number || "").replace(/\D/g, "");
    if (!phone) {
      toast.error("This business has not added a WhatsApp number yet");
      return;
    }

    const text =
      message ||
      `Hello ${store.name}, I would like to make an enquiry.`;

    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const isEnquiryAction = (label: string) => /\b(?:quotes?|quotations?|enquir(?:y|ies|e)|inquir(?:y|ies|e))\b/i.test(label);
  const contactEnquiry = showContactEnquiry && slug && (
    <ServiceEnquiryModal
      open
      storeSlug={slug}
      serviceTitle=""
      storeName={store.name}
      brandColor={brandColor}
      onClose={() => setShowContactEnquiry(false)}
      onWhatsApp={store.whatsapp_number ? () => openBusinessWhatsApp(
        `Hello ${store.name}, I would like to request a quote. Could we discuss the details?`,
      ) : undefined}
    />
  );
  const personalLayout = store.storefront_config?.personalLayout;
  const groupWebsite = isServiceStore && (store.storefront_config?.groupWebsite ?? store.storefront_config?.category === "business-group");
  const groupBusinesses = groupWebsite ? readGroupBusinesses(store.storefront_config?.groupBusinesses) : [];
  const hasGroupBusinesses = groupBusinesses.some((entry) => entry.visible && entry.name);
  const savedBackground = store.storefront_config?.websiteBackground;
  const websiteBackground = typeof savedBackground === "string" && /^#[0-9a-f]{6}$/i.test(savedBackground) ? savedBackground : undefined;
  if (isServiceStore || personalLayout === "portfolio" || personalLayout === "personal-brand") {
    return (
      <div className="min-h-screen bg-background" style={{ backgroundColor: websiteBackground }}>
        {contactEnquiry}
        {isOwner && (
          <div className="sticky top-0 z-50 border-b border-border/60 bg-card/95 backdrop-blur-xl">
            <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="inline-flex items-center gap-2 text-sm font-bold text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Dashboard
              </button>

              <button
                type="button"
                onClick={() => navigate("/dashboard/settings")}
                className="rounded-lg px-3 py-2 text-sm font-bold text-white"
                style={{ backgroundColor: brandColor }}
              >
                Edit website
              </button>
            </div>
          </div>
        )}

        <main className={personalLayout === "portfolio" || personalLayout === "personal-brand" ? undefined : "mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8"}>
          {personalLayout === "portfolio" || personalLayout === "personal-brand" ? (
            <PersonalWebsite layout={personalLayout} name={(serviceContent.founderEnabled && serviceContent.founderName) || store.name}
              socials={{
                instagram: firstString(store.instagram_handle, store.storefront_config?.identity?.instagram),
                facebook: firstString(store.storefront_config?.identity?.facebook, store.storefront_config?.homepage?.facebook, store.facebook_handle),
                tiktok: firstString(store.storefront_config?.identity?.tiktok, store.storefront_config?.homepage?.tiktok, store.tiktok_handle),
                linkedin: firstString(store.storefront_config?.identity?.linkedin, store.storefront_config?.homepage?.linkedin, store.linkedin_handle),
                x: firstString(store.storefront_config?.identity?.x, store.storefront_config?.homepage?.x, store.x_handle, store.twitter_handle),
                youtube: firstString(store.storefront_config?.identity?.youtube, store.storefront_config?.homepage?.youtube, store.youtube_handle),
                snapchat: firstString(store.storefront_config?.identity?.snapchat, store.storefront_config?.homepage?.snapchat, store.snapchat_handle),
              }}
              logo={store.logo_url}
              aboutPage={new URLSearchParams(location.search).get("page") === "about"}
              aboutText={firstString(store.storefront_config?.personalAbout)}
              milestones={Array.isArray(store.storefront_config?.personalMilestones)
                ? store.storefront_config.personalMilestones.filter((entry: unknown): entry is string => typeof entry === "string" && Boolean(entry.trim())).slice(0, 12)
                : []}
              achievements={store.storefront_config?.personalAchievements}
              careerText={firstString(store.storefront_config?.personalCareer)}
              careerPage={new URLSearchParams(location.search).get("page") === "career"}
              cvUrl={firstString(store.storefront_config?.personalCvUrl)}
              template={store.storefront_config?.personalTemplate}
              extraImages={Array.isArray(store.storefront_config?.personalPortraits) ? store.storefront_config.personalPortraits.filter((url: unknown): url is string => typeof url === "string" && /^https?:\/\//i.test(url)).slice(0, 3) : []}
              rotatePortraits={store.storefront_config?.rotatePortraits === true}
              showStorvoBranding={!isPro}
              role={serviceContent.founderEnabled ? serviceContent.founderRole : undefined}
              quote={serviceContent.founderEnabled ? serviceContent.founderQuote : undefined}
              profileUrl={serviceContent.founderEnabled ? serviceContent.founderProfileUrl : undefined}
              profileLabel={serviceContent.founderButtonText}
              profileHeading={serviceContent.founderEnabled ? serviceContent.founderSectionTitle : undefined}
              profileImage={serviceContent.founderEnabled ? serviceContent.founderPhotoUrl : undefined}
              headline={firstString(store.storefront_config?.homepage?.heroHeadline)}
              background={websiteBackground} accent={accentColor}
              introduction={firstString(store.storefront_config?.homepage?.heroDescription, store.storefront_config?.offering, store.description)}
              bio={firstString(serviceContent.founderEnabled ? serviceContent.founderBio : "", store.storefront_config?.homepage?.aboutText, store.storefront_config?.uniqueSellingPoint)}
              image={firstString(store.storefront_config?.homepage?.heroImageUrl)}
              work={serviceContent.galleryItems} email={publicEmail} whatsapp={store.whatsapp_number} />
          ) : (
          <ServiceWebsite
            storeName={store.name}
            storeSlug={store.slug}
            heroImageUrl={typeof store.storefront_config?.homepage?.heroImageUrl === "string" ? store.storefront_config.homepage.heroImageUrl : null}
            logoUrl={store.logo_url}
            headline={serviceContent.headline}
            introduction={serviceContent.introduction}
            aboutTitle={serviceContent.aboutTitle}
            aboutText={serviceContent.aboutText}
            serviceArea={serviceContent.serviceArea}
            groupBusinesses={groupBusinesses}
            primaryCta={hasGroupBusinesses ? "Explore our businesses" : serviceContent.primaryCta}
            secondaryCta={serviceContent.secondaryCta}
            enquiryButtonText={serviceContent.enquiryButtonText}
            services={
              serviceContent.showServices && !groupWebsite
                ? (serviceRecords.length > 0 ? serviceRecords : serviceContent.services).map((item) =>
                    /^Browse this product or category and view the available options\.?$/i.test(item.description)
                      ? { ...item, description: serviceContent.catering
                        ? `Ask about ${item.title} for your event date, venue and guest count.`
                        : `Get in touch for availability and a quote for ${item.title}.` }
                      : item,
                  )
                : []
}
            trustPoints={serviceContent.showTrustInformation && !groupWebsite ? serviceContent.trustPoints : []}
            processSteps={groupWebsite ? [] : serviceContent.processSteps}
            reasons={serviceContent.showTrustInformation && !groupWebsite ? serviceContent.reasons : []}
            whyChooseHeading={serviceContent.whyChooseHeading}
            processHeading={serviceContent.catering ? "From event details to a tailored quote" : undefined}
            heroEyebrow={serviceContent.heroEyebrow}
            aboutHighlightHeading={serviceContent.aboutHighlightHeading}
            servicesHeading={serviceContent.servicesHeading}
            servicesIntroduction={serviceContent.servicesIntroduction}
            galleryItems={serviceContent.galleryItems}
            upcomingEvents={serviceContent.upcomingEvents}
            brandColor={brandColor}
            accentColor={accentColor}
            isOwner={isOwner}
            phone={publicPhone || null}
            whatsapp={store.whatsapp_number || null}
            email={publicEmail || null}
            address={publicAddress || null}
            openingHours={publicHours || null}
            instagram={store.instagram_handle || null}
            facebook={store.facebook_handle || store.storefront_config?.homepage?.facebook || null}
            tiktok={store.tiktok_handle || store.storefront_config?.homepage?.tiktok || null}
            linkedin={store.linkedin_handle || store.storefront_config?.homepage?.linkedin || null}
            x={store.x_handle || store.twitter_handle || store.storefront_config?.homepage?.x || null}
            youtube={store.youtube_handle || store.storefront_config?.homepage?.youtube || null}
            snapchat={store.snapchat_handle || store.storefront_config?.homepage?.snapchat || null}
            founderEnabled={serviceContent.founderEnabled}
            founderSectionTitle={serviceContent.founderSectionTitle}
            founderName={serviceContent.founderName}
            founderRole={serviceContent.founderRole}
            founderPhotoUrl={serviceContent.founderPhotoUrl}
            founderBio={serviceContent.founderBio}
            founderQuote={serviceContent.founderQuote}
            founderProfileUrl={serviceContent.founderProfileUrl}
            founderButtonText={serviceContent.founderButtonText}
            isPro={isPro}
            showDeliveryPolicy={false}
            showReturnsPolicy={false}
            onPrimaryAction={() => {
              if (hasGroupBusinesses) {
                document.getElementById("group-businesses")?.scrollIntoView({ behavior: "smooth", block: "start" });
                return;
              }
              if (isEnquiryAction(serviceContent.primaryCta) || !serviceContent.showServices ||
                (!serviceRecords.length && !serviceContent.services.length)) {
                setShowContactEnquiry(true);
                return;
              }
              document
                .getElementById("service-services")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            onSecondaryAction={() => openBusinessWhatsApp()}
            onServiceEnquiry={(serviceTitle) =>
              openBusinessWhatsApp(
                `Hello ${store.name}, I would like to enquire about ${serviceTitle}.`,
              )
            }
            onGalleryImageClick={(item) => setSelectedGalleryItem(item)}
          />
          )}
        </main>

        {selectedGalleryItem && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={selectedGalleryItem.title}
            onClick={() => setSelectedGalleryItem(null)}
          >
            <div
              className="relative max-h-[92vh] w-full max-w-5xl overflow-hidden rounded-3xl bg-card shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setSelectedGalleryItem(null)}
                className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur"
                aria-label="Close gallery image"
              >
                <X className="h-5 w-5" />
              </button>

              <img
                src={selectedGalleryItem.imageUrl}
                alt={selectedGalleryItem.title}
                className="max-h-[72vh] w-full bg-black object-contain"
              />

              <div className="p-5 sm:p-6">
                <h3 className="text-xl font-black text-foreground">
                  {selectedGalleryItem.title}
                </h3>

                {selectedGalleryItem.description && (
                  <p className="mt-2 leading-7 text-muted-foreground">
                    {selectedGalleryItem.description}
                  </p>
                )}

                {(selectedGalleryItem.date || selectedGalleryItem.location) && (
                  <p
                    className="mt-3 text-sm font-semibold"
                    style={{ color: brandColor }}
                  >
                    {[selectedGalleryItem.date, selectedGalleryItem.location]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    );
  }
  const digitalConfig = asObject(store.storefront_config);
const digitalHomepage = asObject(digitalConfig.homepage);
const digitalGenerated = asObject(digitalConfig.generatedContent);

const digitalHeadline = firstString(
  digitalHomepage.heroHeadline,
  isUpbeatzDigital ? "One wedding invitation. Two ceremonies." : "",
  digitalGenerated.headline,
  `Digital resources from ${store.name}`,
);

const digitalDescription = firstString(
  digitalHomepage.heroDescription,
  isUpbeatzDigital ? "Share one link on WhatsApp and keep a separate guest count for your traditional and white wedding." : "",
  digitalGenerated.introduction,
  digitalGenerated.shortDescription,
  store.description,
  "Explore digital products you can purchase and access online.",
);

const digitalPrimaryCta = firstString(
  digitalHomepage.primaryCta,
  "Browse digital products",
);

const digitalSecondaryCta = firstString(
  digitalHomepage.secondaryCta,
  "View all resources",
);

const digitalSectionTitle = firstString(
  digitalHomepage.sectionTitle,
  "Digital collection",
);

const digitalSectionSubtitle = firstString(
  digitalHomepage.sectionSubtitle,
  "Browse downloadable resources, courses, templates and other digital products.",
);

const featuredDigitalProduct = isDigitalStore ? products[0] : undefined;
const digitalFirstImage = [...(featuredDigitalProduct?.product_images ?? [])]
  .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))[0]?.image_url ?? null;
const productConfig = asObject(store.storefront_config);
const productHomepage = asObject(productConfig.homepage);
const generatedContent = asObject(productConfig.generatedContent);

const productHeadline = isDigitalStore
  ? digitalHeadline
  : firstString(
      productHomepage.heroHeadline,
      generatedContent.headline,
      `Discover ${store.name}`,
    );
const productDescription = isDigitalStore
  ? digitalDescription
  : firstString(
      productHomepage.heroDescription,
      generatedContent.introduction,
      generatedContent.shortDescription,
      store.description,
    );
const productPrimaryCta = isDigitalStore
  ? digitalPrimaryCta
  : firstString(
      productHomepage.primaryCta,
      "Shop now",
    );

const productSecondaryCta = isDigitalStore
  ? digitalSecondaryCta
  : firstString(
      productHomepage.secondaryCta,
      "Browse products",
    );

const productSectionTitle = isDigitalStore
  ? digitalSectionTitle
  : firstString(
      productHomepage.sectionTitle,
      "Shop the collection",
    );

const productSectionSubtitle = isDigitalStore
  ? digitalSectionSubtitle
  : firstString(
      productHomepage.sectionSubtitle,
      "Browse the available products and choose what suits you.",
    );

const showProductSearch =
  productHomepage.showSearch !== false;

const showProductCategories =
  productHomepage.showCategories !== false;

const showProductTrust =
  productHomepage.showTrustStrip !== false;
const retail = !isDigitalStore && !isSocialMode;
const theme = retailTheme([store.category, productConfig.industryKey, store.name, store.description].filter(Boolean).join(" "));
const retailGallery = retail && productHomepage.showGallery !== false && Array.isArray(productHomepage.galleryItems)
  ? productHomepage.galleryItems.map((item: any) => ({ title: firstString(item?.title), imageUrl: firstString(item?.imageUrl, item?.image_url), productId: firstString(item?.productId) })).filter((item: any) => item.imageUrl).slice(0, 30)
  : [];
const hasGallery = retailGallery.length > 0;
const shopTarget = products.length ? "store-products" : hasGallery ? "store-lookbook" : "store-contact";
const hasRetailContact = Boolean(publicPhone || publicEmail || publicAddress || publicHours || store.whatsapp_number || store.instagram_handle || serviceContent.serviceArea || store.twitter_handle || ["facebook","tiktok","linkedin","x","youtube","snapchat"].some(key => store[key + "_handle"] || productHomepage[key]));
const scrollToRetail = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
const viewRetailProduct = (product: any) => {
  if (retail && product.slug) navigate(`/store/${slug}/p/${product.slug}`);
  else openProduct(product, store.id);
};
const retailCategory = (product: any) => {
  const value = typeof product.category === "string" ? product.category.trim() : "";
  return /^(physical|digital|product|service|all)$/i.test(value) ? "" : value;
};

const firstProductImage = isDigitalStore
  ? digitalFirstImage
  : products
      .flatMap(
        (product: any) =>
          product.product_images || [],
      )
      .sort(
        (a: any, b: any) =>
          (a.display_order || 0) -
          (b.display_order || 0),
      )[0]?.image_url || null;

const categories = [
  "All",
  ...Array.from(
    new Set(
      products
        .map(
          (product: any) =>
            retail ? retailCategory(product) : product.category ||
            product.product_type ||
            "",
        )
        .filter(Boolean),
    ),
  ),
];

const filteredProducts = products.filter(
  (product: any) => {
    const matchesSearch =
      !searchQuery.trim() ||
      `${product.name || ""} ${
        product.description || ""
      }`
        .toLowerCase()
        .includes(
          searchQuery.trim().toLowerCase(),
        );

    const matchesCategory =
      activeCategory === "All" ||
      (retail ? retailCategory(product) === activeCategory :
      product.category === activeCategory ||
      product.product_type === activeCategory);

    return matchesSearch && matchesCategory;
  },
);
  return (
  <div className="min-h-screen bg-background" style={websiteBackground ? { backgroundColor: websiteBackground } : retail ? { background: `linear-gradient(180deg, ${brandColor}0D, ${accentColor}08 65%, #ffffff)` } : undefined}>
    {contactEnquiry}
    <header className="sticky top-0 z-40 border-b border-border/60 bg-card/90 backdrop-blur-xl" style={(retail || isDigitalStore) ? {borderTop: `3px solid ${accentColor}`, color: brandColor} : undefined}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {isOwner && (
            <button
              type="button"
              onClick={() =>
                navigate("/dashboard")
              }
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Return to dashboard"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}

          {store.logo_url ? (
            <img
              src={store.logo_url}
              alt={`${store.name} logo`}
              className="h-9 w-9 rounded-xl object-contain"
            />
          ) : (
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold text-white"
              style={{
                backgroundColor:
                  brandColor,
              }}
            >
              {store.name
                .charAt(0)
                .toUpperCase()}
            </div>
          )}

          <span className="truncate font-display text-base font-bold text-foreground">
            {store.name}
          </span>

          {store.is_verified && (
            <VerifiedBadge
              size="sm"
              className="ml-1"
            />
          )}
        </div>

        {retail && <nav aria-label="Shop navigation" className="hidden items-center gap-6 md:flex">
          <button type="button" className="text-sm font-semibold" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Home</button>
          {!!products.length && <button type="button" className="text-sm font-semibold" onClick={() => scrollToRetail("store-products")}>Shop</button>}
          {shopCollections.length>0 && <button type="button" className="text-sm font-semibold" onClick={()=>scrollToRetail("store-collections")}>Collections</button>}
          {hasGallery && <button type="button" className="text-sm font-semibold" onClick={() => scrollToRetail("store-lookbook")}>Lookbook</button>}
          {hasRetailContact && <button type="button" className="text-sm font-semibold" onClick={() => scrollToRetail("store-contact")}>Contact</button>}
          {showProductSearch && products.length > 0 && <button type="button" aria-label="Search products" onClick={() => { scrollToRetail("store-products"); document.getElementById("retail-search")?.focus({ preventScroll: true }); }}><Search className="h-5 w-5" /></button>}
        </nav>}
        <button
          type="button"
          onClick={() => {
            setSelectedProduct(null);
            setShowCart(true);
          }}
          className="relative rounded-xl bg-accent p-2.5 transition-colors hover:bg-accent/80"
          style={(retail || isDigitalStore) ? {backgroundColor: brandColor + "15", color: brandColor} : undefined}
          aria-label="Open shopping cart"
        >
          <ShoppingCart className="h-5 w-5" />

          {cartCount > 0 && (
            <span
              className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold text-white"
              style={{
                backgroundColor:
                  brandColor,
              }}
            >
              {cartCount}
            </span>
          )}
        </button>
      </div>
      {retail && <nav aria-label="Mobile shop navigation" className="flex items-center justify-around gap-1 overflow-x-auto whitespace-nowrap border-t border-border/50 px-2 py-2 md:hidden">
        <button type="button" className="px-3 py-1 text-xs font-semibold" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Home</button>
        {!!products.length && <button type="button" className="px-3 py-1 text-xs font-semibold" onClick={() => scrollToRetail("store-products")}>Shop</button>}
        {shopCollections.length>0 && <button type="button" className="px-3 py-1 text-xs font-semibold" onClick={()=>scrollToRetail("store-collections")}>Collections</button>}
        {hasGallery && <button type="button" className="px-3 py-1 text-xs font-semibold" onClick={() => scrollToRetail("store-lookbook")}>Lookbook</button>}
        {showProductSearch && products.length > 0 && <button type="button" className="flex items-center gap-1 px-3 py-1 text-xs font-semibold" onClick={() => { scrollToRetail("store-products"); document.getElementById("retail-search")?.focus({ preventScroll: true }); }}><Search className="h-4 w-4" /> Search</button>}
        {hasRetailContact && <button type="button" className="px-3 py-1 text-xs font-semibold" onClick={() => scrollToRetail("store-contact")}>Contact</button>}
      </nav>}
    </header>

    <main
      className={
        isSocialMode
          ? "mx-auto max-w-lg px-4 py-6"
          : "mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
      }
    >
      {isSocialMode ? (
        <>
          <div className="mb-5 flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5">
            <Zap className="h-4 w-4 shrink-0 text-primary" />

            <p className="text-sm font-medium text-foreground">
              {isDigitalStore ? (
  <>
    Digital checkout enabled -
    tap{" "}
    <span className="font-bold">
      Buy digital product
    </span>{" "}
    to get access.
  </>
) : (
  <>
    Quick checkout enabled -
    tap{" "}
    <span className="font-bold">
      Buy Now
    </span>{" "}
    on any product
  </>
)}
            </p>
          </div>

          {products.length === 0 ? (
            <div className="py-20 text-center">
              <p className="text-muted-foreground">
                {isDigitalStore
  ? "No digital products available yet. Check back soon!"
  : "No products available yet. Check back soon!"}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {products.map(
                (product: any) => {
                  const mainImage =
                    product
                      .product_images?.[0]
                      ?.image_url;

                  const outOfStock =
                    product.track_inventory &&
                    product.stock_quantity <=
                      0;

                  const hasVideo =
                    (product
                      .product_videos
                      ?.length || 0) > 0;

                  const isAdded =
                    addedIds[product.id];

                  return (
                    <div
                      key={product.id}
                      className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card"
                    >
                      <div
                        className="relative aspect-[4/3] cursor-pointer bg-muted"
                        onClick={() =>
                          openProduct(
                            product,
                            store.id,
                          )
                        }
                      >
                        {mainImage ? (
                          <img
                            src={
                              mainImage
                            }
                            alt={
                              product.name
                            }
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center">
                            <Store className="h-10 w-10 text-muted-foreground" />
                          </div>
                        )}

                        {outOfStock && (
                          <div className="absolute inset-0 flex items-center justify-center bg-foreground/50">
                            <span className="rounded-full bg-card px-3 py-1 text-sm font-semibold text-foreground">
                              Out of stock
                            </span>
                          </div>
                        )}

                        {hasVideo && (
                          <div className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
                            Video
                          </div>
                        )}

                        <div className="absolute bottom-3 right-3 rounded-full bg-black/40 px-2.5 py-1 text-xs text-white">
                          Tap to view
                        </div>
                      </div>

                      <div className="p-4">
                        <h3
                          className="cursor-pointer font-display text-lg font-bold text-foreground hover:opacity-80"
                          onClick={() =>
                            openProduct(
                              product,
                              store.id,
                            )
                          }
                        >
                          {product.name}
                        </h3>

                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span
                            className="text-xl font-bold"
                            style={{
                              color:
                                brandColor,
                            }}
                          >
                            {formatCurrency(
                              Number(
                                product.price,
                              ),
                            )}
                          </span>

                          {product.is_negotiable && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                              Negotiable
                            </span>
                          )}
                        </div>

                        {product.description && (
                          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                            {
                              product.description
                            }
                          </p>
                        )}

                        <div className="mt-4 space-y-2">
                          <button
                            disabled={
                              outOfStock
                            }
                            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-base font-bold text-white transition-all active:scale-[0.98] disabled:opacity-50"
                            style={{
                              background:
                                outOfStock
                                  ? undefined
                                  : brandColor,
                            }}
                            onClick={() => product.has_variants && product.slug ? navigate(`/store/${slug}/p/${product.slug}`) : !product.has_variants &&
                              navigate(
                                `/store/${slug}/checkout`,
                                {
                                  state: {
                                    cart: [
                                      {
                                        product,
                                        quantity: 1,
                                      },
                                    ],
                                    store,
                                  },
                                },
                              )
                            }
                          >
                            <Zap className="h-4 w-4" />

                            {product.has_variants ? "Choose options — " : "Buy Now - "}
                            {formatCurrency(
                              Number(
                                product.price,
                              ),
                            )}
                          </button>

                          <button
                            disabled={
                              outOfStock
                            }
                            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border/60 bg-accent text-sm font-semibold text-foreground transition-all hover:bg-accent/80 active:scale-[0.98] disabled:opacity-50"
                            onClick={() =>
                              addToCart(
                                product,
                              )
                            }
                          >
                            {isAdded ? (
                              <>
                                <Check className="h-4 w-4 text-green-600" />
                                Added to Cart
                              </>
                            ) : (
                              <>
                                <ShoppingCart className="h-4 w-4" />
                                Add to Cart
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                },
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          {retail ? <PhysicalStoreHero
            storeName={store.name}
            headline={productHeadline}
            description={productDescription}
            banner={firstString(productHomepage.heroImageUrl, productHomepage.mobileHeroImageUrl)}
            galleryImage={retailGallery[0]?.imageUrl}
            productImage={firstProductImage}
            brandColor={brandColor}
            accentColor={accentColor}
            theme={theme}
            productCount={products.length}
            ctaLabel={products.length || isEnquiryAction(productPrimaryCta) ? productPrimaryCta : hasGallery ? "Explore the lookbook" : hasRetailContact ? "Get in touch" : ""}
            onShop={() => isEnquiryAction(productPrimaryCta) ? setShowContactEnquiry(true) : scrollToRetail(shopTarget)}
          /> : isDigitalStore ? (
            <section className="overflow-hidden rounded-3xl px-6 py-10 sm:px-10 sm:py-14" style={{
              backgroundColor: buttonColor(brandColor),
              color: "#ffffff",
              borderTop: `4px solid ${accentColor}`,
            }}>
              <div className={featuredDigitalProduct && digitalFirstImage
                ? "grid items-center gap-8 md:grid-cols-[1.1fr_0.9fr]" : "max-w-3xl"}>
                <div>
                  <p className="text-sm font-medium text-white/85">{store.name}</p>
                  <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                    {productHeadline}
                  </h1>
                  {productDescription && (
                    <p className="mt-4 max-w-xl text-base leading-7 text-white/90 sm:text-lg">{productDescription}</p>
                  )}
                  {featuredDigitalProduct ? (
                    <button type="button" className="mt-6 min-h-11 rounded-xl px-5 py-3 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                      style={{ backgroundColor: accentColor, color: digitalCtaTextColor }}
                      onClick={() => products.length === 1 ? openProduct(featuredDigitalProduct, store.id) : scrollToRetail("store-products")}>
                      {products.length === 1 ? "Preview product" : productPrimaryCta}
                    </button>
                  ) : <p className="mt-6 text-sm font-medium text-white/90">Digital products coming soon.</p>}
                </div>
                {featuredDigitalProduct && digitalFirstImage && (
                  <button type="button" className="block overflow-hidden rounded-2xl border border-white/25 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                    aria-label={`Preview ${featuredDigitalProduct.name}`}
                    onClick={() => openProduct(featuredDigitalProduct, store.id)}>
                    <img src={digitalFirstImage} alt={featuredDigitalProduct.name} className="aspect-[4/3] w-full bg-white/10 object-contain" />
                  </button>
                )}
              </div>
            </section>
          ) : <StoreHero
            storeName={store.name}
            description={
              productDescription
            }
            logoUrl={store.logo_url}
            heroImage={
              firstProductImage
            }
            brandColor={brandColor}
            accentColor={
              accentColor
            }
            headline={
              productHeadline
            }
            primaryCtaLabel={
              productPrimaryCta
            }
            secondaryCtaLabel={
              productSecondaryCta
            }
featuredLabel={
  isDigitalStore
    ? "Featured digital product"
    : "Featured collection"
}           featuredText={
  isDigitalStore
    ? products.length === 1
      ? "1 digital product available"
      : `${products.length} digital products available`
    : products.length === 1
      ? "1 product available"
      : `${products.length} products available`
}
            onShopNow={() => {
              if (isEnquiryAction(productPrimaryCta)) {
                setShowContactEnquiry(true);
                return;
              }
              document
                .getElementById(
                  "store-products",
                )
                ?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                })
            }}
            onBrowseCategories={() => {
              if (isEnquiryAction(productSecondaryCta)) {
                setShowContactEnquiry(true);
                return;
              }
              document
                .getElementById(
                  "store-products",
                )
                ?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                })
            }}
          />}

          {showProductTrust && (!(retail || isDigitalStore) || products.length > 0) && (
            <section className={retail ? "grid grid-cols-2 gap-2 rounded-xl border border-border/60 bg-card p-2 lg:grid-cols-4" : "grid gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"}>
              {[
                {
                  icon: BadgeCheck,
                  title:
                    store.is_verified
                      ? "Verified seller"
                      : "Trusted storefront",
                  description:
                    store.is_verified
                      ? (retail ? "Verified business" : "Verified by Storvo")
                      : (retail ? "Shop with confidence" : "Built securely on Storvo"),
                },
                {
                  icon:
                    MessageCircle,
                  title:
                    "Direct support",
                  description:
                    "Chat with the seller",
                },
                {
                  icon: LockKeyhole,
                  title:
                    "Secure checkout",
                  description:
                    "Protected order process",
                },
                {
  icon: isDigitalStore ? Zap : Truck,
  title: isDigitalStore
    ? "Digital product"
    : "Delivery options",
  description: isDigitalStore
    ? "No shipping required"
    : retail ? "Ask the seller for details" : "Confirmed during checkout",
},
              ].map((item) => {
                const Icon =
                  item.icon;

                return (
                  <div
                    key={item.title}
                    className={retail ? "flex min-w-0 items-center gap-2 rounded-lg p-2" : "flex items-center gap-3 rounded-xl p-2"}
                  >
                    <div className={retail ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent" : "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent"}>
                      <Icon
                        className="h-5 w-5"
                        style={{
                          color:
                            brandColor,
                        }}
                      />
                    </div>

                    <div className={retail ? "min-w-0" : undefined}>
                      <p className="text-sm font-semibold text-foreground">
                        {item.title}
                      </p>

                      <p className={retail ? "hidden text-xs text-muted-foreground sm:block" : "text-xs text-muted-foreground"}>
                        {
                          item.description
                        }
                      </p>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {retail && shopCollections.length>0 && <section id="store-collections" className="scroll-mt-32 space-y-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em]" style={{color:brandColor}}>Explore the store</p><h2 className="mt-1 font-display text-2xl font-bold">Shop by collection</h2></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{shopCollections.map(c=><button type="button" key={c.id} onClick={()=>navigate(`/store/${slug}/c/${encodeURIComponent(c.slug)}`)} className="group overflow-hidden rounded-xl border border-border/60 bg-card text-left"><div className="aspect-[4/3] overflow-hidden bg-muted">{c.image&&<img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-105"/>}</div><div className="p-3"><h3 className="font-semibold" style={{color:brandColor}}>{c.name}</h3><p className="text-xs text-muted-foreground">{c.count} {c.count===1?"product":"products"}</p></div></button>)}</div></section>}
          {(!(retail || isDigitalStore) || products.length > 0) && <section
            id="store-products"
            className={retail ? "scroll-mt-32" : "scroll-mt-24"}
          >
            <div className={retail ? "border-b pb-4" : "rounded-2xl border border-border/60 bg-card p-5 shadow-sm"}>
              <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <p
                    className="text-xs font-bold uppercase tracking-[0.18em]"
                    style={{
                      color:
                        brandColor,
                    }}
                  >
{isDigitalStore ? "Explore digital products" : "Explore the store"}                  </p>

                  <h2 className="mt-1 font-display text-2xl font-bold text-foreground">
                    {
                      productSectionTitle
                    }
                  </h2>

                  {productSectionSubtitle && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {
                        productSectionSubtitle
                      }
                    </p>
                  )}
                </div>

                {showProductSearch && (!isDigitalStore || products.length > 4) && (
                  <div className="relative w-full lg:max-w-sm">
                    <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                    <input
                      id={retail ? "retail-search" : undefined}
                      aria-label="Search products"
                      value={
                        searchQuery
                      }
                      onChange={(
                        event,
                      ) =>
                        setSearchQuery(
                          event.target
                            .value,
                        )
                      }
placeholder={
  isDigitalStore
    ? "Search digital products..."
    : "Search products..."
}                      className="h-12 w-full rounded-xl border border-border bg-background pl-11 pr-4 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </div>
                )}
              </div>

              {showProductCategories &&
                categories.length >
                  1 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {categories.map(
                      (
                        category: any,
                      ) => (
                        <button
                          key={
                            category
                          }
                          type="button"
                          onClick={() =>
                            setActiveCategory(
                              category,
                            )
                          }
                          className="rounded-full px-4 py-2 text-sm font-semibold transition"
                          style={{
                            backgroundColor:
                              activeCategory ===
                              category
                                ? brandColor
                                : `${brandColor}12`,
                            color:
                              activeCategory ===
                              category
                                ? "#FFFFFF"
                                : brandColor,
                          }}
                        >
                          {
                            category
                          }
                        </button>
                      ),
                    )}
                  </div>
                )}
            </div>

            {filteredProducts.length ===
            0 ? (
              <div className={retail ? "flex min-h-[200px] flex-col items-center justify-center px-4 text-center" : "flex min-h-[320px] flex-col items-center justify-center px-4 text-center"}>
                <Store className="h-12 w-12 text-muted-foreground" />

                <h3 className="mt-4 text-xl font-bold text-foreground">
                  {retail && products.length === 0 ? "No products yet" : "No matching products"}
                </h3>

                <p className="mt-2 text-muted-foreground">
                  {retail && products.length === 0 ? "Our collection is coming soon. Check back for updates." : "Try another search or category."}
                </p>
              </div>
            ) : (
              <div className={retail ? "mt-4 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4" : "mt-6 grid grid-cols-2 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"}>
                {filteredProducts.map(
                  (product: any) => {
                    const mainImage =
                      (
                        product.product_images ||
                        []
                      )
                        .sort(
                          (
                            a: any,
                            b: any,
                          ) =>
                            (a.display_order ||
                              0) -
                            (b.display_order ||
                              0),
                        )[0]
                        ?.image_url;

                    const outOfStock =
                      product.track_inventory &&
                      product.stock_quantity <=
                        0;

                    const hasVideo =
                      (product
                        .product_videos
                        ?.length || 0) >
                      0;

                    const isAdded =
                      addedIds[
                        product.id
                      ];

                    return (
                      <article
                        key={product.id}
                        className={retail ? "group flex min-w-0 flex-col overflow-hidden rounded-xl border border-border/60 bg-card transition hover:shadow-md" : "group overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg"}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            viewRetailProduct(product)
                          }
                          className="relative block aspect-square w-full overflow-hidden bg-muted text-left"
                        >
                          {mainImage ? (
                            <img
                              src={
                                mainImage
                              }
                              alt={
                                product.name
                              }
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center">
                              <Store className="h-10 w-10 text-muted-foreground" />
                            </div>
                          )}

                          {outOfStock && (
                            <div className="absolute inset-0 flex items-center justify-center bg-foreground/50">
                              <span className="rounded-full bg-card px-3 py-1 text-xs font-semibold text-foreground">
                                Out of stock
                              </span>
                            </div>
                          )}

                          {hasVideo && (
                            <div className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white">
                              <span className="inline-flex items-center gap-1"><Play className="h-3 w-3" /> Video</span>
                            </div>
                          )}
                        </button>

                        <div className={retail ? "flex flex-1 flex-col p-3 sm:p-4" : "p-4"}>
                          <button
                            type="button"
                            className="block w-full text-left"
                            onClick={() =>
                              viewRetailProduct(product)
                            }
                          >
                            <h3 className={retail ? "line-clamp-2 min-h-[2.5rem] font-display text-sm font-semibold leading-5 text-foreground sm:text-base" : "line-clamp-2 font-display text-base font-bold text-foreground"}>
                              {
                                product.name
                              }
                            </h3>
                          </button>

                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <p
                              className="text-base font-black"
                              style={{
                                color:
                                  brandColor,
                              }}
                            >
                              {formatCurrency(
                                Number(
                                  product.price,
                                ),
                              )}
                            </p>

                            {product.is_negotiable && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                                Negotiable
                              </span>
                            )}
                          </div>

                          {!retail && product.description && (
                            <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                              {
                                product.description
                              }
                            </p>
                          )}
                          {retail && <button type="button" onClick={() => openProduct(product, store.id)} className="mt-2 w-fit text-xs font-medium underline underline-offset-4" style={{color:brandColor}}>Quick view</button>}

                          <div className={retail ? "mt-auto grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 pt-3" : "mt-4 grid grid-cols-[1fr_auto] gap-2"}>
                            <button
                              type="button"
                              onClick={() =>
                                addToCart(
                                  product,
                                )
                              }
                              disabled={
                                outOfStock
                              }
                              className={retail ? "inline-flex h-10 min-w-0 items-center justify-center rounded-lg px-1.5 text-xs font-semibold text-white transition active:scale-[0.98] disabled:opacity-50 sm:px-3 sm:text-sm" : "inline-flex h-10 items-center justify-center rounded-xl px-3 text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-50"}
                              style={{
                                backgroundColor:
                                  isAdded
                                    ? "#16a34a"
                                    : brandColor,
                              }}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="mr-1.5 h-4 w-4" />
                                  Added
                                </>
                              ) : (
                                <>
                                  <ShoppingCart className="mr-1.5 h-4 w-4" />
                                  {product.has_variants ? "Choose options" : isDigitalStore ? "Get access" : "Add"}
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                shareProduct(
                                  product,
                                )
                              }
                              className={retail ? "flex h-10 w-8 items-center justify-center rounded-lg border border-border bg-background transition hover:bg-accent sm:w-10" : "flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background transition hover:bg-accent"}
                              aria-label={`Share ${product.name}`}
                            >
                              <Share2 className="h-4 w-4 text-foreground" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  },
                )}
              </div>
            )}
          </section>}
          {hasGallery && <section id="store-lookbook" className="scroll-mt-32 py-5 sm:py-8">
            <div className="mb-5 flex items-end justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase tracking-[.2em]" style={{color: brandColor}}>Discover the brand</p>
                <h2 className="mt-2 text-3xl font-semibold" style={{ color: brandColor, fontFamily: theme === "luxe" ? "Georgia, serif" : undefined }}>The lookbook</h2></div>
              <span className="text-xs text-muted-foreground md:hidden">Swipe to explore</span>
            </div>
            <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 md:grid md:grid-cols-3 lg:grid-cols-5">
              {retailGallery.map((item: {title: string; imageUrl: string; productId: string}, index: number) => {
                const linked = products.find(p => p.id === item.productId);
                const title = item.title || linked?.name || `${store.name} lookbook photo ${index+1}`;
                return <figure key={index} className="w-[72%] shrink-0 snap-start overflow-hidden md:w-auto">
                  <button type="button" className="relative w-full overflow-hidden rounded-xl" aria-label={linked ? `Shop ${linked.name}` : `Enlarge ${title}`} onClick={() => linked ? viewRetailProduct(linked) : setSelectedGalleryItem({title, imageUrl:item.imageUrl, description:""})}>
                    <img src={item.imageUrl} alt={title} loading="lazy" className="aspect-[4/5] w-full object-cover object-top" />
                    {linked && <span className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-1.5 text-xs font-semibold" style={{color:brandColor}}>Shop this look</span>}
                  </button>
                  {(item.title || linked) && <figcaption className="mt-2 text-sm font-medium" style={{color:brandColor}}>{item.title || linked.name}</figcaption>}
                  {linked && <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-sm font-semibold" style={{color:brandColor}}>{formatCurrency(Number(linked.price))}</span><button type="button" className="rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{backgroundColor:brandColor}} disabled={linked.track_inventory && linked.stock_quantity <= 0} onClick={()=>addToCart(linked)}>{linked.track_inventory && linked.stock_quantity <= 0 ? "Sold out" : "Add to cart"}</button></div>}
                </figure>;
              })}
            </div>
            {!products.length && <p className="mt-3 text-sm text-muted-foreground">Our shoppable collection is coming soon.</p>}
          </section>}
        </div>
      )}
    </main>

    {retail && selectedGalleryItem && <div role="dialog" aria-modal="true" aria-label={selectedGalleryItem.title} className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={() => setSelectedGalleryItem(null)}>
      <div className="relative max-w-2xl overflow-hidden rounded-xl bg-card" onClick={e=>e.stopPropagation()}>
        <button autoFocus type="button" aria-label="Close image" className="absolute right-3 top-3 rounded-full bg-white p-2 text-black" onClick={()=>setSelectedGalleryItem(null)}><X className="h-5 w-5" /></button>
        <img src={selectedGalleryItem.imageUrl} alt={selectedGalleryItem.title} className="max-h-[80vh] w-full object-contain" />
        <p className="p-3 text-sm font-medium">{selectedGalleryItem.title}</p>
      </div>
    </div>}

      {/* Product Detail Modal */}
      {selectedProduct && (() => {
        const images = (selectedProduct.product_images || []).sort((a: any, b: any) => a.display_order - b.display_order);
        const videos = (selectedProduct.product_videos || []).sort((a: any, b: any) => a.display_order - b.display_order);
        const outOfStock = selectedProduct.track_inventory && selectedProduct.stock_quantity <= 0;
        const isNegotiable = selectedProduct.is_negotiable;
        const allowDownload = selectedProduct.allow_media_download;

        return (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <div className="absolute inset-0 bg-foreground/40 backdrop-blur-sm" onClick={() => setSelectedProduct(null)} />

            {/* Modal: flex column so sticky buy bar can sit at bottom */}
            <div className="relative w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-card shadow-xl">
              <button
                onClick={() => setSelectedProduct(null)}
                className="absolute top-3 right-3 z-10 rounded-full bg-card/80 backdrop-blur-sm p-2 shadow-md hover:bg-accent transition-colors"
              >
                <X className="h-5 w-5 text-foreground" />
              </button>

              {/* Scrollable content */}
              <div className="flex-1 overflow-y-auto">
                <ProductImageCarousel
                  images={images}
                  videos={videos}
                  productName={selectedProduct.name}
                  allowDownload={allowDownload}
                />

                <div className="p-5 space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-foreground">{selectedProduct.name}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <p className="text-lg font-bold" style={{ color: brandColor }}>
                        {formatCurrency(Number(selectedProduct.price))}
                      </p>
                      {isNegotiable && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2 py-0.5 text-amber-700 dark:text-amber-400 text-[11px] font-semibold">
                          Negotiable
                        </span>
                      )}
                      {store?.is_verified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 px-2 py-0.5 text-blue-600 dark:text-blue-400 text-[11px] font-semibold">
                          Verified Seller
                        </span>
                      )}
                    </div>
                  </div>

                  {selectedProduct.description && (
                    <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{selectedProduct.description}</p>
                  )}

                  {!isDigitalStore && selectedProduct.track_inventory && (
  <p className="text-xs text-muted-foreground">
    {outOfStock ? "Out of stock" : `${selectedProduct.stock_quantity} in stock`}
  </p>
)}

{isDigitalStore && (
  <p className="text-xs font-medium text-muted-foreground">
    Digital product - no delivery required.
  </p>
)}

                  {/* Related Products */}
                  {relatedProducts.length > 0 && (
                    <div className="pt-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Frequently Bought Together</p>
                      <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1" data-testid="related-products-row">
                        {relatedProducts.map((rp) => {
                          const rpImage = (rp.product_images || []).sort((a: any, b: any) => a.display_order - b.display_order)[0]?.image_url;
                          return (
                            <button
                              key={rp.id}
                              type="button"
                              onClick={() => {
                                const full = products.find((p) => p.id === rp.id);
                                if (full && store) openProduct(full, store.id);
                              }}
                              className="flex-shrink-0 w-28 rounded-xl overflow-hidden border border-border/60 bg-background hover:border-primary/60 transition-colors text-left"
                              data-testid={`related-product-card-${rp.id}`}
                            >
                              <div className="h-24 w-full bg-muted">
                                {rpImage ? (
                                  <img src={rpImage} alt={rp.name} className="h-full w-full object-cover" />
                                ) : (
                                  <div className="h-full w-full bg-muted/60" />
                                )}
                              </div>
                              <div className="p-2">
                                <p className="text-xs font-medium text-foreground line-clamp-2 leading-tight">{rp.name}</p>
                                <p className="text-xs text-muted-foreground mt-0.5">{formatCurrency(Number(rp.price))}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Standard mode: buttons inside scroll area */}
                  {!isSocialMode && (
                    <>
                      <div className="space-y-3 pt-2">
                        <Button
                          size="lg"
                          className="w-full h-13 font-bold tracking-wide transition-all duration-150 active:scale-[0.98] text-white shadow-md"
                          style={{ background: outOfStock ? undefined : brandColor }}
                          disabled={outOfStock}
                          onClick={() => {
                            if (selectedProduct.has_variants) { if(selectedProduct.slug) navigate(`/store/${slug}/p/${selectedProduct.slug}`); return; }
                            const existing = cart.find(i => i.product.id === selectedProduct.id);
                            const newCart = existing
                              ? cart.map(i => i.product.id === selectedProduct.id ? { ...i, quantity: i.quantity + 1 } : i)
                              : [...cart, { product: selectedProduct, quantity: 1 }];
                            hookAddToCart(selectedProduct);
                            setSelectedProduct(null);
                            setShowCart(false);
                            navigate(`/store/${slug}/checkout`, { state: { cart: newCart, store } });
                          }}
                        >
<Zap className="mr-2 h-4 w-4" />
{isDigitalStore ? "Buy digital product" : "Buy Now"}                        </Button>
                        <Button
                          size="lg"
                          variant="outline"
                          className="w-full font-semibold transition-all duration-150 active:scale-95"
                          style={{ borderColor: brandColor, color: brandColor }}
                          disabled={outOfStock}
                          onClick={() => { if(selectedProduct.has_variants){if(selectedProduct.slug) navigate(`/store/${slug}/p/${selectedProduct.slug}`);return;} hookAddToCart(selectedProduct); setSelectedProduct(null); toast.success(`${selectedProduct.name} added to cart`); }}
                        >
<ShoppingCart className="mr-2 h-4 w-4" />
{isDigitalStore ? "Get access" : "Add to Cart"}                          {cartCount > 0 && (
                            <span
                              className="ml-2 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white"
                              style={{ background: brandColor }}
                            >
                              {cartCount}
                            </span>
                          )}
                        </Button>
                        {isNegotiable && (
                          <Button size="lg" variant="outline" className="w-full font-semibold" onClick={() => setShowOfferModal(true)}>
                            <HandshakeIcon className="mr-2 h-4 w-4" /> Make an Offer
                          </Button>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => openWhatsApp(selectedProduct)}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl p-3 text-sm font-medium transition-colors hover:opacity-80 text-white"
                          style={{ backgroundColor: '#25D366' }}
                        >
                          <MessageCircle className="h-4 w-4" /> Chat
                        </button>
                        <button
                          onClick={() => copyLink(selectedProduct)}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-accent p-3 text-sm font-medium hover:bg-accent/80 transition-colors"
                        >
                          <Copy className="h-4 w-4 text-foreground" /> <span className="text-foreground">Copy Link</span>
                        </button>
                        <button
                          onClick={() => shareProduct(selectedProduct)}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-accent p-3 text-sm font-medium hover:bg-accent/80 transition-colors"
                        >
                          <Share2 className="h-4 w-4 text-foreground" /> <span className="text-foreground">Share</span>
                        </button>
                      </div>
                    </>
                  )}

                  {/* Social mode: extra padding so sticky bar doesn't cover content */}
                  {isSocialMode && <div className="h-2" />}
                </div>
              </div>

              {/* Social mode: sticky Buy Now bar */}
              {isSocialMode && (
                <div className="shrink-0 border-t border-border/60 bg-card p-3 space-y-2 rounded-b-2xl">
                  <button
                    disabled={outOfStock}
                    className="w-full h-12 rounded-xl text-base font-bold text-white transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                    style={{ background: outOfStock ? undefined : brandColor }}
                    onClick={() => {
                      if (selectedProduct.has_variants) { if(selectedProduct.slug) navigate(`/store/${slug}/p/${selectedProduct.slug}`); return; }
                      const existing = cart.find(i => i.product.id === selectedProduct.id);
                      const newCart = existing
                        ? cart.map(i => i.product.id === selectedProduct.id ? { ...i, quantity: i.quantity + 1 } : i)
                        : [...cart, { product: selectedProduct, quantity: 1 }];
                      hookAddToCart(selectedProduct);
                      setSelectedProduct(null);
                      navigate(`/store/${slug}/checkout`, { state: { cart: newCart, store } });
                    }}
                  >
                    <Zap className="h-4 w-4" /> Buy Now - {formatCurrency(Number(selectedProduct.price))}
                  </button>
                  <div className="flex gap-2">
                    <button
                      disabled={outOfStock}
                      className="flex-1 h-9 rounded-lg border border-border/60 bg-accent text-sm font-medium text-foreground hover:bg-accent/80 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                      onClick={() => { addToCart(selectedProduct); setSelectedProduct(null); }}
                    >
                      <ShoppingCart className="h-3.5 w-3.5" /> Add to Cart
                    </button>
                    <button
                      className="flex-1 h-9 rounded-lg text-sm font-medium text-white flex items-center justify-center gap-1.5 hover:opacity-80 transition-opacity"
                      style={{ backgroundColor: '#25D366' }}
                      onClick={() => openWhatsApp(selectedProduct)}
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Chat
                    </button>
                    {isNegotiable && (
                      <button
                        className="flex-1 h-9 rounded-lg border border-border/60 bg-accent text-sm font-medium text-foreground hover:bg-accent/80 transition-colors flex items-center justify-center gap-1.5"
                        onClick={() => setShowOfferModal(true)}
                      >
                        <HandshakeIcon className="h-3.5 w-3.5" /> Offer
                      </button>
                    )}
                    <button
                      className="h-9 w-9 rounded-lg border border-border/60 bg-accent text-foreground hover:bg-accent/80 transition-colors flex items-center justify-center shrink-0"
                      onClick={() => shareProduct(selectedProduct)}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Make Offer Modal */}
      {showOfferModal && selectedProduct && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-foreground/40 backdrop-blur-sm" onClick={() => setShowOfferModal(false)} />
          <div className="relative w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-card shadow-xl p-6">
            <button
              onClick={() => setShowOfferModal(false)}
              className="absolute top-4 right-4 rounded-full bg-accent p-2 hover:bg-accent/80 transition-colors"
            >
              <X className="h-4 w-4 text-foreground" />
            </button>

            {offerSent ? (
              <div className="text-center py-6">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-950/50">
                  <Check className="h-8 w-8 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="font-display text-xl font-bold text-foreground">Offer Sent!</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  The seller will review your offer and get back to you.
                </p>
                <Button className="mt-6 w-full" onClick={() => { setShowOfferModal(false); }} style={{ background: brandColor }}>
                  Done
                </Button>
              </div>
            ) : (
              <>
                <div className="mb-5">
                  <h3 className="font-display text-xl font-bold text-foreground">Make an Offer</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    {selectedProduct.name} - Listed at {formatCurrency(Number(selectedProduct.price))}
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="offerName">Your Name</Label>
                    <Input
                      id="offerName"
                      value={offerForm.buyerName}
                      onChange={(e) => setOfferForm({ ...offerForm, buyerName: e.target.value })}
                      placeholder="Full name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="offerPhone">WhatsApp / Phone Number</Label>
                    <Input
                      id="offerPhone"
                      value={offerForm.buyerPhone}
                      onChange={(e) => setOfferForm({ ...offerForm, buyerPhone: e.target.value })}
                      placeholder="e.g. 08012345678"
                      type="tel"
                    />
                  </div>
                  <div>
                    <Label htmlFor="offerPrice">Your Offer (₦)</Label>
                    <Input
                      id="offerPrice"
                      type="number"
                      min="1"
                      value={offerForm.offeredPrice}
                      onChange={(e) => setOfferForm({ ...offerForm, offeredPrice: e.target.value })}
                      placeholder="Enter your offer amount"
                    />
                  </div>
                  <div>
                    <Label htmlFor="offerMsg">Message (optional)</Label>
                    <Textarea
                      id="offerMsg"
                      value={offerForm.message}
                      onChange={(e) => setOfferForm({ ...offerForm, message: e.target.value })}
                      placeholder="Reason for offer or any details..."
                      rows={2}
                    />
                  </div>
                  <Button
                    size="lg"
                    className="w-full text-white"
                    style={{ background: brandColor }}
                    onClick={submitOffer}
                    disabled={offerSubmitting}
                  >
                    <HandshakeIcon className="mr-2 h-4 w-4" />
                    {offerSubmitting ? "Sending..." : "Send Offer to Seller"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={showCart}
        onClose={() => setShowCart(false)}
        cart={cart}
        onUpdateQuantity={updateQuantity}
        onRemove={removeFromCart}
        onCheckout={() => {
          setShowCart(false);
          navigate(`/store/${slug}/checkout`, { state: { cart, store } });
        }}
        brandColor={brandColor}
        deliveryFee={deliveryFee}
        deliveryCalculatedAtCheckout={advancedDelivery}
      />
<ShareSheet
  open={!!shareTarget}
  onClose={() => setShareTarget(null)}
  url={shareTarget?.url || ""}
  title={shareTarget?.title || ""}
  text={shareTarget?.text}
/>

<div className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
  <StoreContactFooter
    storeName={store.name}
    storeSlug={slug || ""}
    businessModel={
      isDigitalStore
        ? "digital"
        : "product"
    }
    logoUrl={store.logo_url}
    brandColor={brandColor}
    accentColor={accentColor}
    phone={publicPhone || null}
    whatsapp={
      store.whatsapp_number ||
      null
    }
    email={publicEmail || null}
    address={publicAddress || null}
    serviceArea={serviceContent.serviceArea || null}
    openingHours={publicHours || null}
    instagram={
      store.instagram_handle ||
      null
    }
    facebook={
      store.facebook_handle ||
      store.storefront_config
        ?.homepage
        ?.facebook ||
      null
    }
    tiktok={
      store.tiktok_handle ||
      store.storefront_config
        ?.homepage
        ?.tiktok ||
      null
    }
    linkedin={
      store.linkedin_handle ||
      store.storefront_config
        ?.homepage
        ?.linkedin ||
      null
    }
    x={
      store.x_handle ||
      store.twitter_handle ||
      store.storefront_config
        ?.homepage
        ?.x ||
      null
    }
    youtube={
      store.youtube_handle ||
      store.storefront_config
        ?.homepage
        ?.youtube ||
      null
    }
    snapchat={
      store.snapchat_handle ||
      store.storefront_config
        ?.homepage
        ?.snapchat ||
      null
    }
    isPro={isPro}
    onWhatsApp={() =>
      openBusinessWhatsApp()
    }
  />
</div>

    </div>
  );
};

export default Storefront;

