import BusinessDirectory, { directoryUrl, readGroupBusinesses, type GroupBusiness } from "@/components/storefront/BusinessDirectory";
import PersonalWebsite, { readAchievements } from "@/components/storefront/PersonalWebsite";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  BriefcaseBusiness,
  CalendarDays,
  Camera,
  Eye,
  Images,
  LayoutTemplate,
  Loader2,
  LockKeyhole,
  MessageCircle,
  Palette,
  Plus,
  Save,
  Store,
  Trash2,
  Truck,
  UploadCloud,
  X,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/hooks/useStore";
import { useSubscription } from "@/hooks/useSubscription";
import {
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import BillingSection from "@/components/dashboard/BillingSection";
import BankDetailsCard from "@/components/dashboard/BankDetailsCard";
import CustomDomainCard from "@/components/dashboard/CustomDomainCard";
import UpgradeModal from "@/components/dashboard/UpgradeModal";
import FounderProfileSettings from "@/components/dashboard/FounderProfileSettings";
import FulfilmentSettings from "@/components/dashboard/FulfilmentSettings";
import { readFulfilment, serializeFulfilment, validateFulfilment } from "@/lib/fulfilment";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { extractRetailPalette, safeHex } from "@/components/storefront/retailBrand";

const BRAND_COLORS = [
  "#6366F1",
  "#8B5CF6",
  "#EC4899",
  "#EF4444",
  "#F97316",
  "#EAB308",
  "#22C55E",
  "#14B8A6",
  "#06B6D4",
  "#3B82F6",
];

const FREE_GALLERY_LIMIT = 6;
const PRO_GALLERY_LIMIT = 30;
const MAX_GALLERY_FILE_SIZE = 8 * 1024 * 1024;
const MAX_LOGO_FILE_SIZE = 2 * 1024 * 1024;
const MAX_FOUNDER_FILE_SIZE = 5 * 1024 * 1024;
const getFounderDraftKey = (storeId: string) =>
  `storvo-founder-draft-${storeId}`;
const FOUNDER_IMAGE_URL_TTL = 60 * 60 * 24 * 365 * 10;

type StorefrontType = "product" | "digital" | "service";
type PaymentMode =
  | "manual"
  | "paystack"
  | "both";
type GalleryItem = {
  title: string;
  description: string;
  imageUrl: string;
  storagePath?: string;
  productId?: string;
  date: string;
  location: string;
};

type UpcomingEvent = {
  title: string;
  description: string;
  date: string;
  location: string;
};

type StorefrontSection = {
  id: string;
  label: string;
  enabled: boolean;
  order: number;
};

type FounderProfile = {
  enabled: boolean;
  sectionLabel: string;
  name: string;
  role: string;
  imageUrl: string;
  storagePath?: string;
  biography: string;
  quote: string;
  profileUrl: string;
  buttonText: string;
};

type HomepageEditorState = {
  storefrontType: StorefrontType;
  heroHeadline: string;
  heroDescription: string;
  heroImageUrl: string;
  mobileHeroImageUrl: string;
  primaryCta: string;
  secondaryCta: string;
  aboutTitle: string;
  aboutText: string;
  sectionTitle: string;
  sectionSubtitle: string;
  serviceArea: string;
  enquiryButtonText: string;
  showAbout: boolean;
  showTrustStrip: boolean;
  showSearch: boolean;
  showCategories: boolean;
  showFeaturedSection: boolean;
  showGallery: boolean;
  showUpcomingEvents: boolean;
  galleryItems: GalleryItem[];
  upcomingEvents: UpcomingEvent[];
  founder: FounderProfile;
  facebook: string;
  tiktok: string;
  linkedin: string;
  x: string;
  youtube: string;
  snapchat: string;
  sections: StorefrontSection[];
};

const DEFAULT_HOMEPAGE: HomepageEditorState = {
  storefrontType: "product",
  heroHeadline: "",
  heroDescription: "",
  heroImageUrl: "",
  mobileHeroImageUrl: "",
  primaryCta: "Shop now",
  secondaryCta: "Browse products",
  aboutTitle: "About us",
  aboutText: "",
  sectionTitle: "Shop the collection",
  sectionSubtitle: "",
  serviceArea: "",
  enquiryButtonText: "Make an enquiry",
  showAbout: true,
  showTrustStrip: true,
  showSearch: true,
  showCategories: true,
  showFeaturedSection: true,
  showGallery: false,
  showUpcomingEvents: false,
  galleryItems: [],
  upcomingEvents: [],
  founder: {
    enabled: false,
    sectionLabel: "Meet the Founder",
    name: "",
    role: "",
    imageUrl: "",
    storagePath: "",
    biography: "",
    quote: "",
    profileUrl: "",
    buttonText: "Learn more",
  },
  facebook: "",
  tiktok: "",
  linkedin: "",
  x: "",
  youtube: "",
  snapchat: "",
  sections: [],
};

const getNestedValue = (
  source: any,
  paths: string[][],
  fallback = "",
) => {
  for (const path of paths) {
    let value = source;

    for (const key of path) {
      value = value?.[key];
    }

    if (
      typeof value === "string" &&
      value.trim()
    ) {
      return value;
    }
  }

  return fallback;
};

const cleanText = (value: string) =>
  value
    .replace(/â€¦|Â…/g, "…")
    .replace(/â€™|Â’/g, "'")
    .replace(/â€œ|â€|Â“|Â”/g, '"')
    .replace(/â€“|Â–/g, "–")
    .replace(/â€”|Â—/g, "—")
    .replace(/â‚¦|Â₦/g, "₦")
    .replace(/Ourâ\S*/gi, "")
    .replace(/\s+/g, " ")
    .trim();

const trackingFields = [
  { key: "metaPixelId", label: "Meta Pixel ID", placeholder: "123456789012345", pattern: /^\d{5,25}$/ },
  { key: "ga4MeasurementId", label: "GA4 Measurement ID", placeholder: "G-XXXXXXXXXX", pattern: /^G-[A-Z0-9]{4,20}$/ },
  { key: "googleAdsConversionId", label: "Google Ads conversion ID", placeholder: "AW-123456789", pattern: /^AW-\d{5,20}$/ },
  { key: "googleAdsConversionLabel", label: "Google Ads conversion label", placeholder: "Your conversion label", pattern: /^[A-Za-z0-9_-]{1,100}$/ },
] as const;

type TrackingSettings = Record<(typeof trackingFields)[number]["key"], string>;

const StoreSettings = () => {
  const { toast } = useToast();

  const logoInputRef =
    useRef<HTMLInputElement>(null);

  const galleryInputRef =
    useRef<HTMLInputElement>(null);

  const founderInputRef =
    useRef<HTMLInputElement>(null);

  const pendingGalleryIndexRef =
    useRef<number | null>(null);

  const storeContext = useStore() as any;

  const {
    store,
    role,
    loading,
    isOwner,
    loadError,
    retry,
    setStore,
  } = storeContext;
  const [lookbookProducts, setLookbookProducts] = useState<{id: string; name: string; is_active: boolean}[]>([]);
  useEffect(() => {
    let current = true;
    setLookbookProducts([]);
    if (store?.id) void supabase.from("products").select("id,name,is_active").eq("store_id", store.id).order("name").then(({data}) => {
      if (current) setLookbookProducts((data || []).map(p => ({id:p.id,name:p.name,is_active:p.is_active === true})));
    });
    return () => { current = false; };
  }, [store?.id]);

  const {
    subscription,
    refetch: refetchSubscription,
  } = useSubscription(store?.id || null);

  const isPro =
    subscription?.plan === "pro" &&
    subscription?.is_active === true;

  const galleryLimit = isPro
    ? PRO_GALLERY_LIMIT
    : FREE_GALLERY_LIMIT;

  const [saving, setSaving] =
    useState(false);

  const [uploadingLogo, setUploadingLogo] =
    useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);

  const [
    uploadingFounderImage,
    setUploadingFounderImage,
  ] = useState(false);

  const [
    uploadingGalleryIndex,
    setUploadingGalleryIndex,
  ] = useState<number | null>(null);

  const [showUpgrade, setShowUpgrade] =
    useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] =
    useState("");

  const [brandColor, setBrandColor] =
    useState("#6366F1");
  const [retailAccent, setRetailAccent] = useState("#6366F1");
  const [retailColorMode, setRetailColorMode] = useState<"auto" | "manual">("auto");
  const [detectingColors, setDetectingColors] = useState(false);

  const [
    whatsappNumber,
    setWhatsappNumber,
  ] = useState("");

  const [
    instagramHandle,
    setInstagramHandle,
  ] = useState("");

  const [facebook, setFacebook] =
    useState("");
  const [websiteBackground, setWebsiteBackground] = useState("");
  const backgroundHex = websiteBackground.trim().replace(/^#/, "");
  const validBackground = /^[a-f0-9]{6}$/i.test(backgroundHex) ? "#" + backgroundHex.toUpperCase() : "";
  const invalidBackground = Boolean(websiteBackground.trim() && !validBackground);
  const [templatePreview, setTemplatePreview] = useState<"mobile" | "desktop" | null>(null);
  const [personalAchievements, setPersonalAchievements] = useState<ReturnType<typeof readAchievements>>([]);
  const [personalCareer, setPersonalCareer] = useState("");
  const [personalCvUrl, setPersonalCvUrl] = useState("");
  const [personalAbout, setPersonalAbout] = useState("");
  const [personalMilestones, setPersonalMilestones] = useState("");
  const [personalPortraits, setPersonalPortraits] = useState<string[]>([]);
  const [rotatePortraits, setRotatePortraits] = useState(false);
  const [personalTemplate, setPersonalTemplate] = useState("classic");
  const [menuMode, setMenuMode] = useState<"enquiry" | "whatsapp" | null>(null);
  const [groupWebsite, setGroupWebsite] = useState(false);
  const [groupBusinesses, setGroupBusinesses] = useState<GroupBusiness[]>([]);
  const [previewDirectory, setPreviewDirectory] = useState(false);
  const [personalLayout, setPersonalLayout] = useState<"portfolio" | "personal-brand" | null>(null);
  const [tracking, setTracking] = useState<TrackingSettings>({
    metaPixelId: "", ga4MeasurementId: "", googleAdsConversionId: "", googleAdsConversionLabel: "",
  });
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [businessHours, setBusinessHours] = useState("");

  const [tiktok, setTiktok] =
    useState("");

  const [linkedin, setLinkedin] =
    useState("");

  const [xHandle, setXHandle] =
    useState("");

  const [youtube, setYoutube] =
    useState("");
const [snapchat, setSnapchat] =
  useState("");
 const [deliveryFee, setDeliveryFee] =
  useState("");
const [fulfilment,setFulfilment]=useState(()=>readFulfilment(null));

const [paymentMode, setPaymentMode] =
  useState<PaymentMode>("manual");

const [logoUrl, setLogoUrl] =
  useState<string | null>(null);

  const [homepage, setHomepage] =
    useState<HomepageEditorState>(
      DEFAULT_HOMEPAGE,
    );

  useEffect(() => {
    if (!store) {
      return;
    }

    const config =
      store.storefront_config &&
      typeof store.storefront_config ===
        "object"
        ? store.storefront_config
        : {};

    setWebsiteBackground(typeof config.websiteBackground === "string" && /^#[0-9a-f]{6}$/i.test(config.websiteBackground) ? config.websiteBackground : "");
    setPersonalPortraits(Array.isArray(config.personalPortraits) ? config.personalPortraits.filter((url: unknown): url is string => typeof url === "string" && /^https?:\/\//i.test(url)).slice(0, 3) : []);
    setRotatePortraits(config.rotatePortraits === true);
    setPersonalAchievements(readAchievements(config.personalAchievements));
    setPersonalCareer(typeof config.personalCareer === "string" ? config.personalCareer : "");
    setPersonalCvUrl(typeof config.personalCvUrl === "string" ? config.personalCvUrl : "");
    setPersonalAbout(typeof config.personalAbout === "string" ? config.personalAbout : "");
    setPersonalMilestones(Array.isArray(config.personalMilestones) ? config.personalMilestones.filter((entry: unknown) => typeof entry === "string").slice(0, 12).join("\n") : "");
    setPersonalTemplate(config.personalTemplate === "studio" || config.personalTemplate === "archive" ? config.personalTemplate : "classic");
    setMenuMode(config.menuMode === "whatsapp" || config.menuMode === "enquiry" ? config.menuMode : null);
    setGroupWebsite(config.groupWebsite ?? config.category === "business-group");
    setGroupBusinesses(readGroupBusinesses(config.groupBusinesses));
    setPersonalLayout(config.personalLayout === "portfolio" || config.personalLayout === "personal-brand" ? config.personalLayout : null);
    const savedTracking = config.marketingTracking;
    setTracking(Object.fromEntries(trackingFields.map(({ key }) => [
      key, typeof savedTracking?.[key] === "string" ? savedTracking[key] : "",
    ])) as TrackingSettings);

    const configuredType = [config.businessModel, config.business_model, config.storefrontType, config.homepage?.storefrontType, config.storefront?.type, config.storefront?.mode, config.fulfilmentType].find((value) => value === "product" || value === "digital" || value === "service");
    const inferredType: StorefrontType = configuredType || (config.industryKey === "services" ? "service" : "product");
    setBusinessEmail(config.publicContact?.email ?? store.business_email ?? "");
    setBusinessPhone(config.publicContact?.phone ?? store.business_phone ?? store.phone_number ?? "");
    setBusinessAddress(config.publicContact?.address ?? store.business_address ?? "");
    setBusinessHours(config.publicContact?.openingHours ?? store.opening_hours ?? config.homepage?.openingHours ?? "");

    setName(store.name || "");

    setDescription(
      cleanText(store.description || ""),
    );

    setBrandColor(
      store.brand_color || "#6366F1",
    );
    setRetailAccent(safeHex(config.branding?.accentColor || config.accentColor, store.brand_color || "#6366F1"));
    setRetailColorMode(config.branding?.retailColorMode === "manual" ? "manual" : "auto");

    setWhatsappNumber(
      store.whatsapp_number || "",
    );

    setInstagramHandle(
      store.instagram_handle ||
        config.identity?.instagramHandle ||
        "",
    );

    setFacebook(
      config.identity?.facebook || "",
    );

    setTiktok(
      config.identity?.tiktok || "",
    );

    setLinkedin(
      config.identity?.linkedin || "",
    );

    setXHandle(
      config.identity?.x || "",
    );

    setYoutube(
      config.identity?.youtube || "",
    );

    setSnapchat(
      config.identity?.snapchat || "",
    );

    setDeliveryFee(
      store.delivery_fee?.toString() || "0",
    );
    setFulfilment(readFulfilment(config.fulfilment));
setPaymentMode(
  config.payment?.mode === "paystack" ||
    config.payment?.mode === "both"
    ? config.payment.mode
    : "manual",
);
    setLogoUrl(store.logo_url || null);

    setHomepage({
      storefrontType: inferredType,

      heroHeadline: cleanText(
        getNestedValue(config, [
          ["homepage", "heroHeadline"],
          ["hero", "headline"],
          ["heroTitle"],
        ]),
      ),

      heroImageUrl: typeof config.homepage?.heroImageUrl === "string"
        ? config.homepage.heroImageUrl : "",
      mobileHeroImageUrl: typeof config.homepage?.mobileHeroImageUrl === "string"
        ? config.homepage.mobileHeroImageUrl : "",

      heroDescription: cleanText(
        getNestedValue(
          config,
          [
            ["homepage", "heroDescription"],
            ["hero", "description"],
            ["heroDescription"],
          ],
                    store.description || "",
        ),
      ),

      primaryCta: getNestedValue(
        config,
        [
          ["homepage", "primaryCta"],
          ["hero", "primaryCta"],
          ["primaryCta"],
        ],
        inferredType === "service"
          ? "View services"
          : "Shop now",
      ),

      secondaryCta: getNestedValue(
        config,
        [
          ["homepage", "secondaryCta"],
          ["hero", "secondaryCta"],
          ["secondaryCta"],
        ],
        inferredType === "service"
          ? "Make an enquiry"
          : "Browse products",
      ),

      aboutTitle: cleanText(
        getNestedValue(
          config,
          [["homepage", "aboutTitle"]],
          "About us",
        ),
      ),

      aboutText: cleanText(
        getNestedValue(
          config,
          [["homepage", "aboutText"]],
          store.description || "",
        ),
      ),

      sectionTitle: cleanText(
        getNestedValue(
          config,
          [
            ["homepage", "sectionTitle"],
            ["storefront", "sectionTitle"],
          ],
          inferredType === "service"
            ? "Our services"
            : "Shop the collection",
        ),
      ),

      sectionSubtitle: cleanText(
        getNestedValue(config, [
          ["homepage", "sectionSubtitle"],
        ]),
      ),

      serviceArea: cleanText(
        config.homepage?.serviceArea ?? config.serviceArea ?? "",
      ),

      enquiryButtonText: getNestedValue(
        config,
        [["homepage", "enquiryButtonText"]],
        "Make an enquiry",
      ),

      showAbout:
        config.homepage?.showAbout ?? true,

      showTrustStrip:
        config.homepage?.showTrustStrip ??
        config.storefront?.showTrustStrip ??
        true,

      showSearch:
        config.homepage?.showSearch ??
        config.storefront?.showSearch ??
        inferredType !== "service",

      showCategories:
        config.homepage?.showCategories ??
        config.storefront?.showCategories ??
        inferredType !== "service",

      showFeaturedSection:
        config.homepage?.showFeaturedSection ??
        config.storefront?.showFeaturedSection ??
        true,

      showGallery:
        config.homepage?.showGallery ?? false,

      showUpcomingEvents:
        config.homepage?.showUpcomingEvents ?? false,

      galleryItems: Array.isArray(
        config.homepage?.galleryItems,
      )
        ? config.homepage.galleryItems.map(
            (item: GalleryItem) => ({
              ...item,
              title: cleanText(
                item.title || "",
              ),
              description: cleanText(
                item.description || "",
              ),
              location: cleanText(
                item.location || "",
              ),
            }),
          )
        : [],

      upcomingEvents: Array.isArray(
        config.homepage?.upcomingEvents,
      )
        ? config.homepage.upcomingEvents.map(
            (item: UpcomingEvent) => ({
              ...item,
              title: cleanText(
                item.title || "",
              ),
              description: cleanText(
                item.description || "",
              ),
              location: cleanText(
                item.location || "",
              ),
            }),
          )
        : [],

      founder: {
        enabled:
          config.homepage?.founder?.enabled ??
          false,

        sectionLabel: cleanText(
          config.homepage?.founder
            ?.sectionLabel ||
            "Meet the Founder",
        ),

        name: cleanText(
          config.homepage?.founder?.name ||
            "",
        ),

        role: cleanText(
          config.homepage?.founder?.role ||
            "",
        ),

        imageUrl:
          config.homepage?.founder
            ?.imageUrl || "",

        storagePath:
          config.homepage?.founder
            ?.storagePath || "",

        biography: cleanText(
          config.homepage?.founder
            ?.biography || "",
        ),

        quote: cleanText(
          config.homepage?.founder?.quote ||
            "",
        ),

        profileUrl:
          config.homepage?.founder
            ?.profileUrl || "",

        buttonText: cleanText(
          config.homepage?.founder
            ?.buttonText || "Learn more",
        ),
      },

      facebook:
        config.identity?.facebook || "",

      tiktok:
        config.identity?.tiktok || "",

      linkedin:
        config.identity?.linkedin || "",

      x:
        config.identity?.x || "",

      youtube:
        config.identity?.youtube || "",

      snapchat:
        config.identity?.snapchat || "",

      sections: Array.isArray(
        config.homepage?.sections,
      )
        ? config.homepage.sections
        : [],
    });
  }, [store?.id]);

  useEffect(() => {
    if (!store?.id) {
      return;
    }

    try {
      const savedDraft =
        window.localStorage.getItem(
          getFounderDraftKey(store.id),
        );

      if (!savedDraft) {
        return;
      }

      const parsedDraft =
        JSON.parse(savedDraft);

      if (
        parsedDraft &&
        typeof parsedDraft === "object"
      ) {
        setHomepage((previous) => ({
          ...previous,
          founder: {
            ...previous.founder,
            ...parsedDraft,
          },
        }));
      }
    } catch (error) {
      console.error(
        "Founder draft restore failed:",
        error,
      );
    }
  }, [store?.id]);

  useEffect(() => {
    if (!store?.id) {
      return;
    }

    try {
      window.localStorage.setItem(
        getFounderDraftKey(store.id),
        JSON.stringify(
          homepage.founder,
        ),
      );
    } catch (error) {
      console.error(
        "Founder draft save failed:",
        error,
      );
    }
  }, [
    store?.id,
    homepage.founder,
  ]);

  useEffect(() => {
    const storagePath =
      homepage.founder.storagePath;

    if (!storagePath || !store?.id) {
      return;
    }

    let cancelled = false;

    const refreshFounderImageUrl =
      async () => {
        const {
          data,
          error,
        } = await supabase.storage
          .from("store-gallery")
          .createSignedUrl(
            storagePath,
            FOUNDER_IMAGE_URL_TTL,
          );

        if (
          error ||
          cancelled ||
          !data?.signedUrl
        ) {
          if (error) {
            console.error(
              "Founder image URL refresh failed:",
              error,
            );
          }

          return;
        }

        setHomepage((previous) => {
          if (
            previous.founder.storagePath !==
            storagePath
          ) {
            return previous;
          }

          return {
            ...previous,
            founder: {
              ...previous.founder,
              imageUrl:
                data.signedUrl,
            },
          };
        });
      };

    void refreshFounderImageUrl();

    return () => {
      cancelled = true;
    };
  }, [
    store?.id,
    homepage.founder.storagePath,
  ]);

  const updateHomepage = <
    K extends keyof HomepageEditorState,
  >(
    key: K,
    value: HomepageEditorState[K],
  ) => {
    setHomepage((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const updateFounder = <
    K extends keyof FounderProfile,
  >(
    key: K,
    value: FounderProfile[K],
  ) => {
    setHomepage((previous) => ({
      ...previous,
      founder: {
        ...previous.founder,
        [key]: value,
      },
    }));
  };

  const updateGalleryItem = (
    index: number,
    key: keyof GalleryItem,
    value: string,
  ) => {
    setHomepage((previous) => ({
      ...previous,
      galleryItems:
        previous.galleryItems.map(
          (item, itemIndex) =>
            itemIndex === index
              ? {
                  ...item,
                  [key]: value,
                }
              : item,
        ),
    }));
  };

  const addGalleryItem = () => {
    if (
      homepage.galleryItems.length >=
      galleryLimit
    ) {
      if (!isPro) {
        setShowUpgrade(true);
      }

      toast({
        title: "Gallery limit reached",
        description: isPro
          ? `Pro stores can currently add up to ${PRO_GALLERY_LIMIT} images.`
          : `Free stores can add ${FREE_GALLERY_LIMIT} images. Upgrade to Pro for up to ${PRO_GALLERY_LIMIT}.`,
      });

      return;
    }

    setHomepage((previous) => ({
      ...previous,
      showGallery: true,
      galleryItems: [
        ...previous.galleryItems,
        {
          title: "",
          description: "",
          imageUrl: "",
          storagePath: "",
          date: "",
          location: "",
        },
      ],
    }));
  };

  const removeStoredGalleryImage =
    async (storagePath?: string) => {
            if (!storagePath) {
        return;
      }

      const { error } =
        await supabase.storage
          .from("store-gallery")
          .remove([storagePath]);

      if (error) {
        console.error(
          "Gallery image deletion failed:",
          error,
        );
      }
    };

  const removeGalleryItem = async (
    index: number,
  ) => {
    const item =
      homepage.galleryItems[index];

    await removeStoredGalleryImage(
      item?.storagePath,
    );

    setHomepage((previous) => ({
      ...previous,
      galleryItems:
        previous.galleryItems.filter(
          (_, itemIndex) =>
            itemIndex !== index,
        ),
    }));
  };

  const clearGalleryImage = async (
    index: number,
  ) => {
    const item =
      homepage.galleryItems[index];

    await removeStoredGalleryImage(
      item?.storagePath,
    );

    setHomepage((previous) => ({
      ...previous,
      galleryItems:
        previous.galleryItems.map(
          (galleryItem, itemIndex) =>
            itemIndex === index
              ? {
                  ...galleryItem,
                  imageUrl: "",
                  storagePath: "",
                }
              : galleryItem,
        ),
    }));
  };

  const chooseGalleryImage = (
    index: number,
  ) => {
    pendingGalleryIndexRef.current =
      index;

    galleryInputRef.current?.click();
  };

  const handleHeroUpload = async (event: ChangeEvent<HTMLInputElement>, field: "heroImageUrl" | "mobileHeroImageUrl" | "personalPortrait" | "achievement" | "groupBusiness" = "heroImageUrl", achievementIndex?: number) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !store || saving || uploadingHero || (field === "personalPortrait" && personalPortraits.length >= 3)) return;
    const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string>)[file.type];
    if (!extension || file.size > MAX_GALLERY_FILE_SIZE) {
      toast({ title: "Invalid hero image", description: "Choose a JPG, PNG or WebP image up to 8 MB.", variant: "destructive" });
      return;
    }
    setUploadingHero(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Please sign in again.");
      const storagePath = `${user.id}/${store.id}/hero-${crypto.randomUUID()}.${extension}`;
      const bucket = supabase.storage.from("store-gallery");
      const { error } = await bucket.upload(storagePath, file, { upsert: false, contentType: file.type, cacheControl: "3600" });
      if (error) throw error;
      const { data: { publicUrl } } = bucket.getPublicUrl(storagePath);
      if (field === "personalPortrait") setPersonalPortraits((current) => [...current, publicUrl].slice(0, 3));
      else if (field === "achievement") {
        setPersonalAchievements((current) => current.map((entry, index) => index === achievementIndex
          ? { ...entry, photos: [...entry.photos, publicUrl].slice(0, 3) }
          : entry));
      } else if (field === "groupBusiness") {
        setGroupBusinesses((current) => current.map((entry, index) => index === achievementIndex
          ? { ...entry, imageUrl: publicUrl } : entry));
      } else updateHomepage(field, publicUrl);
      if (homepage.storefrontType === "product" && field === "heroImageUrl") updateHomepage("mobileHeroImageUrl", "");
      toast({ title: field === "achievement" ? "Achievement photo uploaded" : field === "groupBusiness" ? "Business image uploaded" : "Hero image uploaded", description: "Save your settings to publish the new image." });
    } catch (error: any) {
      toast({ title: "Upload failed", description: error?.message || "Please try again.", variant: "destructive" });
    } finally {
      setUploadingHero(false);
    }
  };

  const handleGalleryUpload = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file =
      event.target.files?.[0];

    const index =
      pendingGalleryIndexRef.current;

    event.target.value = "";

    if (
      !file ||
      index === null ||
      !store
    ) {
      return;
    }

    if (
      ![
        "image/jpeg",
        "image/png",
        "image/webp",
      ].includes(file.type)
    ) {
      toast({
        title: "Invalid image",
        description:
          "Please upload a JPG, PNG or WebP image.",
        variant: "destructive",
      });

      return;
    }

    if (
      file.size >
      MAX_GALLERY_FILE_SIZE
    ) {
      toast({
        title: "Image too large",
        description:
          "Gallery images must be smaller than 8MB.",
        variant: "destructive",
      });

      return;
    }

    setUploadingGalleryIndex(index);

    try {
      const {
        data: { user },
      } =
        await supabase.auth.getUser();

      if (!user) {
        throw new Error(
          "Your login session has expired.",
        );
      }

      const currentItem =
        homepage.galleryItems[index];

      if (currentItem?.storagePath) {
        await removeStoredGalleryImage(
          currentItem.storagePath,
        );
      }

      const extension =
        file.name
          .split(".")
          .pop()
          ?.toLowerCase() || "jpg";

      const storagePath =
        `${user.id}/${store.id}/` +
        `gallery-${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } =
        await supabase.storage
          .from("store-gallery")
          .upload(storagePath, file, {
            upsert: false,
            cacheControl: "3600",
            contentType:
              file.type ||
              "image/jpeg",
          });

      if (uploadError) {
        throw uploadError;
      }

      const {
        data: { publicUrl },
      } = supabase.storage
        .from("store-gallery")
        .getPublicUrl(storagePath);

      setHomepage((previous) => ({
        ...previous,
        showGallery: true,
        galleryItems:
          previous.galleryItems.map(
            (item, itemIndex) =>
              itemIndex === index
                ? {
                    ...item,
                    imageUrl: publicUrl,
                    storagePath,
                  }
                : item,
          ),
      }));

      toast({
        title: "Gallery image uploaded",
        description:
          "Add its title and details, then save your settings.",
      });
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description:
          error?.message ||
          "The gallery image could not be uploaded.",
        variant: "destructive",
      });
    } finally {
      pendingGalleryIndexRef.current =
        null;

      setUploadingGalleryIndex(null);
    }
  };

  const addUpcomingEvent = () => {
    setHomepage((previous) => ({
      ...previous,
      showUpcomingEvents: true,
      upcomingEvents: [
        ...previous.upcomingEvents,
        {
          title: "",
          description: "",
          date: "",
          location: "",
        },
      ],
    }));
  };

  const updateUpcomingEvent = (
    index: number,
    key: keyof UpcomingEvent,
    value: string,
  ) => {
    setHomepage((previous) => ({
      ...previous,
      upcomingEvents:
        previous.upcomingEvents.map(
          (item, itemIndex) =>
            itemIndex === index
              ? {
                  ...item,
                  [key]: value,
                }
              : item,
        ),
    }));
  };

  const removeUpcomingEvent = (
    index: number,
  ) => {
    setHomepage((previous) => ({
      ...previous,
      upcomingEvents:
        previous.upcomingEvents.filter(
          (_, itemIndex) =>
            itemIndex !== index,
        ),
    }));
  };

  const handleFounderImageUpload =
    async (
      event: ChangeEvent<HTMLInputElement>,
    ) => {
      const file =
        event.target.files?.[0];

      event.target.value = "";

      if (!file || !store) {
        return;
      }

      if (
        ![
          "image/jpeg",
          "image/png",
          "image/webp",
        ].includes(file.type)
      ) {
        toast({
          title: "Invalid image",
          description:
            "Please upload a JPG, PNG or WebP image.",
          variant: "destructive",
        });

        return;
      }

      if (
        file.size >
        MAX_FOUNDER_FILE_SIZE
      ) {
        toast({
          title: "Image too large",
          description:
            "Founder images must be smaller than 5MB.",
          variant: "destructive",
        });

        return;
      }

      setUploadingFounderImage(true);

      try {
        const {
          data: { user },
        } =
          await supabase.auth.getUser();

        if (!user) {
          throw new Error(
            "Your login session has expired.",
          );
        }

        const previousStoragePath =
          homepage.founder.storagePath;

        const extension =
          file.name
            .split(".")
            .pop()
            ?.toLowerCase() ||
          "jpg";

        const storagePath =
          `${user.id}/${store.id}/` +
          `founder-${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } =
          await supabase.storage
            .from("store-gallery")
            .upload(
              storagePath,
              file,
              {
                upsert: false,
                cacheControl: "3600",
                contentType:
                  file.type ||
                  "image/jpeg",
              },
            );

        if (uploadError) {
          throw uploadError;
        }

        const {
          data: signedUrlData,
          error: signedUrlError,
        } = await supabase.storage
          .from("store-gallery")
          .createSignedUrl(
            storagePath,
            FOUNDER_IMAGE_URL_TTL,
          );

        if (
          signedUrlError ||
          !signedUrlData?.signedUrl
        ) {
          await supabase.storage
            .from("store-gallery")
                        .remove([storagePath]);

          throw (
            signedUrlError ||
            new Error(
              "The image uploaded, but its preview URL could not be created.",
            )
          );
        }

        setHomepage((previous) => ({
          ...previous,
          founder: {
            ...previous.founder,
            imageUrl:
              signedUrlData.signedUrl,
            storagePath,
          },
        }));

        if (previousStoragePath) {
          const { error: removeError } =
            await supabase.storage
              .from("store-gallery")
              .remove([
                previousStoragePath,
              ]);

          if (removeError) {
            console.error(
              "Previous founder image deletion failed:",
              removeError,
            );
          }
        }

        toast({
          title: "Profile image uploaded",
          description:
            "The preview is ready. Complete the profile details and save your settings.",
        });
      } catch (error: any) {
        toast({
          title: "Upload failed",
          description:
            error?.message ||
            "The profile image could not be uploaded.",
          variant: "destructive",
        });
      } finally {
        setUploadingFounderImage(
          false,
        );
      }
    };

  const clearFounderImage =
    async () => {
      if (
        homepage.founder.storagePath
      ) {
        const { error } =
          await supabase.storage
            .from("store-gallery")
            .remove([
              homepage.founder
                .storagePath,
            ]);

        if (error) {
          console.error(
            "Founder image deletion failed:",
            error,
          );
        }
      }

      updateFounder("imageUrl", "");
      updateFounder("storagePath", "");
    };

  const handleLogoUpload = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file =
      event.target.files?.[0];

    event.target.value = "";

    if (!file || !store) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file",
        description:
          "Please upload an image file.",
        variant: "destructive",
      });

      return;
    }

    if (
      file.size > MAX_LOGO_FILE_SIZE
    ) {
      toast({
        title: "File too large",
        description:
          "Logo must be smaller than 2MB.",
        variant: "destructive",
      });

      return;
    }

    setUploadingLogo(true);

    try {
      const {
        data: { user },
      } =
        await supabase.auth.getUser();

      if (!user) {
        throw new Error(
          "Your login session has expired.",
        );
      }

      const extension =
        file.name
          .split(".")
          .pop()
          ?.toLowerCase() || "png";

      const filePath =
        `${user.id}/${store.id}/` +
        `logo-${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } =
        await supabase.storage
          .from("store-logos")
          .upload(filePath, file, {
            upsert: false,
            cacheControl: "3600",
            contentType:
              file.type || "image/png",
          });

      if (uploadError) {
        throw uploadError;
      }

      const {
        data: { publicUrl },
      } = supabase.storage
        .from("store-logos")
        .getPublicUrl(filePath);

      setLogoUrl(publicUrl);
      if (homepage.storefrontType === "product") {
        const palette = await extractRetailPalette(file);
        if (palette) {
          setBrandColor(palette.primaryColor);
          setRetailAccent(palette.accentColor);
          setRetailColorMode("auto");
        }
      }

      toast({
        title: "Logo uploaded",
        description:
          "Save your settings to publish this logo.",
      });
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description:
          error?.message ||
          "The logo could not be uploaded.",
        variant: "destructive",
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    if (invalidBackground) {
      toast({ title: "Enter a valid background colour", description: "Use six hex digits, for example #C5A059.", variant: "destructive" });
      return;
    }
    if (!store || uploadingHero || uploadingLogo || detectingColors || uploadingGalleryIndex !== null) {
      return;
    }
    if(homepage.storefrontType==="product"){
      const fee=deliveryFee.trim()===""?0:Number(deliveryFee);
      const error=!Number.isFinite(fee)||fee<0||fee>1000000000||!/^\d+(\.\d{1,2})?$/.test(deliveryFee.trim()||"0") ? "Enter a valid flat delivery fee with up to two decimal places." : fulfilment.mode==="advanced"&&fulfilment.checkoutEnabled&&paymentMode==="paystack" ? "Advanced checkout requires manual payment or both payment options." : validateFulfilment(fulfilment);
      if(error){toast({title:"Check fulfilment settings",description:error,variant:"destructive"});return;}
    }

    const cleanTracking = Object.fromEntries(trackingFields.map(({ key }) => [key, tracking[key].trim()])) as TrackingSettings;
    const invalidTracking = trackingFields.find(({ key, pattern }) => cleanTracking[key] && !pattern.test(cleanTracking[key]));
    if (invalidTracking || Boolean(cleanTracking.googleAdsConversionId) !== Boolean(cleanTracking.googleAdsConversionLabel)) {
      toast({
        title: "Check marketing tracking settings",
        description: invalidTracking ? `Check the format of ${invalidTracking.label}.` : "Enter both the Google Ads conversion ID and label.",
        variant: "destructive",
      });
      return;
    }

    if (businessEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail.trim())) {
      toast({ title: "Invalid business email", description: "Please enter a valid public business email address.", variant: "destructive" });
      return;
    }

    if (!name.trim()) {
      toast({
        title: "Store name required",
        description:
          "Please enter your store or business name.",
        variant: "destructive",
      });

      return;
    }

    const validGalleryItems =
      homepage.galleryItems
        .map((item) => ({
          title: cleanText(
            item.title,
          ),
          description: cleanText(
            item.description,
          ),
          imageUrl:
            item.imageUrl.trim(),
          storagePath:
            item.storagePath || "",
          ...(homepage.storefrontType === "product" ? { productId: item.productId || "" } : {}),
          date: item.date.trim(),
          location: cleanText(
            item.location,
          ),
        }))
        .filter(
          (item) =>
            (homepage.storefrontType === "product" || item.title) &&
            item.imageUrl,
        )
        .slice(0, galleryLimit);

    const validUpcomingEvents =
      homepage.upcomingEvents
        .map((item) => ({
          title: cleanText(
            item.title,
          ),
          description: cleanText(
            item.description,
          ),
          date: item.date.trim(),
          location: cleanText(
            item.location,
          ),
        }))
        .filter(
          (item) =>
            item.title &&
            item.date,
        );

    setSaving(true);

    try {
      if(homepage.storefrontType==="product" && fulfilment.mode==="advanced" && fulfilment.checkoutEnabled){const {error}=await (supabase as any).rpc("storvo_advanced_fulfilment_active",{p_store_id:store.id});if(error)throw new Error("Install the advanced checkout database update before activation.");}
      const previousConfig =
        store.storefront_config &&
        typeof store.storefront_config ===
          "object"
          ? store.storefront_config
          : {};

      const cleanDescription =
        cleanText(description);

      const cleanHomepage = {
        ...homepage,

        heroHeadline: cleanText(
          homepage.heroHeadline,
        ),

        heroDescription: cleanText(
          homepage.heroDescription,
        ),

        primaryCta:
          homepage.primaryCta.trim(),

        secondaryCta:
          homepage.secondaryCta.trim(),

        aboutTitle: cleanText(
          homepage.aboutTitle,
        ),

        aboutText: cleanText(
          homepage.aboutText,
        ),

        sectionTitle: cleanText(
          homepage.sectionTitle,
        ),

        sectionSubtitle: cleanText(
          homepage.sectionSubtitle,
        ),

        serviceArea: cleanText(
          homepage.serviceArea,
        ),

        enquiryButtonText:
          homepage.enquiryButtonText.trim(),

        founder: {
  enabled:
    homepage.founder.enabled,

          sectionLabel: cleanText(
            homepage.founder.sectionLabel,
          ),

          name: cleanText(
            homepage.founder.name,
          ),

          role: cleanText(
            homepage.founder.role,
          ),

          imageUrl:
            homepage.founder.imageUrl.trim(),

          storagePath:
            homepage.founder.storagePath || "",

          biography: cleanText(
            homepage.founder.biography,
          ),

          quote: cleanText(
            homepage.founder.quote,
          ),

          profileUrl:
            homepage.founder.profileUrl.trim(),

          buttonText:
            cleanText(
              homepage.founder.buttonText,
            ) || "Learn more",
        },

        facebook: facebook.trim(),
        tiktok: tiktok.trim(),
        linkedin: linkedin.trim(),
        x: xHandle.trim(),
        youtube: youtube.trim(),
        snapchat: snapchat.trim(),

        showSearch:
          homepage.storefrontType ===
          "service"
            ? false
            : homepage.showSearch,

        showCategories:
          homepage.storefrontType ===
          "service"
            ? false
            : homepage.showCategories,

        showGallery:
          homepage.showGallery &&
          validGalleryItems.length > 0,

        showUpcomingEvents:
          homepage.showUpcomingEvents &&
          validUpcomingEvents.length > 0,

        galleryItems:
          validGalleryItems,

        upcomingEvents:
          validUpcomingEvents,
      };

      if (groupWebsite && groupBusinesses.some((entry) => entry.website.trim() && !directoryUrl(entry.website))) {
        throw new Error("Enter a complete website URL starting with https:// for each business link.");
      }

      const nextStorefrontConfig = {
        ...previousConfig,
        marketingTracking: cleanTracking,
        websiteBackground: validBackground || null,
        personalLayout,
        groupWebsite,
        menuMode: homepage.storefrontType === "service" && !personalLayout && !groupWebsite ? menuMode : null,
        groupBusinesses: readGroupBusinesses(groupBusinesses).filter((entry) => entry.name),
        ...(personalLayout ? {
          personalTemplate, personalPortraits, rotatePortraits,
          personalAchievements: personalAchievements.filter((entry) => entry.title.trim() || entry.date.trim() || entry.caption.trim() || entry.photos.length),
          personalCareer: personalCareer.trim(),
          personalCvUrl: personalCvUrl.trim(),
          personalAbout: personalAbout.trim().slice(0, 6000),
          personalMilestones: personalMilestones.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean).slice(0, 12),
        } : {}),
        ...(homepage.storefrontType==="product"?{fulfilment:serializeFulfilment(fulfilment)}:{}),
        publicContact: {
          ...(previousConfig.publicContact || {}),
          email: businessEmail.trim(),
          phone: businessPhone.trim(),
          address: businessAddress.trim(),
          openingHours: businessHours.trim(),
        },
        businessModel: homepage.storefrontType,
        serviceArea: cleanHomepage.serviceArea,
payment: {
  ...(previousConfig.payment || {}),
  mode: paymentMode,
},
        storefrontType:
          homepage.storefrontType,

        heroTitle:
          cleanHomepage.heroHeadline,

        heroDescription:
          cleanHomepage.heroDescription,

        primaryCta:
          cleanHomepage.primaryCta,

        secondaryCta:
          cleanHomepage.secondaryCta,

        hero: {
          ...(previousConfig.hero || {}),
          headline:
            cleanHomepage.heroHeadline,
          title:
            cleanHomepage.heroHeadline,
          description:
            cleanHomepage.heroDescription,
          subheadline:
            cleanHomepage.heroDescription,
          primaryCta:
            cleanHomepage.primaryCta,
          secondaryCta:
            cleanHomepage.secondaryCta,
        },

        homepage: {
          ...(previousConfig.homepage ||
            {}),
          ...cleanHomepage,
        },

        storefront: {
          ...(previousConfig.storefront ||
            {}),

          type:
            homepage.storefrontType,

          mode:
            homepage.storefrontType,

          sectionTitle:
                      cleanHomepage.sectionTitle,

          showTrustStrip:
            homepage.showTrustStrip,

          showSearch:
            cleanHomepage.showSearch,

          showCategories:
            cleanHomepage.showCategories,

          showFeaturedSection:
            homepage.showFeaturedSection,
        },

        identity: {
          ...(previousConfig.identity ||
            {}),

          storeName: name.trim(),

          description:
            cleanDescription,

          instagramHandle:
            instagramHandle
              .trim()
              .replace(/^@/, ""),

          facebook: facebook.trim(),
          tiktok: tiktok.trim(),
          linkedin: linkedin.trim(),
          x: xHandle.trim(),
          youtube: youtube.trim(),
          snapchat: snapchat.trim(),

          whatsappNumber:
            whatsappNumber.trim(),

          logoUrl,
        },

        branding: {
          ...(previousConfig.branding ||
            {}),
          primaryColor: brandColor,
          ...(homepage.storefrontType === "product" ? { accentColor: retailAccent, retailColorMode } : {}),
        },

        brand: {
          ...(previousConfig.brand ||
            {}),
          primaryColor: brandColor,
          ...(homepage.storefrontType === "product" ? { accentColor: retailAccent } : {}),
        },
      };

      const {
        error,
      } = await supabase
        .from("stores")
        .update({
          name: name.trim(),

          description:
            cleanDescription || null,

          brand_color: brandColor,

          whatsapp_number:
            whatsappNumber.trim() ||
            null,

          instagram_handle:
            instagramHandle
              .trim()
              .replace(/^@/, "") ||
            null,

          delivery_fee:
            homepage.storefrontType ===
            "product"
              ? Number.parseFloat(
                  deliveryFee,
                ) || 0
              : 0,

          logo_url: logoUrl,

          storefront_config:
            nextStorefrontConfig,
        } as any)
        .eq("id", store.id);

      if (error) {
        throw error;
      }

      setHomepage(cleanHomepage);

      if (
        typeof setStore === "function"
      ) {
        setStore((previous: any) => ({
          ...previous,

          name: name.trim(),

          description:
            cleanDescription,

          brand_color: brandColor,

          whatsapp_number:
            whatsappNumber.trim(),

          instagram_handle:
            instagramHandle
              .trim()
              .replace(/^@/, ""),

          delivery_fee:
            homepage.storefrontType ===
            "product"
              ? Number.parseFloat(
                  deliveryFee,
                ) || 0
              : 0,

          logo_url: logoUrl,

          storefront_config:
            nextStorefrontConfig,
        }));
      }

      toast({
        title: "Settings saved",
        description:
          "Your storefront content has been updated.",
      });
    } catch (error: any) {
      toast({
        title: "Error saving",
        description:
          error?.message ||
          "Your settings could not be saved.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const openStorefront = () => {
    if (!store?.slug) {
      return;
    }

    window.open(
      `/store/${store.slug}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  if (!store && loadError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <p role="alert">Storvo couldn’t load your store settings. Check your connection and try again.</p>
        <Button type="button" onClick={retry}>Try again</Button>
      </main>
    );
  }

  if (!store || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <>
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleGalleryUpload}
      />

      <input
        ref={founderInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={
          handleFounderImageUpload
        }
      />

      <SidebarProvider>
        <div className="flex min-h-screen w-full">
          <DashboardSidebar
            store={store}
            role={role}
          />

          <div className="flex flex-1 flex-col">
            <header className="flex h-14 items-center justify-between border-b border-border/60 bg-card px-4">
              <div className="flex items-center">
                <SidebarTrigger className="mr-4" />

                <h2 className="font-display text-lg font-semibold text-foreground">
                  Store Settings
                </h2>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openStorefront}
              >
                <Eye className="mr-2 h-4 w-4" />
                View storefront
              </Button>
            </header>

            <main className="flex-1 bg-background p-4 sm:p-6">
              <div className="mx-auto max-w-4xl space-y-6">
                {isOwner && (
                  <BillingSection
                    subscription={
  subscription as any
}
                    storeId={store.id}
                    onUpgrade={() =>
                      setShowUpgrade(true)
                    }
                    onCancelled={() =>
                      refetchSubscription()
                    }
                  />
                )}

                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Camera className="h-5 w-5 text-primary" />
                      Store Logo
                    </CardTitle>

                    <CardDescription>
                      Upload your store logo.
                      Maximum file size: 2MB.
                    </CardDescription>
                  </CardHeader>

                  <CardContent>
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                      <button
                        type="button"
                        onClick={() =>
                          logoInputRef.current?.click()
                        }
                        className="relative h-28 w-28 overflow-hidden rounded-2xl border-2 border-dashed border-border bg-muted transition hover:border-primary"
                      >
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt="Store logo"
                            className="h-full w-full object-contain p-2"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center">
                            <Store className="h-9 w-9 text-muted-foreground" />
                          </span>
                        )}

                        {uploadingLogo && (
                          <span className="absolute inset-0 flex items-center justify-center bg-background/80">
                            <Loader2 className="h-6 w-6 animate-spin text-primary" />
                          </span>
                        )}
                      </button>

                      <div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            logoInputRef.current?.click()
                          }
                          disabled={
                            uploadingLogo
                          }
                        >
                          <UploadCloud className="mr-2 h-4 w-4" />

                          {uploadingLogo
                            ? "Uploading..."
                            : logoUrl
                              ? "Replace logo"
                              : "Upload logo"}
                        </Button>

                        <p className="mt-2 text-xs text-muted-foreground">
                          JPG, PNG or WebP.
                        </p>
                      </div>

                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={
                          handleLogoUpload
                        }
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Store className="h-5 w-5 text-primary" />
                      General
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="storeName">
                        Store or business name
                      </Label>

                      <Input
                        id="storeName"
                        value={name}
                        onChange={(event) =>
                          setName(
                            event.target.value,
                          )
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="storeDesc">
                        Business description
                      </Label>

                      <Textarea
                        id="storeDesc"
                        value={description}
                        onChange={(event) =>
                          setDescription(
                            event.target.value,
                          )
                        }
                        rows={4}
                        placeholder="Tell customers about your business."
                      />
                    </div>

                    <div className="rounded-lg bg-accent/50 px-3 py-2">
                      <p className="text-xs text-muted-foreground">
                        Store URL:{" "}
                        <span className="font-medium text-primary">
                          app.storvo.co/store/
                          {store.slug}
                        </span>
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <LayoutTemplate className="h-5 w-5 text-primary" />
                      Business type
                    </CardTitle>

                    <CardDescription>
                      Choose how your published website presents your business.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    {homepage.storefrontType !== "digital" && (
                      <>
                        <Label htmlFor="website-type">Website type</Label>
                        <select id="website-type" className="block w-full rounded-md border bg-background p-2"
                          value={personalLayout ?? (groupWebsite && homepage.storefrontType === "service" ? "group" : homepage.storefrontType)}
                          onChange={(event) => {
                            const value = event.target.value;
                            setGroupWebsite(value === "group");
                            setPersonalLayout(value === "portfolio" || value === "personal-brand" ? value : null);
                            setPersonalTemplate("classic");
                            updateHomepage("storefrontType", value === "product" ? "product" : "service");
                          }}>
                          <option value="product">Physical products</option>
                          <option value="service">Service business</option>
                          <option value="group">Business group</option>
                          <option value="portfolio">Portfolio</option>
                          <option value="personal-brand">Personal Brand</option>
                        </select>
                        <p className="text-sm text-muted-foreground">Save settings to apply this layout, then preview your website.</p>
                      </>
                    )}
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4">
                      <BriefcaseBusiness className="h-5 w-5 shrink-0 text-primary" />
                      <div><p className="font-semibold">{personalLayout ? "Personal website" : groupWebsite ? "Business group" : homepage.storefrontType === "service" ? "Service business" : homepage.storefrontType === "digital" ? "Digital products" : "Physical products"}</p><p className="text-sm text-muted-foreground">Your dashboard and website are configured for this business model.</p></div>
                    </div>
                  </CardContent>
                </Card>

                {!personalLayout && !groupWebsite && homepage.storefrontType === "service" && (
                  <Card className="shadow-card">
                    <CardHeader><CardTitle>Menu or catalogue</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      <label htmlFor="menu-mode" className="text-sm font-medium">Customer action</label>
                      <select id="menu-mode" className="block w-full rounded-md border bg-background p-2" value={menuMode ?? ""}
                        onChange={(event) => setMenuMode(event.target.value === "whatsapp" ? "whatsapp" : event.target.value === "enquiry" ? "enquiry" : null)}>
                        <option value="">Use the standard service layout</option>
                        <option value="enquiry">Show a menu with item enquiries</option>
                        <option value="whatsapp">Show a menu with WhatsApp order requests</option>
                      </select>
                      <p className="text-sm text-muted-foreground">Manage menu items, photos and optional prices in Services. WhatsApp orders require a business WhatsApp number.</p>
                    </CardContent>
                  </Card>
                )}

                {!personalLayout && groupWebsite && homepage.storefrontType === "service" && (
                  <Card className="shadow-card">
                    <CardHeader>
                      <CardTitle>Our Businesses</CardTitle>
                      <CardDescription>Add the businesses that visitors can explore from your group website.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {groupBusinesses.map((entry, index) => (
                        <fieldset key={entry.id} className="space-y-3 rounded-lg border p-4">
                          <legend className="px-1 text-sm font-semibold">{entry.name || "New business"}</legend>
                          {(["name", "description", "website", "whatsapp"] as const).map((field) => (
                            <label key={field} className="block space-y-1 text-sm">
                              <span>{{ name: "Business name", description: "Short description", website: "Website URL (include https://)", whatsapp: "WhatsApp number with country code (optional)" }[field]}</span>
                              <Input value={entry[field]} maxLength={field === "description" ? 400 : field === "name" ? 100 : 500}
                                aria-invalid={field === "website" && Boolean(entry.website.trim() && !directoryUrl(entry.website))}
                                onChange={(event) => {
                                  const value = event.target.value;
                                  setGroupBusinesses((current) => current.map((item) => item.id === entry.id ? { ...item, [field]: value } : item));
                                }} />
                            </label>
                          ))}
                          {entry.imageUrl && <img src={entry.imageUrl} alt="" className="h-24 max-w-full rounded-lg object-contain" />}
                          <label className="block space-y-1 text-sm">
                            <span>Logo or cover photo</span>
                            <Input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving || uploadingHero}
                              onChange={(event) => handleHeroUpload(event, "groupBusiness", index)} />
                          </label>
                          {entry.imageUrl && <Button type="button" variant="ghost" disabled={saving || uploadingHero}
                            onClick={() => setGroupBusinesses((current) => current.map((item) => item.id === entry.id ? { ...item, imageUrl: "" } : item))}>Remove photo</Button>}
                          <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={entry.visible} onChange={(event) => {
                              const visible = event.target.checked;
                              setGroupBusinesses((current) => current.map((item) => item.id === entry.id ? { ...item, visible } : item));
                            }} />
                            Show on website
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {([-1, 1] as const).map((offset) => (
                              <Button key={offset} type="button" variant="outline" size="sm"
                                disabled={saving || uploadingHero || index + offset < 0 || index + offset >= groupBusinesses.length}
                                onClick={() => setGroupBusinesses((current) => {
                                  const reordered = [...current];
                                  [reordered[index], reordered[index + offset]] = [reordered[index + offset], reordered[index]];
                                  return reordered;
                                })}>{offset < 0 ? "Move up" : "Move down"}</Button>
                            ))}
                            <Button type="button" variant="ghost" size="sm" disabled={saving || uploadingHero}
                              onClick={() => setGroupBusinesses((current) => current.filter((item) => item.id !== entry.id))}>Remove business</Button>
                          </div>
                        </fieldset>
                      ))}
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" disabled={saving || uploadingHero || groupBusinesses.length >= 24}
                          onClick={() => setGroupBusinesses((current) => [...current, { id: crypto.randomUUID(), name: "", description: "", website: "", imageUrl: "", whatsapp: "", visible: true }])}>Add business</Button>
                        <Button type="button" variant="outline" aria-pressed={previewDirectory}
                          onClick={() => setPreviewDirectory((current) => !current)}>{previewDirectory ? "Hide directory preview" : "Preview directory"}</Button>
                      </div>
                      {previewDirectory && (groupBusinesses.some((entry) => entry.visible && entry.name.trim())
                        ? <BusinessDirectory entries={readGroupBusinesses(groupBusinesses)} preview />
                        : <p className="text-sm text-muted-foreground">Add a visible business with a name to see it here.</p>)}
                    </CardContent>
                  </Card>
                )}

                {personalLayout && (
                  <Card className="shadow-card">
                    <CardHeader>
                      <CardTitle>Website templates</CardTitle>
                      <CardDescription>Choose a layout and template, then save settings to apply it to your website.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <Label htmlFor="personal-layout">Layout</Label>
                      <select id="personal-layout" className="block rounded-md border bg-background p-2" value={personalLayout}
                        onChange={(event) => { setPersonalLayout(event.target.value === "portfolio" ? "portfolio" : "personal-brand"); setPersonalTemplate("classic"); }}>
                        <option value="portfolio">Portfolio</option>
                        <option value="personal-brand">Personal Brand</option>
                      </select>
                      <fieldset className="pt-3">
                        <legend className="text-sm font-semibold">Template</legend>
                        <div className="mt-2 grid gap-3 sm:grid-cols-2">
                          {(personalLayout === "portfolio"
                            ? [{ value: "classic", title: "Gallery", detail: "Portrait and a grid of selected projects.", colour: "#E8EDF7" }, { value: "archive", title: "Archive", detail: "A dark, wide-format list with room for project stories.", colour: "#262B28" }]
                            : [{ value: "classic", title: "Editorial", detail: "A full-height portrait alongside your introduction.", colour: "#102653" }, { value: "studio", title: "Studio", detail: "A centred portrait and warm, colourful composition.", colour: "#E6A472" }]
                          ).map((option) => (
                            <button key={option.value} type="button" aria-pressed={personalTemplate === option.value}
                              className={"rounded-xl border p-4 text-left " + (personalTemplate === option.value ? "border-primary bg-primary/5" : "border-border")}
                              onClick={() => setPersonalTemplate(option.value)}>
                              <span aria-hidden="true" className="mb-3 block h-2 w-10 rounded-full" style={{ backgroundColor: option.colour }} />
                              <span className="block font-semibold">{option.title}</span>
                              <span className="mt-1 block text-sm text-muted-foreground">{option.detail}</span>
                            </button>
                          ))}
                        </div>
                      </fieldset>
                      <div className="flex flex-wrap gap-2 pt-3">
                        <Button type="button" variant="outline" aria-pressed={templatePreview === "mobile"}
                          onClick={() => setTemplatePreview(templatePreview === "mobile" ? null : "mobile")}>Mobile preview</Button>
                        <Button type="button" variant="outline" aria-pressed={templatePreview === "desktop"}
                          onClick={() => setTemplatePreview(templatePreview === "desktop" ? null : "desktop")}>Desktop preview</Button>
                      </div>
                      {templatePreview && (
                        <div className="overflow-auto rounded-lg border">
                          <div className={templatePreview === "mobile" ? "mx-auto max-w-[390px]" : "min-w-[800px]"}>
                            <PersonalWebsite preview={templatePreview} layout={personalLayout} template={personalTemplate}
                              name={name.trim() || "Your name"} logo={logoUrl} image={homepage.heroImageUrl}
                              introduction={homepage.heroDescription} background={validBackground} accent={brandColor}
                              extraImages={personalPortraits} work={homepage.galleryItems} />
                          </div>
                        </div>
                      )}
                      <div className="space-y-2 pt-4">
                        <Label htmlFor="personal-about-page">About Me page</Label>
                        <p className="text-sm text-muted-foreground">Add a longer bio to publish a separate About Me view.</p>
                        <Textarea id="personal-about-page" value={personalAbout} maxLength={6000} rows={6}
                          onChange={(event) => setPersonalAbout(event.target.value)} />
                      </div>
                      <fieldset className="space-y-4 border-t pt-4">
                        <legend className="text-sm font-semibold">Milestones &amp; achievements with photos</legend>
                        {personalAchievements.map((entry, index) => (
                          <div key={index} className="space-y-3 rounded-lg border p-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold">Achievement {index + 1}</p>
                              <Button type="button" variant="ghost" size="sm" disabled={saving || uploadingHero}
                                onClick={() => setPersonalAchievements((current) => current.filter((_, position) => position !== index))}>Remove achievement</Button>
                            </div>
                            {(["title", "date", "caption"] as const).map((field) => (
                              <label key={field} className="block space-y-1 text-sm">
                                <span className="capitalize">{field}</span>
                                <Input value={entry[field]} maxLength={field === "title" ? 120 : field === "date" ? 60 : 600}
                                  onChange={(event) => {
                                    const value = event.target.value;
                                    setPersonalAchievements((current) => current.map((item, position) => position === index ? { ...item, [field]: value } : item));
                                  }} />
                              </label>
                            ))}
                            <div className="flex flex-wrap gap-3">
                              {entry.photos.map((photo, photoIndex) => (
                                <div key={photo} className="w-24">
                                  <img src={photo} alt={"Achievement photo " + (photoIndex + 1)} className="aspect-square w-full rounded object-contain" />
                                  <Button type="button" variant="ghost" size="sm" disabled={saving || uploadingHero}
                                    onClick={() => setPersonalAchievements((current) => current.map((item, position) => position === index
                                      ? { ...item, photos: item.photos.filter((url) => url !== photo) }
                                      : item))}>Remove</Button>
                                </div>
                              ))}
                            </div>
                            <label className="block space-y-1 text-sm">
                              <span>Add a photo ({entry.photos.length}/3)</span>
                              <Input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving || uploadingHero || entry.photos.length >= 3}
                                onChange={(event) => handleHeroUpload(event, "achievement", index)} />
                            </label>
                          </div>
                        ))}
                        <Button type="button" variant="outline" disabled={saving || uploadingHero || personalAchievements.length >= 12}
                          onClick={() => setPersonalAchievements((current) => [...current, { title: "", date: "", caption: "", photos: [] }])}>Add achievement</Button>
                      </fieldset>
                      <div className="space-y-2 border-t pt-4">
                        <Label htmlFor="personal-career">Career page</Label>
                        <Textarea id="personal-career" value={personalCareer} maxLength={6000} rows={5} onChange={(event) => setPersonalCareer(event.target.value)} />
                        <Label htmlFor="personal-cv">Public CV link (optional)</Label>
                        <Input id="personal-cv" value={personalCvUrl} maxLength={1000} onChange={(event) => setPersonalCvUrl(event.target.value)} />
                      </div>
                      <div className="space-y-2 pt-4">
                        <Label htmlFor="personal-milestones">Milestones</Label>
                        <p className="text-sm text-muted-foreground">Enter up to 12 milestones, one per line, in the order you want them displayed. You can include a year or date.</p>
                        <Textarea id="personal-milestones" value={personalMilestones} maxLength={4000} rows={4}
                          onChange={(event) => setPersonalMilestones(event.target.value)} />
                      </div>
                    </CardContent>
                  </Card>
                )}
                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <LayoutTemplate className="h-5 w-5 text-primary" />
                      Homepage Content
                    </CardTitle>

                    <CardDescription>
                      Edit Storvo&apos;s generated
                      wording at any time.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-5">
                    {(homepage.storefrontType === "service" || homepage.storefrontType === "product") && (
                      <div className="space-y-3 rounded-xl border border-border p-4">
                        <Label htmlFor="websiteHeroImage">{personalLayout ? "Featured portrait" : homepage.storefrontType === "product" ? "Store banner (optional)" : "Website hero image"}</Label>
                        <p className="text-sm text-muted-foreground">{homepage.storefrontType === "product" ? "Upload one image for all devices. JPG, PNG or WebP, up to 8 MB. Keep the subject near the centre." : "Choose a photo that represents your business. Recommended 1600 × 1200 pixels, JPG, PNG or WebP, up to 8 MB."}</p>
                        {(homepage.heroImageUrl || (homepage.storefrontType === "product" && homepage.mobileHeroImageUrl)) && (
                          <img src={homepage.heroImageUrl || homepage.mobileHeroImageUrl} alt="Website hero preview" className="aspect-[4/3] w-full max-w-lg rounded-xl border object-cover" />
                        )}
                        {personalLayout && <p className="text-sm text-muted-foreground">Use a vertical portrait with your face near the centre. It fills the first screen on mobile.</p>}
                        <Input id="websiteHeroImage" type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingHero || saving} onChange={(event) => handleHeroUpload(event)} />
                        {uploadingHero && <p className="text-sm text-muted-foreground">Uploading image…</p>}
                        {personalLayout && (
                          <div className="space-y-3 border-t pt-4">
                            <Label htmlFor="extra-portrait">Additional portraits ({personalPortraits.length}/3)</Label>
                            <div className="flex flex-wrap gap-3">
                              {personalPortraits.map((url, index) => (
                                <div key={url} className="w-24">
                                  <img src={url} alt={"Portrait " + (index + 2)} className="aspect-square w-full rounded object-cover" />
                                  <Button type="button" variant="ghost" size="sm" disabled={saving}
                                    onClick={() => setPersonalPortraits((current) => current.filter((value) => value !== url))}>Remove</Button>
                                </div>
                              ))}
                            </div>
                            <Input id="extra-portrait" type="file" accept="image/jpeg,image/png,image/webp"
                              disabled={uploadingHero || saving || personalPortraits.length >= 3}
                              onChange={(event) => handleHeroUpload(event, "personalPortrait")} />
                            <label className="flex items-center gap-2 text-sm">
                              <input type="checkbox" checked={rotatePortraits}
                                onChange={(event) => setRotatePortraits(event.target.checked)} />
                              Automatically rotate portraits
                            </label>
                          </div>
                        )}
                        {(homepage.heroImageUrl || (homepage.storefrontType === "product" && homepage.mobileHeroImageUrl)) && (
                          <Button type="button" variant="outline" disabled={uploadingHero || saving} onClick={() => { updateHomepage("heroImageUrl", ""); if (homepage.storefrontType === "product") updateHomepage("mobileHeroImageUrl", ""); }}>Remove hero image</Button>
                        )}
                        <p className="text-xs text-muted-foreground">{homepage.storefrontType === "product" ? "Save settings to publish. If omitted, Storvo uses photos from your lookbook or products automatically." : "Save settings to publish. Without a hero photo, your website uses an available gallery image or a compact business highlights panel."}</p>
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="heroHeadline">
                        Main headline
                      </Label>

                      <Input
                        id="heroHeadline"
                        value={
                          homepage.heroHeadline
                        }
                        onChange={(event) =>
                          updateHomepage(
                            "heroHeadline",
                            event.target.value,
                          )
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="heroDescription">
                        Homepage introduction
                      </Label>

                      <Textarea
                        id="heroDescription"
                        value={
                          homepage.heroDescription
                        }
                        onChange={(event) =>
                          updateHomepage(
                            "heroDescription",
                            event.target.value,
                          )
                        }
                        rows={3}
                        placeholder="Keep this short and focused."
                      />

                      <p className="text-xs text-muted-foreground">
                        Keep the homepage
                        introduction to roughly
                        25–35 words.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="primaryCta">
                          Main button text
                        </Label>

                        <Input
                          id="primaryCta"
                          value={
                            homepage.primaryCta
                          }
                          onChange={(event) =>
                            updateHomepage(
                              "primaryCta",
                              event.target.value,
                            )
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="secondaryCta">
                          Second button text
                        </Label>

                        <Input
                          id="secondaryCta"
                          value={
                            homepage.secondaryCta
                          }
                          onChange={(event) =>
                            updateHomepage(
                              "secondaryCta",
                              event.target.value,
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="sectionTitle">
                          Main section title
                        </Label>

                        <Input
                          id="sectionTitle"
                          value={
                            homepage.sectionTitle
                          }
                          onChange={(event) =>
                            updateHomepage(
                              "sectionTitle",
                              event.target.value,
                            )
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="sectionSubtitle">
                          Section introduction
                        </Label>

                        <Input
                          id="sectionSubtitle"
                          value={
                            homepage.sectionSubtitle
                          }
                          onChange={(event) =>
                            updateHomepage(
                              "sectionSubtitle",
                              event.target.value,
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="border-t border-border pt-5">
                      <div className="mb-4 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold">
                            About section
                          </p>

                          <p className="text-sm text-muted-foreground">
                            Longer text will be
                            shortened on the
                            storefront with a Read
                            more button.
                          </p>
                        </div>

                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={
                              homepage.showAbout
                            }
                            onChange={(event) =>
                              updateHomepage(
                                "showAbout",
                                event.target
                                  .checked,
                              )
                            }
                          />
                          Show
                        </label>
                      </div>

                      {homepage.showAbout && (
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor="aboutTitle">
                              About heading
                            </Label>

                            <Input
                              id="aboutTitle"
                              value={
                                homepage.aboutTitle
                              }
                              onChange={(event) =>
                                updateHomepage(
                                  "aboutTitle",
                                  event.target
                                    .value,
                                )
                              }
                            />
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="aboutText">
                              About text
                            </Label>

                            <Textarea
                              id="aboutText"
                              value={
                                homepage.aboutText
                              }
                              onChange={(event) =>
                                updateHomepage(
                                  "aboutText",
                                  event.target
                                    .value,
                                )
                              }
                              rows={7}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {homepage.storefrontType ===
                      "service" && (
                      <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="serviceArea">
                            Service area
                          </Label>

                          <Input
                            id="serviceArea"
                            value={
                              homepage.serviceArea
                            }
                            onChange={(event) =>
                              updateHomepage(
                                "serviceArea",
                                event.target
                                  .value,
                              )
                            }
                            placeholder="Example: Lagos, Nigeria"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="enquiryButtonText">
                            Enquiry button
                          </Label>

                          <Input
                            id="enquiryButtonText"
                            value={
                              homepage.enquiryButtonText
                            }
                            onChange={(event) =>
                              updateHomepage(
                                "enquiryButtonText",
                                event.target
                                  .value,
                              )
                            }
                          />
                        </div>
                      </div>
                    )}

                    <div className="border-t border-border pt-5">
                      <p className="font-semibold">
                        Homepage sections
                      </p>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {[
                          {
                            key: "showTrustStrip" as const,
                            label:
                              homepage.storefrontType === "service" ? "Trust information and Why choose us" : "Trust information",
                          },
                          {
                            key: "showFeaturedSection" as const,
                            label:
                              homepage.storefrontType ===
                              "service"
                                ? "Services section"
                                : "Featured products",
                          },
                          {
                            key: "showSearch" as const,
                            label:
                              "Product search",
                            disabled:
                              homepage.storefrontType ===
                              "service",
                          },
                          {
                            key: "showCategories" as const,
                            label:
                              "Product categories",
                            disabled:
                              homepage.storefrontType ===
                              "service",
                          },
                        ].map((option) => (
                          <label
                            key={option.key}
                            className={`flex items-center gap-3 rounded-xl border border-border p-3 ${
                              option.disabled
                                ? "opacity-50"
                                : "cursor-pointer"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={
                                option.disabled
                                  ? false
                                  : homepage[
                                      option.key
                                    ]
                              }
                              disabled={
                                option.disabled
                              }
                              onChange={(event) =>
                                updateHomepage(
                                  option.key,
                                  event.target
                                    .checked,
                                )
                              }
                            />

                            <span className="text-sm font-medium">
                              {option.label}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {homepage.storefrontType ===
                  "service" && (
                  <FounderProfileSettings
                    isPro={isPro}
                    founder={homepage.founder}
                    uploadingFounderImage={
                      uploadingFounderImage
                    }
                    onUpdate={updateFounder}
                    onChooseImage={() =>
                      founderInputRef.current?.click()
                    }
                    onClearImage={() =>
                      void clearFounderImage()
                    }
                    onUpgrade={() =>
                      setShowUpgrade(true)
                    }
                  />
                )}

                <Card className="shadow-card">
                  <CardHeader>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <Images className="h-5 w-5 text-primary" />
                          {homepage.storefrontType === "product" ? "Lookbook / brand gallery" : "Gallery"}
                        </CardTitle>

                        <CardDescription>
                          {homepage.storefrontType === "product" ? "Add lifestyle and brand photos. They appear on your homepage and can become your automatic banner. Add sellable items separately under Products." : "Add past events, dishes, vehicles, properties or completed projects."}
                        </CardDescription>
                      </div>

                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={
                            homepage.showGallery
                          }
                          onChange={(event) =>
                            updateHomepage(
                              "showGallery",
                              event.target
                                .checked,
                            )
                          }
                        />
                        Show gallery
                      </label>
                    </div>
                  </CardHeader>
                                    <CardContent className="space-y-5">
                    <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-semibold">
                          {
                            homepage.galleryItems
                              .length
                          }{" "}
                          of {galleryLimit} images
                          used
                        </p>

                        <p className="mt-1 text-xs text-muted-foreground">
                          {isPro
                            ? "Pro gallery capacity is active."
                            : `Free includes ${FREE_GALLERY_LIMIT} images. Pro includes up to ${PRO_GALLERY_LIMIT}.`}
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        onClick={addGalleryItem}
                      >
                        {!isPro &&
                        homepage.galleryItems
                          .length >=
                          FREE_GALLERY_LIMIT ? (
                          <LockKeyhole className="mr-2 h-4 w-4" />
                        ) : (
                          <Plus className="mr-2 h-4 w-4" />
                        )}

                        Add gallery item
                      </Button>
                    </div>

                    {homepage.galleryItems.map(
                      (item, index) => (
                        <div
                          key={index}
                          className="rounded-2xl border border-border p-4"
                        >
                          <div className="flex items-center justify-between">
                            <p className="font-semibold">
                              Gallery item{" "}
                              {index + 1}
                            </p>

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                void removeGalleryItem(
                                  index,
                                )
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>

                          <div className="mt-4">
                            {item.imageUrl ? (
                              <div className="relative overflow-hidden rounded-2xl border border-border bg-muted">
                                <img
                                  src={
                                    item.imageUrl
                                  }
                                  alt={
                                    item.title ||
                                    `Gallery item ${
                                      index + 1
                                    }`
                                  }
                                  className="aspect-[16/10] w-full object-cover"
                                />

                                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-black/65 p-3">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    onClick={() =>
                                      chooseGalleryImage(
                                        index,
                                      )
                                    }
                                    disabled={
                                      uploadingGalleryIndex ===
                                      index
                                    }
                                  >
                                    {uploadingGalleryIndex ===
                                    index ? (
                                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                      <UploadCloud className="mr-2 h-4 w-4" />
                                    )}

                                    Replace
                                  </Button>

                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="destructive"
                                    onClick={() =>
                                      void clearGalleryImage(
                                        index,
                                      )
                                    }
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  chooseGalleryImage(
                                    index,
                                  )
                                }
                                disabled={
                                  uploadingGalleryIndex ===
                                  index
                                }
                                className="flex min-h-48 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-muted/30 p-6 text-center transition hover:border-primary disabled:opacity-60"
                              >
                                {uploadingGalleryIndex ===
                                index ? (
                                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                ) : (
                                  <UploadCloud className="h-8 w-8 text-primary" />
                                )}

                                <span className="mt-3 font-semibold">
                                  Upload image
                                </span>

                                <span className="mt-1 text-xs text-muted-foreground">
                                  JPG, PNG or WebP.
                                  Maximum 8MB.
                                </span>
                              </button>
                            )}
                          </div>

                          <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                              <Label>
                                Title
                              </Label>

                              <Input
                                value={
                                  item.title
                                }
                                onChange={(
                                  event,
                                ) =>
                                  updateGalleryItem(
                                    index,
                                    "title",
                                    event.target
                                      .value,
                                  )
                                }
                                placeholder={homepage.storefrontType === "product" ? "Optional photo caption" : "Luxury wedding at Eko Hotel"}
                              />
                            </div>
                            {homepage.storefrontType === "product" && <div className="space-y-2">
                              <Label>Link to a product (optional)</Label>
                              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={item.productId || ""} onChange={event => updateGalleryItem(index, "productId", event.target.value)}>
                                <option value="">Photo only — no product link</option>
                                {item.productId && !lookbookProducts.some(p => p.id === item.productId && p.is_active) && <option value={item.productId}>Previously linked product (unavailable)</option>}
                                {lookbookProducts.filter(p=>p.is_active).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                              </select>
                              <p className="text-xs text-muted-foreground">Choose a published product to make this photo shoppable. If you have none, add a product first.</p>
                            </div>}

                            {homepage.storefrontType !== "product" && <><div className="space-y-2">
                              <Label>
                                Date
                              </Label>

                              <Input
                                value={
                                  item.date
                                }
                                onChange={(
                                  event,
                                ) =>
                                  updateGalleryItem(
                                    index,
                                    "date",
                                    event.target
                                      .value,
                                  )
                                }
                                placeholder="May 2026"
                              />
                            </div></>}

                            {homepage.storefrontType !== "product" && <div className="space-y-2 sm:col-span-2">
                              <Label>
                                Location
                              </Label>

                              <Input
                                value={
                                  item.location
                                }
                                onChange={(
                                  event,
                                ) =>
                                  updateGalleryItem(
                                    index,
                                    "location",
                                    event.target
                                      .value,
                                  )
                                }
                                placeholder="Lagos, Nigeria"
                              />
                            </div>}
                          </div>

                          <div className="mt-4 space-y-2">
                            <Label>
                              Short description
                            </Label>

                            <Textarea
                              value={
                                item.description
                              }
                              onChange={(
                                event,
                              ) =>
                                updateGalleryItem(
                                  index,
                                  "description",
                                  event.target
                                    .value,
                                )
                              }
                              rows={2}
                              placeholder="A short description of this event or project."
                            />
                          </div>
                        </div>
                      ),
                    )}

                    {homepage.galleryItems
                      .length === 0 && (
                      <div className="rounded-2xl border border-dashed border-border p-8 text-center">
                        <Images className="mx-auto h-8 w-8 text-muted-foreground" />

                        <p className="mt-3 font-semibold">
                          No gallery images yet
                        </p>

                        <p className="mt-1 text-sm text-muted-foreground">
                          Add your first event,
                          dish, vehicle, property
                          or project image.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {homepage.storefrontType ===
                  "service" && (
                  <Card className="shadow-card">
                    <CardHeader>
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <CardTitle className="flex items-center gap-2 text-lg">
                            <CalendarDays className="h-5 w-5 text-primary" />
                            Upcoming Events
                          </CardTitle>

                          <CardDescription>
                            Add launches,
                            workshops,
                            exhibitions, open days
                            or other public
                            events.
                          </CardDescription>
                        </div>

                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={
                              homepage.showUpcomingEvents
                            }
                            onChange={(event) =>
                              updateHomepage(
                                "showUpcomingEvents",
                                event.target
                                  .checked,
                              )
                            }
                          />
                          Show events
                        </label>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {homepage.upcomingEvents.map(
                        (item, index) => (
                          <div
                            key={index}
                            className="rounded-2xl border border-border p-4"
                          >
                            <div className="flex items-center justify-between">
                              <p className="font-semibold">
                                Event {index + 1}
                              </p>

                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  removeUpcomingEvent(
                                    index,
                                  )
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>

                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                              <div className="space-y-2">
                                <Label>
                                  Event title
                                </Label>

                                <Input
                                  value={
                                    item.title
                                  }
                                  onChange={(
                                    event,
                                  ) =>
                                    updateUpcomingEvent(
                                      index,
                                      "title",
                                      event.target
                                        .value,
                                    )
                                  }
                                />
                              </div>

                              <div className="space-y-2">
                                <Label>
                                  Date
                                </Label>

                                <Input
                                  type="date"
                                  value={
                                    item.date
                                  }
                                  onChange={(
                                    event,
                                  ) =>
                                    updateUpcomingEvent(
                                      index,
                                      "date",
                                      event.target
                                        .value,
                                    )
                                  }
                                />
                              </div>

                              <div className="space-y-2 sm:col-span-2">
                                <Label>
                                  Location
                                </Label>

                                <Input
                                  value={
                                    item.location
                                  }
                                  onChange={(
                                    event,
                                  ) =>
                                    updateUpcomingEvent(
                                      index,
                                      "location",
                                      event.target
                                        .value,
                                    )
                                  }
                                  placeholder="Venue or online"
                                />
                              </div>
                            </div>

                            <div className="mt-4 space-y-2">
                              <Label>
                                Short description
                              </Label>

                              <Textarea
                                value={
                                  item.description
                                }
                                onChange={(
                                  event,
                                ) =>
                                  updateUpcomingEvent(
                                    index,
                                    "description",
                                    event.target
                                                                          .value,
                                  )
                                }
                                rows={2}
                              />
                            </div>
                          </div>
                        ),
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        onClick={
                          addUpcomingEvent
                        }
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Add upcoming event
                      </Button>
                    </CardContent>
                  </Card>
                )}

                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Palette className="h-5 w-5 text-primary" />
                      Brand Colour
                    </CardTitle>

                    <CardDescription>
                      This colour is used
                      throughout your
                      storefront.
                    </CardDescription>
                  </CardHeader>

                  <CardContent>
                    <div className="flex flex-wrap gap-3">
                      {BRAND_COLORS.map(
                        (color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => { setBrandColor(color); setRetailColorMode("manual"); }}
                            className={`h-10 w-10 rounded-xl border-2 transition ${
                              brandColor ===
                              color
                                ? "scale-110 border-foreground shadow-md"
                                : "border-transparent"
                            }`}
                            style={{
                              backgroundColor:
                                color,
                            }}
                            aria-label={`Use ${color}`}
                          />
                        ),
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-3">
                      <Label htmlFor="customColor">
                        Custom:
                      </Label>

                      <input
                        type="color"
                        value={brandColor}
                        onChange={(event) => { setBrandColor(event.target.value); setRetailColorMode("manual"); }}
                        className="h-9 w-9"
                      />

                      <Input
                        id="customColor"
                        value={brandColor}
                        onChange={(event) => { setBrandColor(event.target.value); setRetailColorMode("manual"); }}
                        className="w-32 font-mono text-sm"
                        maxLength={7}
                      />
                    </div>
                    {homepage.storefrontType === "product" && (
                      <div className="mt-4 space-y-3">
                        <div className="flex items-center gap-3">
                          <Label htmlFor="retailAccent">Accent colour</Label>
                          <input id="retailAccent" type="color" value={retailAccent} onChange={(event) => { setRetailAccent(event.target.value); setRetailColorMode("manual"); }} />
                        </div>
                        <Button type="button" variant="outline" disabled={!logoUrl || detectingColors || saving || uploadingLogo} onClick={async () => {
                          if (!logoUrl) return;
                          setDetectingColors(true);
                          try {
                            const palette = await extractRetailPalette(logoUrl);
                            if (!palette) { toast({ title: "Could not detect logo colours", description: "Choose your brand colours manually or upload your logo again." }); return; }
                            setBrandColor(palette.primaryColor); setRetailAccent(palette.accentColor); setRetailColorMode("auto");
                            toast({ title: "Brand colours detected", description: "Save settings to publish." });
                          } finally { setDetectingColors(false); }
                        }}>{detectingColors ? "Detecting colours…" : "Use colours from my logo"}</Button>
                        <p className="text-xs text-muted-foreground">{retailColorMode === "auto" ? "Automatic logo palette" : "Custom palette"} · Your changes publish when you save.</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <MessageCircle className="h-5 w-5 text-primary" />
                      Public contact details
                    </CardTitle>

                    <CardDescription>
                      Optional details displayed on your website. Do not enter private account or home information unless you intend to publish it.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2"><Label htmlFor="businessEmail">Business email (optional)</Label><Input id="businessEmail" type="email" value={businessEmail} onChange={(event) => setBusinessEmail(event.target.value)} placeholder="hello@yourbusiness.com" /></div>
                      <div className="space-y-2"><Label htmlFor="businessPhone">Public telephone (optional)</Label><Input id="businessPhone" type="tel" value={businessPhone} onChange={(event) => setBusinessPhone(event.target.value)} placeholder="+234..." /></div>
                      <div className="space-y-2 sm:col-span-2"><Label htmlFor="businessAddress">Physical business address (optional)</Label><Textarea id="businessAddress" value={businessAddress} onChange={(event) => setBusinessAddress(event.target.value)} placeholder="Street address, city, country" rows={2} /></div>
                      <div className="space-y-2 sm:col-span-2"><Label htmlFor="businessHours">Opening hours (optional)</Label><Input id="businessHours" value={businessHours} onChange={(event) => setBusinessHours(event.target.value)} placeholder="Mon–Fri, 9am–5pm" /></div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="whatsapp">
                        WhatsApp number
                      </Label>

                      <Input
                        id="whatsapp"
                        placeholder="International format, e.g. +234..."
                        value={whatsappNumber}
                        onChange={(event) =>
                          setWhatsappNumber(
                            event.target.value,
                          )
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="instagram">
                        Instagram handle or URL
                      </Label>

                      <Input
                        id="instagram"
                        value={instagramHandle}
                        onChange={(event) =>
                          setInstagramHandle(
                            event.target.value,
                          )
                        }
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="facebook">
                          Facebook
                        </Label>

                        <Input
                          id="facebook"
                          value={facebook}
                          onChange={(event) =>
                            setFacebook(
                              event.target.value,
                            )
                          }
                          placeholder="Handle or profile URL"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="tiktok">
                          TikTok
                        </Label>

                        <Input
                          id="tiktok"
                          value={tiktok}
                          onChange={(event) =>
                            setTiktok(
                              event.target.value,
                            )
                          }
                          placeholder="Handle or profile URL"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="linkedin">
                          LinkedIn
                        </Label>

                        <Input
                          id="linkedin"
                          value={linkedin}
                          onChange={(event) =>
                            setLinkedin(
                              event.target.value,
                            )
                          }
                          placeholder="Profile or company URL"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="xHandle">
                          X
                        </Label>

                        <Input
                          id="xHandle"
                          value={xHandle}
                          onChange={(event) =>
                            setXHandle(
                              event.target.value,
                            )
                          }
                          placeholder="Handle or profile URL"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="youtube">
                          YouTube
                        </Label>

                        <Input
                          id="youtube"
                          value={youtube}
                          onChange={(event) =>
                            setYoutube(
                              event.target.value,
                            )
                          }
                          placeholder="Channel handle or URL"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="snapchat">
                          Snapchat
                        </Label>

                        <Input
                          id="snapchat"
                          value={snapchat}
                          onChange={(event) =>
                            setSnapchat(
                              event.target.value,
                            )
                          }
                          placeholder="Username or profile URL"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {homepage.storefrontType ===
                  "product" && (
                  <Card className="shadow-card">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Truck className="h-5 w-5 text-primary" />
                        Delivery & pickup
                      </CardTitle>

                      <CardDescription>
                        Manage how customers receive their orders.
                      </CardDescription>
                    </CardHeader>

                    <CardContent>
                      <FulfilmentSettings value={fulfilment} onChange={setFulfilment} legacyFee={deliveryFee} onLegacyFeeChange={setDeliveryFee}/>
                    </CardContent>
                  </Card>
                )}

                <CustomDomainCard
                  storeId={store.id}
                  storeSlug={store.slug}
                  isPro={isPro}
                  onUpgrade={() =>
                    setShowUpgrade(true)
                  }
                />
{!personalLayout && (
<Card className="shadow-card">
  <CardHeader>
    <CardTitle className="text-lg">
      Customer payment options
    </CardTitle>

    <CardDescription>
      Choose how customers can pay when
      ordering from your Storvo store.
    </CardDescription>
  </CardHeader>

  <CardContent className="space-y-3">
    <button
      type="button"
      onClick={() =>
        setPaymentMode("manual")
      }
      className={`w-full rounded-xl border p-4 text-left transition ${
        paymentMode === "manual"
          ? "border-primary bg-primary/5"
          : "border-border"
      }`}
    >
      <p className="font-semibold">
        Manual payment
      </p>

      <p className="mt-1 text-sm text-muted-foreground">
        Customers place an order first.
        You confirm payment and delivery
        directly with them.
      </p>
    </button>

    <button
      type="button"
      onClick={() =>
        setPaymentMode("paystack")
      }
      disabled={
        !store.paystack_subaccount_code
      }
      className={`w-full rounded-xl border p-4 text-left transition ${
        paymentMode === "paystack"
          ? "border-primary bg-primary/5"
          : "border-border"
      } ${
        !store.paystack_subaccount_code
          ? "cursor-not-allowed opacity-50"
          : ""
      }`}
    >
      <p className="font-semibold">
        Pay online with Paystack
      </p>

      <p className="mt-1 text-sm text-muted-foreground">
        Customers must complete online
        payment before their order is
        treated as paid.
      </p>

      {!store.paystack_subaccount_code && (
        <p className="mt-2 text-xs font-medium text-amber-600">
          Connect your settlement account
          below to enable Paystack.
        </p>
      )}
    </button>

    <button
      type="button"
      onClick={() =>
        setPaymentMode("both")
      }
      disabled={
        !store.paystack_subaccount_code
      }
      className={`w-full rounded-xl border p-4 text-left transition ${
        paymentMode === "both"
          ? "border-primary bg-primary/5"
          : "border-border"
      } ${
        !store.paystack_subaccount_code
          ? "cursor-not-allowed opacity-50"
          : ""
      }`}
    >
      <p className="font-semibold">
        Offer both options
      </p>

      <p className="mt-1 text-sm text-muted-foreground">
        Let customers choose between
        Paystack payment and placing a
        manual order.
      </p>
    </button>
  </CardContent>
</Card>
)}
                <Card className="shadow-card">
                  <CardHeader><CardTitle>Website background</CardTitle></CardHeader>
                  <CardContent className="flex flex-wrap items-center gap-4">
                    <Label htmlFor="website-background">Page colour</Label>
                    <input id="website-background" type="color" className="h-10 w-14"
                      value={validBackground || (personalLayout === "personal-brand" ? "#102653" : personalLayout === "portfolio" ? "#e8edf7" : "#ffffff")}
                      onChange={(event) => setWebsiteBackground(event.target.value)} />
                    <div className="space-y-1">
                      <Label htmlFor="website-background-hex">HEX code</Label>
                      <Input id="website-background-hex" value={websiteBackground} placeholder="#C5A059"
                        autoCapitalize="characters" autoComplete="off" spellCheck={false}
                        aria-invalid={invalidBackground}
                        aria-describedby={invalidBackground ? "website-background-error" : undefined}
                        onChange={(event) => setWebsiteBackground(event.target.value)}
                        className="w-32 font-mono" />
                      {invalidBackground && <p id="website-background-error" className="text-sm text-destructive">Enter six hex digits.</p>}
                    </div>
                    <Button type="button" variant="outline" onClick={() => setWebsiteBackground("")}>Use template colour</Button>
                  </CardContent>
                </Card>

                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle>Marketing &amp; Tracking</CardTitle>
                    <CardDescription>Enter IDs from your own analytics and ad accounts. Leave unused fields blank.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-4 sm:grid-cols-2">
                    {trackingFields.map(({ key, label, placeholder }) => (
                      <div className="space-y-2" key={key}>
                        <label htmlFor={key} className="text-sm font-medium">{label}</label>
                        <Input
                          id={key}
                          value={tracking[key]}
                          onChange={(event) => setTracking((current) => ({ ...current, [key]: event.target.value }))}
                          placeholder={placeholder}
                          autoComplete="off"
                          maxLength={100}
                        />
                      </div>
                    ))}
                  </CardContent>
                </Card>
                {!personalLayout && (
                <BankDetailsCard
                  storeId={store.id}
                  storeName={store.name}
                  hasSubaccount={
                    !!store.paystack_subaccount_code
                  }
                  onSubaccountCreated={(
                    code,
                  ) =>
                    typeof setStore ===
                      "function" &&
                    setStore(
                      (
                        previous: any,
                      ) => ({
                        ...previous,
                        paystack_subaccount_code:
                          code,
                      }),
                    )
                  }
                />
                )}

                <div className="flex flex-col-reverse gap-3 pb-8 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={openStorefront}
                  >
                    <Eye className="mr-2 h-4 w-4" />
                    Preview storefront
                  </Button>

                  <Button
                    type="button"
                    variant="hero"
                    size="lg"
                    onClick={handleSave}
                    disabled={saving || uploadingHero || uploadingLogo || detectingColors || uploadingGalleryIndex !== null}
                  >
                    {saving ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="mr-2 h-4 w-4" />
                    )}

                    {saving
                      ? "Saving..."
                      : "Save Settings"}
                  </Button>
                </div>
              </div>
            </main>
          </div>
        </div>

        <UpgradeModal
          open={showUpgrade}
          onOpenChange={setShowUpgrade}
          storeId={store.id}
        />
      </SidebarProvider>
    </>
  );
};

export default StoreSettings;
