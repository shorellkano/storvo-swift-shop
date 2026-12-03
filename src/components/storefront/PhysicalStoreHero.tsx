import { ArrowRight, ShoppingBag } from "lucide-react";

type Props = {
  storeName: string;
  headline: string;
  description?: string | null;
  banner?: string | null;
  mobileBanner?: string | null;
  productImage?: string | null;
  brandColor: string;
  productCount: number;
  ctaLabel: string;
  onShop: () => void;
};

export default function PhysicalStoreHero({
  storeName, headline, description, banner, mobileBanner, productImage,
  brandColor, productCount, ctaLabel, onShop,
}: Props) {
  const image = banner || mobileBanner || productImage;
  const custom = Boolean(banner || mobileBanner);
  return (
    <section className="overflow-hidden rounded-2xl border border-border/60 bg-card">
      <div className={image ? "grid md:grid-cols-2 md:items-stretch" : ""}>
        {image && (
          <picture className="block overflow-hidden bg-muted md:order-2">
            {mobileBanner && <source media="(max-width: 767px)" srcSet={mobileBanner} />}
            <img src={image} alt={custom ? `${storeName} collection banner` : `${storeName} featured product`}
              className={custom ? "aspect-[16/9] w-full object-cover md:aspect-[3/2] md:h-full" : "aspect-[16/10] w-full object-contain md:aspect-[4/3] md:h-full"} />
          </picture>
        )}
        <div className="flex flex-col justify-center p-5 sm:p-8 lg:p-12">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: brandColor }}>
            {productCount ? "Explore our collection" : "Welcome to our store"}
          </p>
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-foreground lg:text-5xl">{headline}</h1>
          {description && <p className="mt-3 line-clamp-3 max-w-xl text-sm leading-relaxed text-muted-foreground md:line-clamp-none md:text-base">{description}</p>}
          {productCount > 0 ? (
            <button type="button" onClick={onShop} className="mt-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white" style={{ backgroundColor: brandColor }}>
              {ctaLabel} <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <p className="mt-5 flex items-center gap-2 text-sm font-medium text-muted-foreground"><ShoppingBag className="h-4 w-4" /> Our collection is coming soon.</p>
          )}
        </div>
      </div>
    </section>
  );
}
