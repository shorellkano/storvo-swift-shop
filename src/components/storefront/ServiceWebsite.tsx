import BusinessDirectory, { type GroupBusiness } from "@/components/storefront/BusinessDirectory";
import {
  useMemo,
  useState,
} from "react";
import {
  ArrowRight,
  Baby,
  Building2,
  CalendarDays,
  Camera,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  CookingPot,
  ExternalLink,
  HeartHandshake,
  Home,
  Images,
  MapPin,
  Menu,
  MessageCircle,
  Palette,
  PartyPopper,
  Quote,
  ShieldCheck,
  Sparkles,
  SprayCan,
  UserRound,
  Users,
  UtensilsCrossed,
  WandSparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import StoreContactFooter from "@/components/storefront/StoreContactFooter";
import ServiceEnquiryModal from "@/components/storefront/ServiceEnquiryModal";
type ServiceItem = {
  title: string;
  description: string;
  imageUrl?: string;
  priceLabel?: string;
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
type ProcessStep = {
  title: string;
  description: string;
};
type ServiceWebsiteProps = {
  menuMode?: "enquiry" | "whatsapp" | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  address?: string | null;
  openingHours?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  tiktok?: string | null;
  linkedin?: string | null;
  x?: string | null;
  youtube?: string | null;
  snapchat?: string | null;
  founderEnabled?: boolean;
  founderSectionTitle?: string;
  founderName?: string;
  founderRole?: string;
  founderPhotoUrl?: string | null;
  founderBio?: string;
  founderQuote?: string;
  founderProfileUrl?: string;
  founderButtonText?: string;
  isPro: boolean;
  showDeliveryPolicy?: boolean;
  showReturnsPolicy?: boolean;
  storeName: string;
  storeSlug?: string;
  heroImageUrl?: string | null;
  logoUrl?: string | null;
  headline: string;
  introduction: string;
  aboutTitle: string;
  aboutText: string;
  serviceArea?: string;
  primaryCta: string;
  secondaryCta: string;
  enquiryButtonText: string;
  services: ServiceItem[];
  trustPoints: string[];
  processSteps: ProcessStep[];
  reasons: string[];
  whyChooseHeading: string;
  processHeading?: string;
  heroEyebrow: string;
  aboutHighlightHeading: string;
  groupBusinesses?: GroupBusiness[];
  servicesHeading?: string;
  servicesIntroduction: string;
  galleryItems: GalleryItem[];
  upcomingEvents: UpcomingEvent[];
  brandColor: string;
  accentColor: string;
  isOwner: boolean;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
  onServiceEnquiry: (
    serviceTitle: string,
  ) => void;
  onGalleryImageClick: (
    item: GalleryItem,
  ) => void;
};
const cleanText = (
  value: string,
) =>
  (value || "")
    .replace(/â€¦|Â…/g, "…")
    .replace(/â€™|Â’/g, "'")
    .replace(
      /â€œ|â€|Â“|Â”/g,
      '"',
    )
    .replace(/â€“|Â–/g, "-")
    .replace(/â€”|Â—/g, "-")
    .replace(/â‚¦|Â₦/g, "₦")
    .replace(/Ourâ\S*/gi, "")
    .replace(/\*+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const limitWords = (
  value: string,
  maximumWords: number,
) => {
  const words =
    cleanText(value)
      .split(" ")
      .filter(Boolean);
  if (
    words.length <=
    maximumWords
  ) {
    return words.join(" ");
  }
  return `${words
    .slice(
      0,
      maximumWords,
    )
    .join(" ")}…`;
};
const getServiceIcon = (
  serviceTitle: string,
): LucideIcon => {
  const title =
    serviceTitle.toLowerCase();
  if (
    title.includes("wedding") ||
    title.includes(
      "celebration",
    )
  ) {
    return PartyPopper;
  }
  if (
    title.includes(
      "event styling",
    ) ||
    title.includes("decor") ||
    title.includes("décor")
  ) {
    return Palette;
  }
  if (
    title.includes(
      "corporate",
    ) ||
    title.includes(
      "business",
    )
  ) {
    return Building2;
  }
  if (
    title.includes("vendor") ||
    title.includes("supplier")
  ) {
    return Users;
  }
  if (
    title.includes(
      "coordination",
    ) ||
    title.includes("planning")
  ) {
    return ClipboardCheck;
  }
  if (
    title.includes(
      "photography",
    ) ||
    title.includes("photo") ||
    title.includes("video")
  ) {
    return Camera;
  }
  if (
    title.includes("catering") ||
    title.includes("food") ||
    title.includes("dish")
  ) {
    return UtensilsCrossed;
  }
  if (
    title.includes("cook") ||
    title.includes("chef")
  ) {
    return CookingPot;
  }
  if (
    title.includes("car") ||
    title.includes("driver") ||
    title.includes(
      "transport",
    )
  ) {
    return Car;
  }
  if (
    title.includes("clean") ||
    title.includes(
      "housekeeping",
    )
  ) {
    return SprayCan;
  }
  if (
    title.includes("care") ||
    title.includes("elderly") ||
    title.includes("support")
  ) {
    return HeartHandshake;
  }
  if (
    title.includes("nanny") ||
    title.includes("child")
  ) {
    return Baby;
  }
  if (
    title.includes("property") ||
    title.includes("home")
  ) {
    return Home;
  }
  if (
    title.includes("creative") ||
    title.includes("design") ||
    title.includes("print")
  ) {
    return WandSparkles;
  }
  return Sparkles;
};
const ServiceWebsite = ({
  phone,
  whatsapp,
  email,
  address,
  openingHours,
  instagram,
  facebook,
  tiktok,
  linkedin,
  x,
  youtube,
  snapchat,
  founderEnabled = false,
  founderSectionTitle =
    "Meet the founder",
  founderName = "",
  founderRole = "",
  founderPhotoUrl,
  founderBio = "",
  founderQuote = "",
  founderProfileUrl = "",
  founderButtonText =
    "Learn more",
  isPro,
  showDeliveryPolicy = false,
  showReturnsPolicy = false,
  storeName,
  storeSlug: suppliedStoreSlug,
  heroImageUrl,
  logoUrl,
  headline,
  introduction,
  aboutTitle,
  aboutText,
  serviceArea,
  primaryCta,
  secondaryCta,
  enquiryButtonText,
  services,
  trustPoints,
  processSteps,
  reasons,
  whyChooseHeading,
  processHeading = "A clear path from enquiry to delivery.",
  heroEyebrow,
  aboutHighlightHeading,
  groupBusinesses = [],
  menuMode,
  servicesHeading = "Featured services",
  servicesIntroduction,
  galleryItems,
  upcomingEvents,
  brandColor,
  accentColor,
  isOwner,
  onPrimaryAction,
  onSecondaryAction,
  onServiceEnquiry,
  onGalleryImageClick,
}: ServiceWebsiteProps) => {
  const [
    mobileMenuOpen,
    setMobileMenuOpen,
  ] = useState(false);
  const [
    aboutExpanded,
    setAboutExpanded,
  ] = useState(false);
  const [
    founderExpanded,
    setFounderExpanded,
  ] = useState(false);
  const [
    showAllServices,
    setShowAllServices,
  ] = useState(false);
  const [
    selectedEnquiryService,
    setSelectedEnquiryService,
  ] =
    useState<string | null>(
      null,
    );
  const [introExpanded, setIntroExpanded] = useState(false);
  const safeIntroduction = cleanText(introduction);
  const introPreview = limitWords(safeIntroduction, 24);
  const safeAbout =
    cleanText(aboutText);
  const aboutPreview =
    useMemo(
      () =>
        limitWords(
          safeAbout,
          58,
        ),
      [safeAbout],
    );
  const hasLongAbout =
    safeAbout
      .split(" ")
      .filter(Boolean)
      .length > 58;
  const safeFounderName =
    cleanText(founderName);
  const safeFounderRole =
    cleanText(founderRole);
  const safeFounderBio =
    cleanText(founderBio);
  const safeFounderQuote =
    cleanText(founderQuote).replace(/^[“”"']+|[“”"']+$/g, "").trim();
  const founderBioPreview =
    useMemo(
      () =>
        limitWords(
          safeFounderBio,
          30,
        ),
      [safeFounderBio],
    );
  const hasLongFounderBio =
    safeFounderBio
      .split(" ")
      .filter(Boolean)
      .length > 30;
  const showFounderSection =
    founderEnabled &&
    Boolean(
      safeFounderName ||
        safeFounderBio ||
        founderPhotoUrl,
    );
  const founderLink =
    founderProfileUrl.trim();
  const [failedHeroUrls, setFailedHeroUrls] = useState<string[]>([]);
  const galleryHero =
    galleryItems.find(
      (item) =>
        Boolean(
          item.imageUrl && !failedHeroUrls.includes(item.imageUrl),
        ),
    );
  const heroVisual = heroImageUrl && !failedHeroUrls.includes(heroImageUrl)
    ? { imageUrl: heroImageUrl, title: storeName, description: "", location: "" }
    : galleryHero;
  const visibleServices = menuMode ? services :
    showAllServices
      ? services.slice(0, 8)
      : services.slice(0, 3);
  const heroTrust =
    trustPoints
      .map(cleanText)
      .filter(Boolean)
      .slice(0, 3);
  const compactReasons =
    reasons
      .map(cleanText)
      .filter(Boolean)
      .slice(0, 5);
  const opensWhatsApp = (label: string) => Boolean(whatsapp?.replace(/\D/g, "")) &&
    /\b(?:enquir(?:y|ies|e)|inquir(?:y|ies|e)|whatsapp)\b/i.test(label) &&
    !/\b(?:quotes?|quotations?)\b/i.test(label);

  const handlePrimaryAction = () => {
    if (menuMode && services.length) {
      scrollToSection("service-services");
      return;
    }
    if (opensWhatsApp(primaryCta)) onSecondaryAction();
    else onPrimaryAction();
  };

  const handleEnquiryAction = (label: string) => {
    if (opensWhatsApp(label)) onSecondaryAction();
    else setSelectedEnquiryService("");
  };

  const navigationItems = [
    { label: "Our Businesses", id: "group-businesses", visible: groupBusinesses.some((entry) => entry.visible && entry.name) },
    {
      label: "Home",
      id: "service-home",
      visible: true,
    },
    {
      label: "About",
      id: "service-about",
      visible:
        Boolean(safeAbout),
    },
    {
      label: "Founder",
      id: "service-founder",
      visible:
        showFounderSection,
    },
    {
      label: menuMode ? "Menu" : "Services",
      id: "service-services",
      visible:
        services.length > 0,
    },
    {
      label: "Gallery",
      id: "service-gallery",
      visible:
        galleryItems.length >
          0 ||
        isOwner,
    },
    {
      label: "Events",
      id: "service-events",
      visible:
        upcomingEvents.length >
        0,
    },
    {
      label: "Contact",
      id: "store-contact",
      visible: true,
    },
  ].filter(
    (item) =>
      item.visible,
  );
  const scrollToSection = (
    id: string,
  ) => {
    setMobileMenuOpen(
      false,
    );
    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
  };
  const storeSlug =
    suppliedStoreSlug || window.location.pathname
      .split("/store/")[1]
      ?.split("/")[0] || "";
  return (
    <>
      <div className="space-y-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:space-y-7 lg:pb-0">
        {/* =====================================================
            HERO / NAVIGATION
        ====================================================== */}
        <section
          id="service-home"
          className="scroll-mt-24 overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-sm"
        >
          <div className="border-b border-border/60 bg-card/95 px-5 py-4 backdrop-blur sm:px-7">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() =>
                  scrollToSection(
                    "service-home",
                  )
                }
                className="flex min-w-0 items-center gap-3"
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={`${storeName} logo`}
                    className="h-12 w-12 shrink-0 rounded-xl object-contain sm:h-14 sm:w-14"
                  />
                ) : (
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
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
                <span className="truncate text-left font-display text-base font-bold text-foreground sm:text-lg">
                  {storeName}
                </span>
              </button>
              <nav className="hidden items-center gap-1 lg:flex">
                {navigationItems.map(
                  (item) => (
                    <button
                      key={
                        item.id
                      }
                      type="button"
                      onClick={() =>
                        scrollToSection(
                          item.id,
                        )
                      }
                      className="rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      {item.label}
                    </button>
                  ),
                )}
              </nav>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={
                    () => scrollToSection("store-contact")
                  }
                  className="hidden font-bold text-white sm:inline-flex"
                  style={{
                    backgroundColor:
                      brandColor,
                  }}
                >
                  <MessageCircle className="mr-2 h-4 w-4" />
                  Contact
                </Button>
                <button
                  type="button"
                  onClick={() =>
                    setMobileMenuOpen(
                      (current) =>
                        !current,
                    )
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-background lg:hidden"
                  aria-label="Open navigation"
                >
                  {mobileMenuOpen ? (
                    <X className="h-5 w-5" />
                  ) : (
                    <Menu className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>
            {mobileMenuOpen && (
              <div className="mt-4 grid gap-1 border-t border-border/60 pt-4 lg:hidden">
                {navigationItems.map(
                  (item) => (
                    <button
                      key={
                        item.id
                      }
                      type="button"
                      onClick={() =>
                        scrollToSection(
                          item.id,
                        )
                      }
                      className="rounded-xl px-4 py-3 text-left text-sm font-bold text-foreground transition hover:bg-muted"
                    >
                      {
                        item.label
                      }
                    </button>
                  ),
                )}
              </div>
            )}
          </div>
          <div className="grid items-stretch lg:grid-cols-[1.08fr_0.92fr]">
            <div className="order-2 flex flex-col justify-center px-5 py-5 sm:px-9 sm:py-10 lg:order-1 lg:px-10 lg:py-12">
              {heroEyebrow && (
                <div
                  className="inline-flex w-fit rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em]"
                  style={{
                    color:
                      brandColor,
                    backgroundColor: `${brandColor}10`,
                  }}
                >
                  {heroEyebrow}
                </div>
              )}
              <h1 className="mt-3 max-w-[21ch] font-display text-[1.95rem] font-bold !leading-[1.16] tracking-[-0.025em] text-foreground sm:mt-5 sm:text-4xl lg:max-w-[19ch] lg:text-[3.25rem]">
                {cleanText(
                  headline,
                )}
              </h1>
              <div
                className="mt-4 h-1 w-14 rounded-full sm:mt-7 sm:h-1.5 sm:w-24"
                style={{
                  backgroundColor:
                    accentColor,
                }}
              />
              {safeIntroduction && (
                <div className="mt-4 max-w-xl sm:mt-7">
                  <p className="text-sm leading-6 text-muted-foreground sm:text-lg sm:leading-8">
                    {introExpanded ? safeIntroduction : introPreview}
                  </p>
                  {introPreview !== safeIntroduction && (
                    <button type="button" aria-expanded={introExpanded} aria-label={introExpanded ? "Show less of the introduction" : "Read more of the introduction"}
                      className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold"
                      style={{ color: brandColor }} onClick={() => setIntroExpanded((current) => !current)}>
                      {introExpanded ? "Show less" : "Read more"}
                      {introExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              )}
              <div className="mt-5 grid grid-cols-2 gap-2 sm:mt-8 sm:flex sm:flex-wrap sm:gap-3">
                <Button
                  type="button"
                  size="lg"
                  onClick={handlePrimaryAction}
                  className="min-h-11 min-w-0 whitespace-normal rounded-xl px-2 py-2 text-xs font-bold text-white shadow-sm sm:min-h-12 sm:rounded-2xl sm:px-6 sm:py-3 sm:text-sm"
                  style={{
                    backgroundColor:
                      brandColor,
                  }}
                >
                  {menuMode && services.length ? "View menu" : primaryCta}
                  <ArrowRight className="ml-1 h-4 w-4 shrink-0 sm:ml-2 sm:h-5 sm:w-5" />
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={
                    () => handleEnquiryAction(enquiryButtonText || secondaryCta || "Make an enquiry")
                  }
                  className="min-h-11 min-w-0 whitespace-normal rounded-xl px-2 py-2 text-xs font-bold sm:min-h-12 sm:rounded-2xl sm:px-6 sm:py-3 sm:text-sm"
                >
                  <MessageCircle className="mr-1 h-4 w-4 shrink-0 sm:mr-2 sm:h-5 sm:w-5" />
                  {enquiryButtonText || secondaryCta || "Make an enquiry"}
                </Button>
              </div>
              {(serviceArea ||
                heroTrust.length >
                  0) && (
                <div className="mt-4 grid gap-2 sm:mt-9 sm:grid-cols-2 sm:gap-3">
                  {serviceArea && (
                    <div className="rounded-2xl border border-border/60 bg-muted/30 p-3 sm:p-4">
                      <div className="flex items-center gap-2">
                        <MapPin
                          className="h-4 w-4"
                          style={{
                            color:
                              brandColor,
                          }}
                        />
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                          Service area
                        </p>
                      </div>
                      <p className="mt-2 text-sm font-bold leading-6 text-foreground">
                        {serviceArea}
                      </p>
                    </div>
                  )}
                  {heroTrust[0] && (
                    <div className="hidden rounded-2xl border border-border/60 bg-muted/30 p-4 lg:block">
                      <div className="flex items-center gap-2">
                        <ShieldCheck
                          className="h-4 w-4"
                          style={{
                            color:
                              brandColor,
                          }}
                        />
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                          Why clients choose us
                        </p>
                      </div>
                      <p className="mt-2 text-sm font-bold leading-6 text-foreground">
                        {limitWords(
                          heroTrust[0],
                          13,
                        )}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
            {heroVisual ? (
              <button
                type="button"
                onClick={() =>
                  onGalleryImageClick(
                    heroVisual,
                  )
                }
                className="group relative order-1 aspect-[16/10] min-h-0 overflow-hidden text-left sm:min-h-[320px] lg:order-2 lg:aspect-auto lg:min-h-[420px]"
              >
                <img
                  src={
                    heroVisual.imageUrl
                  }
                  alt={
                    heroVisual.title ||
                    storeName
                  }
                  onError={() => setFailedHeroUrls(previous => [...previous, heroVisual.imageUrl])}
                  className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.025]"
                />
                <div className="absolute inset-0 hidden bg-gradient-to-t from-black/70 via-black/5 to-transparent lg:block" />
                <div className="absolute inset-x-0 bottom-0 hidden p-6 text-white sm:p-8 lg:block">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">
                    {heroImageUrl === heroVisual.imageUrl ? "Explore our business" : "Featured work"}
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
                    {
                      heroVisual.title
                    }
                  </h2>
                  {heroVisual.location && (
                    <p className="mt-2 text-sm text-white/80">
                      {
                        heroVisual.location
                      }
                    </p>
                  )}
                </div>
              </button>
            ) : (
              <div
                className="relative order-1 hidden items-center justify-center overflow-hidden p-7 text-white sm:p-10 lg:order-2 lg:flex lg:p-12"
                style={{
                  background: `linear-gradient(145deg, ${brandColor} 0%, ${accentColor} 100%)`,
                }}
              >
                <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10" />
                <div className="absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-white/5" />
                <div className="relative w-full max-w-lg">
                  <ShieldCheck className="h-11 w-11" />
                  <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-white/70">
                    {aboutHighlightHeading ||
                      "Professional service"}
                  </p>
                  <h2 className="mt-4 font-display text-3xl font-bold leading-[1.06] sm:text-4xl">
                    {heroTrust[0]
                      ? limitWords(
                          heroTrust[0],
                          14,
                        )
                      : "Professional support, thoughtfully delivered."}
                  </h2>
                  {heroTrust.length >
                    1 && (
                    <div className="mt-8 grid gap-3">
                      {heroTrust
                        .slice(1)
                        .map(
                          (
                            item,
                          ) => (
                            <div
                              key={
                                item
                              }
                              className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
                            >
                              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                              <p className="text-sm font-semibold leading-6">
                                {limitWords(
                                  item,
                                  16,
                                )}
                              </p>
                            </div>
                          ),
                        )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
        {/* =====================================================
            QUICK TRUST STRIP
        ====================================================== */}
        {trustPoints.length >
          0 && (
          <section className="overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-sm">
            <div className={`grid ${trustPoints.length === 1 ? "grid-cols-1" : "grid-cols-2"} ${trustPoints.length === 3 ? "lg:grid-cols-3" : trustPoints.length >= 4 ? "lg:grid-cols-4" : ""}`}>
              {trustPoints
                .slice(0, 4)
                .map(
                  (
                    item,
                    index,
                  ) => (
                    <div
                      key={`${item}-${index}`}
                      className="flex min-w-0 items-start gap-2 border-b border-border/60 p-3 sm:gap-3 sm:p-5 lg:border-b-0 lg:border-r lg:last:border-r-0"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0"
                        style={{
                          color:
                            brandColor,
                        }}
                      />
                      <p className="text-xs font-bold leading-5 text-foreground sm:text-sm sm:leading-6">
                        {limitWords(
                          item,
                          11,
                        )}
                      </p>
                    </div>
                  ),
                )}
            </div>
          </section>
        )}
        {/* =====================================================
            ABOUT
        ====================================================== */}
        <BusinessDirectory entries={groupBusinesses} />
        {safeAbout && (
          <section
            id="service-about"
            className="scroll-mt-24 overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-sm"
          >
            <div className="grid lg:grid-cols-[0.42fr_0.58fr]">
              <div
                className="p-5 text-white sm:p-10"
                style={{
                  background: `linear-gradient(145deg, ${brandColor}, ${accentColor})`,
                }}
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">
                  About the business
                </p>
                <h2 className="mt-2 max-w-md font-display text-2xl font-bold leading-tight sm:mt-4 sm:text-4xl">
                  {aboutTitle}
                </h2>
                {serviceArea && (
                  <div className="mt-9 rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">
                      Serving
                    </p>
                    <p className="mt-2 text-base font-bold">
                      {serviceArea}
                    </p>
                  </div>
                )}
              </div>
              <div className="p-5 sm:p-10 lg:p-12">
                <p className="text-sm leading-6 text-muted-foreground sm:text-lg sm:leading-9">
                  {aboutExpanded
                    ? safeAbout
                    : aboutPreview}
                </p>
                {hasLongAbout && (
                  <button
                    type="button"
                    onClick={() =>
                      setAboutExpanded(
                        (current) =>
                          !current,
                      )
                    }
                    className="mt-6 inline-flex items-center gap-2 text-sm font-bold"
                    style={{
                      color:
                        brandColor,
                    }}
                  >
                    {aboutExpanded
                      ? "Show less"
                      : "Read more"}
                    {aboutExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </section>
        )}
        {/* =====================================================
            FOUNDER
        ====================================================== */}
        {showFounderSection && (
          <section
            id="service-founder"
            className="scroll-mt-24 overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-sm"
          >
            <div className="grid lg:grid-cols-[0.47fr_0.53fr]">
              <div className="relative aspect-[4/3] bg-muted sm:min-h-[420px] lg:aspect-auto lg:min-h-[560px]">
                {founderPhotoUrl ? (
                  <img
                    src={
                      founderPhotoUrl
                    }
                    alt={
                      safeFounderName ||
                      "Founder"
                    }
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="absolute inset-0 flex items-center justify-center"
                    style={{
                      background: `linear-gradient(145deg, ${brandColor}16, ${accentColor}25)`,
                      color:
                        brandColor,
                    }}
                  >
                    <UserRound className="h-24 w-24" />
                  </div>
                )}
              </div>
              <div className="p-5 sm:p-10 lg:p-12">
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.2em]"
                  style={{
                    color:
                      brandColor,
                  }}
                >
                  {founderSectionTitle}
                </p>
                {safeFounderName && (
                  <h2 className="mt-4 font-display text-3xl font-bold leading-tight text-foreground sm:text-4xl">
                    {safeFounderName}
                  </h2>
                )}
                {safeFounderRole && (
                  <p
                    className="mt-2 text-sm font-bold uppercase tracking-[0.12em]"
                    style={{
                      color:
                        brandColor,
                    }}
                  >
                    {safeFounderRole}
                  </p>
                )}
                {safeFounderQuote && (
                  <div className="mt-5 rounded-2xl border border-border/60 bg-muted/25 p-4 sm:mt-7 sm:rounded-3xl sm:p-6">
                    <Quote
                      className="h-7 w-7"
                      style={{
                        color:
                          brandColor,
                      }}
                    />
                    <p className="mt-3 text-sm font-bold leading-6 text-foreground sm:mt-5 sm:text-lg sm:leading-8">
                      “
                      {
                        safeFounderQuote
                      }
                      ”
                    </p>
                  </div>
                )}
                {safeFounderBio && (
                  <div className="mt-7">
                    <p className="text-base leading-8 text-muted-foreground">
                      {founderExpanded
                        ? safeFounderBio
                        : founderBioPreview}
                    </p>
                    {hasLongFounderBio && (
                      <button
                        type="button"
                        aria-expanded={founderExpanded}
                        aria-label={founderExpanded ? "Show less of the founder bio" : "Read more of the founder bio"}
                        onClick={() =>
                          setFounderExpanded(
                            (
                              current,
                            ) =>
                              !current,
                          )
                        }
                        className="mt-4 inline-flex items-center gap-2 text-sm font-bold"
                        style={{
                          color:
                            brandColor,
                        }}
                      >
                        {founderExpanded
                          ? "Show less"
                          : "Read more"}
                        {founderExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                )}
                {founderLink && (
                  <a
                    href={
                      founderLink
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-7 inline-flex items-center gap-2 text-sm font-bold"
                    style={{
                      color:
                        brandColor,
                    }}
                  >
                    {founderButtonText}
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>
          </section>
        )}
        {/* =====================================================
            SERVICES
        ====================================================== */}
        {services.length > 0 && (
          <section
            id="service-services"
            className="scroll-mt-24 rounded-[2rem] border border-border/60 bg-card p-4 shadow-sm sm:p-9 lg:p-10"
          >
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.2em]"
                  style={{
                    color:
                      brandColor,
                  }}
                >
                  What we do
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-foreground sm:text-4xl">
                  {menuMode ? "Menu" : servicesHeading}
                </h2>
                {servicesIntroduction && (
                  <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
                    {limitWords(
                      servicesIntroduction,
                      26,
                    )}
                  </p>
                )}
              </div>
              {!menuMode && services.length >
                3 && (
                <button
                  type="button"
                  onClick={() =>
                    setShowAllServices(
                      (
                        current,
                      ) =>
                        !current,
                    )
                  }
                  className="inline-flex items-center gap-2 text-sm font-bold"
                  style={{
                    color:
                      brandColor,
                  }}
                >
                  {showAllServices
                    ? "Show featured"
                    : "View all services"}
                  {showAllServices ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
            {!menuMode && visibleServices.length > 1 && <p className="mt-3 text-xs text-muted-foreground md:hidden">Swipe to explore services →</p>}
            <div className={`mt-4 grid min-w-0 gap-3 sm:mt-8 sm:gap-4 ${menuMode ? "grid-cols-1 sm:grid-cols-2" : visibleServices.length === 1 ? "grid-cols-1" : "grid-flow-col auto-cols-[84%] snap-x snap-mandatory overflow-x-auto pb-2 md:grid-flow-row md:auto-cols-auto md:grid-cols-2 md:overflow-visible"} ${visibleServices.length >= 3 ? "lg:grid-cols-3" : ""}`}>
              {visibleServices.map(
                (
                  service,
                  index,
                ) => {
                  const Icon =
                    getServiceIcon(
                      service.title,
                    );
                  return (
                    <article
                      key={`${service.title}-${index}`}
                      className="group flex min-h-[190px] min-w-0 snap-start flex-col overflow-hidden rounded-2xl border border-border/60 bg-background transition duration-300 md:min-h-[245px] md:rounded-3xl md:hover:-translate-y-1 md:hover:shadow-xl"
                    >
                      <div
                        className="h-1.5 w-full"
                        style={{
                          background: `linear-gradient(90deg, ${brandColor}, ${accentColor})`,
                        }}
                      />
                      {service.imageUrl && (
                        <img src={service.imageUrl} alt={service.title} loading="lazy"
                          className="aspect-[16/10] w-full bg-muted object-cover"
                          onError={(event) => { event.currentTarget.hidden = true; }} />
                      )}
                      <div className="flex flex-1 flex-col p-4 sm:p-6">
                        {!service.imageUrl && <div className="flex items-start justify-between gap-4">
                          <span
                            className="flex h-12 w-12 items-center justify-center rounded-2xl"
                            style={{
                              backgroundColor: `${brandColor}12`,
                              color:
                                brandColor,
                            }}
                          >
                            <Icon className="h-6 w-6" />
                          </span>
                          <span className="text-xs font-bold tracking-[0.16em] text-muted-foreground/40">
                            0
                            {index +
                              1}
                          </span>
                        </div>}
                        <h3 className="mt-4 text-base font-bold leading-tight text-foreground sm:mt-6 sm:text-xl">
                          {
                            service.title
                          }
                        </h3>
                        {menuMode && service.priceLabel && <p className="mt-2 text-sm font-semibold">{service.priceLabel}</p>}
                        {service.description && (
                          <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground sm:mt-3 sm:leading-7">
                            {limitWords(
                              service.description,
                              22,
                            )}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (menuMode === "whatsapp" && whatsapp?.replace(/\D/g, "")) {
                              onServiceEnquiry(service.title);
                            } else {
                              setSelectedEnquiryService(service.title);
                            }
                          }}
                          className="mt-6 inline-flex items-center gap-2 text-left text-sm font-bold"
                          style={{
                            color:
                              brandColor,
                          }}
                        >
                          {menuMode === "whatsapp" && whatsapp?.replace(/\D/g, "") ? "Order on WhatsApp" : menuMode ? "Enquire about this item" : "Enquire about this service"}
                          <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                        </button>
                      </div>
                    </article>
                  );
                },
              )}
            </div>
          </section>
        )}
        {/* =====================================================
            WHY CHOOSE US
        ====================================================== */}
        {compactReasons.length >
          0 && (
          <section className="overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-sm">
            <div className="grid lg:grid-cols-[0.43fr_0.57fr]">
              <div
                className="relative overflow-hidden p-5 text-white sm:p-10 lg:p-12"
                style={{
                  background: `linear-gradient(145deg, ${brandColor}, ${accentColor})`,
                }}
              >
                <div className="absolute -right-20 -top-20 h-52 w-52 rounded-full bg-white/10" />
                <ShieldCheck className="relative hidden h-10 w-10 sm:block" />
                <p className="relative text-[11px] font-bold uppercase tracking-[0.2em] text-white/70 sm:mt-8">
                  Why choose us
                </p>
                <h2 className="relative mt-2 max-w-md font-display text-2xl font-bold leading-tight sm:mt-4 sm:text-4xl">
                  {whyChooseHeading}
                </h2>
              </div>
              <div className={`grid gap-2 p-4 sm:gap-3 sm:p-9 lg:grid-cols-1 lg:p-10 ${compactReasons.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                {compactReasons.map(
                  (
                    reason,
                    index,
                  ) => (
                    <div
                      key={`${reason}-${index}`}
                      className="flex min-w-0 items-start gap-2 rounded-xl border border-border/60 bg-muted/20 p-3 sm:gap-4 sm:rounded-2xl sm:p-5"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0"
                        style={{
                          color:
                            brandColor,
                        }}
                      />
                      <p className="text-xs font-bold leading-5 text-foreground sm:text-base sm:leading-7">
                        {limitWords(
                          reason,
                          18,
                        )}
                      </p>
                    </div>
                  ),
                )}
              </div>
            </div>
          </section>
        )}
        {/* =====================================================
            PROCESS
        ====================================================== */}
        {processSteps.length >
          0 && (
          <section className="rounded-[2rem] border border-border/60 bg-card p-4 shadow-sm sm:p-9 lg:p-10">
            <p
              className="text-[11px] font-bold uppercase tracking-[0.2em]"
              style={{
                color:
                  brandColor,
              }}
            >
              How it works
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold text-foreground sm:text-4xl">
              {processHeading}
            </h2>
            <div className={`mt-5 grid gap-2 sm:mt-8 sm:gap-4 ${processSteps.length === 1 ? "grid-cols-1" : processSteps.length === 2 ? "sm:grid-cols-2" : processSteps.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
              {processSteps
                .slice(0, 4)
                .map(
                  (
                    step,
                    index,
                  ) => (
                    <article
                      key={`${step.title}-${index}`}
                      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 rounded-xl border border-border/60 bg-background p-3 md:block md:rounded-3xl md:p-5"
                    >
                      <span
                        className="row-span-2 flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold md:h-10 md:w-10"
                        style={{
                          backgroundColor: `${brandColor}12`,
                          color:
                            brandColor,
                        }}
                      >
                        0
                        {index +
                          1}
                      </span>
                      <h3 className="text-sm font-bold leading-5 text-foreground md:mt-5 md:text-base md:leading-6">
                        {
                          step.title
                        }
                      </h3>
                      {step.description && (
                        <p className="col-start-2 mt-1 text-xs leading-5 text-muted-foreground md:mt-3 md:text-sm md:leading-6">
                          {limitWords(
                            step.description,
                            19,
                          )}
                        </p>
                      )}
                    </article>
                  ),
                )}
            </div>
          </section>
        )}
        {/* =====================================================
            GALLERY
        ====================================================== */}
        {(galleryItems.length >
          0 ||
          isOwner) && (
          <section
            id="service-gallery"
            className="scroll-mt-24 rounded-[2rem] border border-border/60 bg-card p-4 shadow-sm sm:p-9 lg:p-10"
          >
            <p
              className="text-[11px] font-bold uppercase tracking-[0.2em]"
              style={{
                color:
                  brandColor,
              }}
            >
              Our work
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold text-foreground sm:text-4xl">
              Work, moments and highlights.
            </h2>
            {galleryItems.length >
            0 ? (
              <div className={`mt-5 grid auto-rows-[145px] gap-2 sm:mt-8 sm:auto-rows-[210px] sm:gap-4 lg:grid-cols-3 ${galleryItems.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                {galleryItems
                  .slice(0, 6)
                  .map(
                    (
                      item,
                      index,
                    ) => (
                      <button
                        type="button"
                        key={`${item.title}-${index}`}
                        onClick={() =>
                          onGalleryImageClick(
                            item,
                          )
                        }
                        className={`group relative overflow-hidden rounded-3xl text-left ${
                          index ===
                          0
                            ? (galleryItems.length >= 3 ? "col-span-2 sm:col-span-1 sm:row-span-2" : "")
                            : ""
                        }`}
                      >
                        <img loading="lazy"
                          src={
                            item.imageUrl
                          }
                          alt={
                            item.title
                          }
                          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 p-3 text-white sm:p-5">
                          <h3 className="font-display text-sm font-bold leading-tight sm:text-xl">
                            {
                              item.title
                            }
                          </h3>
                          {(item.date ||
                            item.location) && (
                            <p className="mt-1 hidden text-xs text-white/75 sm:mt-2 sm:block">
                              {[
                                item.date,
                                item.location,
                              ]
                                .filter(
                                  Boolean,
                                )
                                .join(
                                  " • ",
                                )}
                            </p>
                          )}
                        </div>
                      </button>
                    ),
                  )}
              </div>
            ) : (
              <div className="mt-8 flex min-h-[260px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border bg-muted/20 px-6 text-center">
                <Images className="h-10 w-10 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-bold text-foreground">
                  Build your visual portfolio
                </h3>
                <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                  Add real work, project or service images in Store Settings. They will automatically strengthen this page.
                </p>
              </div>
            )}
          </section>
        )}
        {/* =====================================================
            EVENTS
        ====================================================== */}
        {upcomingEvents.length >
          0 && (
          <section
            id="service-events"
            className="scroll-mt-24 rounded-[2rem] border border-border/60 bg-card p-4 shadow-sm sm:p-9 lg:p-10"
          >
            <p
              className="text-[11px] font-bold uppercase tracking-[0.2em]"
              style={{
                color:
                  brandColor,
              }}
            >
              Upcoming
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold text-foreground sm:text-4xl">
              Upcoming events
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {upcomingEvents.map(
                (
                  event,
                  index,
                ) => (
                  <article
                    key={`${event.title}-${index}`}
                    className="flex gap-4 rounded-3xl border border-border/60 bg-background p-5"
                  >
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                      style={{
                        backgroundColor: `${brandColor}12`,
                        color:
                          brandColor,
                      }}
                    >
                      <CalendarDays className="h-6 w-6" />
                    </span>
                    <div>
                      <h3 className="font-bold text-foreground">
                        {
                          event.title
                        }
                      </h3>
                      <p
                        className="mt-1 text-sm font-bold"
                        style={{
                          color:
                            brandColor,
                        }}
                      >
                        {
                          event.date
                        }
                      </p>
                      {event.description && (
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">
                          {limitWords(
                            event.description,
                            22,
                          )}
                        </p>
                      )}
                      {event.location && (
                        <p className="mt-3 text-xs font-semibold text-muted-foreground">
                          {
                            event.location
                          }
                        </p>
                      )}
                    </div>
                  </article>
                ),
              )}
            </div>
          </section>
        )}
        {/* =====================================================
            FINAL CONVERSION PANEL
        ====================================================== */}
        <section
          className="relative overflow-hidden rounded-[2rem] p-6 text-white shadow-sm sm:p-8 lg:p-9"
          style={{
            background: `linear-gradient(135deg, ${brandColor} 0%, ${accentColor} 100%)`,
          }}
        >
          <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full bg-white/10" />
          <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
            <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">
              Start a conversation
            </p>
            <h2 className="mt-3 font-display text-2xl font-bold leading-[1.15] sm:text-3xl">
              Ready to discuss what you need?
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/90 sm:text-base">
              Tell {storeName} about your requirements, or ask us about our services and availability.
            </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
              <Button
                type="button"
                size="lg"
                onClick={handlePrimaryAction}
                className="min-h-12 rounded-2xl bg-white font-bold text-slate-950 hover:bg-white/90"
              >
                {menuMode && services.length ? "View menu" : primaryCta}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={
                  () => handleEnquiryAction(enquiryButtonText || secondaryCta || "Make an enquiry")
                }
                className="min-h-12 rounded-2xl border-white/30 bg-white/10 font-bold text-white hover:bg-white/20 hover:text-white"
              >
                <MessageCircle className="mr-2 h-5 w-5" />
                {enquiryButtonText || secondaryCta || "Make an enquiry"}
              </Button>
            </div>
          </div>
        </section>
        {/* =====================================================
            EXISTING CONTACT / LEGAL / SOCIAL FOOTER
        ====================================================== */}
        <StoreContactFooter
          storeName={
            storeName
          }
          businessModel="service"
          storeSlug={
            storeSlug
          }
          logoUrl={
            logoUrl
          }
          brandColor={
            brandColor
          }
          accentColor={
            accentColor
          }
          phone={
            phone
          }
          whatsapp={
            whatsapp
          }
          email={
            email
          }
          address={
            address
          }
          serviceArea={
            serviceArea
          }
          openingHours={
            openingHours
          }
          instagram={
            instagram
          }
          facebook={
            facebook
          }
          tiktok={
            tiktok
          }
          linkedin={
            linkedin
          }
          x={x}
          youtube={
            youtube
          }
          snapchat={
            snapchat
          }
          isPro={
            isPro
          }
          showDeliveryPolicy={
            showDeliveryPolicy
          }
          showReturnsPolicy={
            showReturnsPolicy
          }
          onWhatsApp={
            onSecondaryAction
          }
        />
        <ServiceEnquiryModal
          open={selectedEnquiryService !== null}
          storeSlug={storeSlug}
          serviceTitle={
            selectedEnquiryService ||
            ""
          }
          storeName={
            storeName
          }
          brandColor={
            brandColor
          }
          onClose={() =>
            setSelectedEnquiryService(
              null,
            )
          }
          onWhatsApp={whatsapp ? () => {
            if (
              selectedEnquiryService
            ) {
              onServiceEnquiry(
                selectedEnquiryService,
              );
            } else {
              onSecondaryAction();
            }
          } : undefined}
        />
      </div>
      {/* =====================================================
          MOBILE CONVERSION BAR
      ====================================================== */}
      <div className="fixed inset-x-3 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 rounded-2xl border border-border/60 bg-background/95 p-1.5 shadow-2xl backdrop-blur-xl lg:hidden">
        <div className="grid grid-cols-[0.78fr_1.22fr] gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={
              () => scrollToSection("store-contact")
            }
            className="h-11 rounded-xl px-2 text-sm font-bold"
          >
            <MessageCircle className="mr-2 h-4 w-4" />
            Contact
          </Button>
          <Button
            type="button"
            onClick={
              () => handleEnquiryAction(enquiryButtonText || "Make an enquiry")
            }
            className="min-h-11 min-w-0 whitespace-normal rounded-xl px-2 text-xs font-bold text-white"
            style={{
              backgroundColor:
                brandColor,
            }}
          >
            {enquiryButtonText || "Make an enquiry"}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </>
  );
};
export default ServiceWebsite;
