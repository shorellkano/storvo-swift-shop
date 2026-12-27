import { motion, useReducedMotion } from "framer-motion";

export type GroupBusiness = {
  id: string;
  name: string;
  description: string;
  website: string;
  imageUrl: string;
  whatsapp: string;
  visible: boolean;
};

export function directoryUrl(value: string): string {
  try {
    const url = new URL(value.trim());
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

export function readGroupBusinesses(value: unknown): GroupBusiness[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 24).flatMap((entry, index) => {
    if (!entry || typeof entry !== "object" || typeof entry.name !== "string") return [];
    return [{
      id: typeof entry.id === "string" ? entry.id : String(index),
      name: entry.name.trim().slice(0, 100),
      description: typeof entry.description === "string" ? entry.description.trim().slice(0, 400) : "",
      website: typeof entry.website === "string" ? directoryUrl(entry.website) : "",
      imageUrl: typeof entry.imageUrl === "string" ? directoryUrl(entry.imageUrl) : "",
      whatsapp: typeof entry.whatsapp === "string" ? entry.whatsapp.replace(/\D/g, "").slice(0, 15) : "",
      visible: entry.visible !== false,
    }];
  });
}

export default function BusinessDirectory({ entries, preview = false }: { entries: GroupBusiness[]; preview?: boolean }) {
  const reduceMotion = useReducedMotion();
  const businesses = entries.filter((entry) => entry.visible && entry.name);
  if (!businesses.length) return null;

  return (
    <section id="group-businesses" className="scroll-mt-24 rounded-[2rem] border border-border/60 bg-card p-5 sm:p-9 lg:p-10">
      <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Our Businesses</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {businesses.map((business, index) => {
          const words = business.description.split(/\s+/);
          const longDescription = words.length > 26;
          const descriptionPreview = longDescription ? words.slice(0, 26).join(" ") + "…" : business.description;
          return (
          <motion.article key={business.id}
            initial={preview || reduceMotion ? false : { opacity: 0.72, y: 16 }}
            whileInView={preview || reduceMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.42, delay: (index % 3) * 0.055, ease: "easeOut" }}
            className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border/60 bg-background">
            {business.imageUrl && (
              <img src={business.imageUrl} alt="" loading="lazy" className="aspect-video w-full bg-muted object-cover"
                onError={(event) => { event.currentTarget.hidden = true; }} />
            )}
            <div className="flex flex-1 flex-col p-5">
              <h3 className="break-words text-xl font-semibold text-foreground">{business.name}</h3>
              {business.description && (
                <p className="mt-2 break-words text-sm leading-relaxed text-muted-foreground">{descriptionPreview}</p>
              )}
              {longDescription && (
                <details className="mt-2 text-sm text-muted-foreground">
                  <summary className="cursor-pointer font-semibold text-foreground">Read more <span className="sr-only">about {business.name}</span></summary>
                  <p className="mt-2 whitespace-pre-line break-words leading-relaxed">{business.description}</p>
                </details>
              )}
              <div className="mt-auto flex flex-wrap gap-4 pt-4 text-sm font-semibold">
                {business.website && <a className="underline underline-offset-4" href={business.website} aria-label={"Visit " + business.name + " website"}>Visit website</a>}
                {business.whatsapp && <a className="underline underline-offset-4" href={"https://wa.me/" + business.whatsapp} aria-label={"Message " + business.name + " on WhatsApp"}>WhatsApp</a>}
              </div>
            </div>
          </motion.article>
          );
        })}
      </div>
    </section>
  );
}
