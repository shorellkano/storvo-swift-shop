import { ArrowRight, ShoppingBag } from "lucide-react";

type Props = {
  storeName: string;
  headline: string;
  description?: string | null;
  banner?: string | null;
  galleryImage?: string | null;
  productImage?: string | null;
  brandColor: string;
  accentColor: string;
  theme: "luxe" | "bold" | "organic" | "minimal";
  productCount: number;
  ctaLabel: string;
  onShop: () => void;
};

export default function PhysicalStoreHero({
  storeName, headline, description, banner, galleryImage, productImage,
  brandColor, accentColor, theme, productCount, ctaLabel, onShop,
}: Props) {
  const image = banner || galleryImage || productImage;
  const custom = Boolean(banner);
  const editorial = theme === "luxe" || theme === "organic";
  return (
    <section className="overflow-hidden rounded-2xl" style={{background: `linear-gradient(145deg, ${brandColor}, ${brandColor}e8)`, color: "white"}}>
      <div className={image ? "grid md:grid-cols-2 md:items-stretch" : ""}>
        {image && (
          <picture className="block overflow-hidden md:order-2" style={{backgroundColor: brandColor}}>
            <img src={image} alt={custom ? `${storeName} collection banner` : `${storeName} featured image`}
              className={custom ? "aspect-[4/3] w-full object-cover md:aspect-[3/2] md:h-full" : "aspect-square w-full object-cover object-top md:aspect-[4/5] md:h-full"} />
          </picture>
        )}
        <div className="flex flex-col justify-center p-6 sm:p-9 lg:p-14">
          <span className="mb-4 h-1 w-12 rounded-full" style={{backgroundColor:accentColor}} />
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/85">
            {storeName}
          </p>
          <h1 className={`text-3xl leading-tight tracking-tight lg:text-5xl ${editorial ? "font-normal" : "font-bold"}`} style={{fontFamily: editorial ? "Georgia, serif" : undefined}}>{headline}</h1>
          {description && <p className="mt-3 line-clamp-3 max-w-xl text-sm leading-relaxed text-white/90 md:line-clamp-none md:text-base">{description}</p>}
          {ctaLabel ? (
            <button type="button" onClick={onShop} className="mt-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold" style={{ color: brandColor }}>
              {ctaLabel} <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <p className="mt-5 flex items-center gap-2 text-sm font-medium"><ShoppingBag className="h-4 w-4" /> Our collection is coming soon.</p>
          )}
        </div>
      </div>
    </section>
  );
}
