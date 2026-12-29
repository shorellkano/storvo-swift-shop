import { Link } from "react-router-dom";
import { createSocialUrl } from "@/components/storefront/StoreContactFooter";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

function websiteLink(value?: string) {
  const input = value?.trim();
  if (!input || !/^(?:https?:\/\/|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#]|$))/i.test(input) || /\s/.test(input)) return undefined;
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : "https://" + input);
    return url.username || url.password ? undefined : url.href;
  } catch {
    return undefined;
  }
}

const socialPlatforms = [
  ["instagram", "Instagram"], ["facebook", "Facebook"], ["tiktok", "TikTok"],
  ["linkedin", "LinkedIn"], ["x", "X"], ["youtube", "YouTube"], ["snapchat", "Snapchat"],
] as const;

type Achievement = { title: string; date: string; caption: string; photos: string[] };

export function readAchievements(value: unknown): Achievement[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).flatMap((entry) => {
    if (!entry || typeof entry.title !== "string") return [];
    return [{
      title: entry.title.slice(0, 120),
      date: typeof entry.date === "string" ? entry.date.slice(0, 60) : "",
      caption: typeof entry.caption === "string" ? entry.caption.slice(0, 600) : "",
      photos: Array.isArray(entry.photos)
        ? entry.photos.filter((url: unknown): url is string => typeof url === "string" && Boolean(websiteLink(url))).slice(0, 3)
        : [],
    }];
  });
}

type PersonalWebsiteProps = {
  preview?: "mobile" | "desktop";
  achievements?: unknown;
  careerText?: string;
  careerPage?: boolean;
  cvUrl?: string;
  socials?: Partial<Record<(typeof socialPlatforms)[number][0], string>>;
  layout: "portfolio" | "personal-brand";
  name: string;
  logo?: string | null;
  aboutPage?: boolean;
  aboutText?: string;
  milestones?: string[];
  template?: string;
  role?: string;
  quote?: string;
  profileUrl?: string;
  profileLabel?: string;
  headline?: string;
  introduction: string;
  bio: string;
  profileHeading?: string;
  profileImage?: string | null;
  image?: string | null;
  extraImages?: string[];
  rotatePortraits?: boolean;
  showStorvoBranding?: boolean;
  background?: string;
  accent?: string;
  work: { title: string; description?: string; imageUrl: string }[];
  email?: string | null;
  whatsapp?: string | null;
};

export default function PersonalWebsite({
  layout,
  preview,
  socials,
  name,
  logo,
  aboutPage = false,
  aboutText,
  milestones = [],
  achievements,
  careerText,
  careerPage = false,
  cvUrl,
  template,
  role,
  quote,
  profileUrl,
  profileLabel,
  headline,
  introduction,
  bio,
  profileHeading,
  profileImage,
  image,
  extraImages = [],
  rotatePortraits = false,
  showStorvoBranding = false,
  background,
  accent,
  work,
  email,
  whatsapp,
}: PersonalWebsiteProps) {
  const portraits = [...new Set([image, ...extraImages].filter((url): url is string => Boolean(url)))];
  const count = portraits.length;
  const [portraitIndex, setPortraitIndex] = useState(0);
  const [playing, setPlaying] = useState(rotatePortraits);
  const reducedMotion = useReducedMotion();
  const activePortrait = count ? portraits[portraitIndex % count] : undefined;
  const nextPortrait = count > 1 ? portraits[(portraitIndex + 1) % count] : undefined;
  useEffect(() => {
    if (!nextPortrait || !playing || reducedMotion) return;
    const preload = new Image();
    preload.src = nextPortrait;
  }, [nextPortrait, playing, reducedMotion]);

  useEffect(() => {
    if (count < 2 || !playing || reducedMotion) return;
    const timer = window.setInterval(() => setPortraitIndex((index) => (index + 1) % count), 4200);
    return () => window.clearInterval(timer);
  }, [count, playing, reducedMotion]);

  const desktopHero = preview === "desktop" ? "grid-cols-2" : preview === "mobile" ? "" : "md:grid-cols-2";
  const portfolio = layout === "portfolio";
  const studio = !portfolio && template === "studio";
  const archive = portfolio && template === "archive";
  const surface = background || (studio ? "#E6A472" : archive ? "#262B28" : portfolio ? "#E8EDF7" : "#102653");
  const profileLink = websiteLink(profileUrl);
  const featuredAchievements = readAchievements(achievements).filter((entry) => entry.title.trim());
  const cvLink = websiteLink(cvUrl);
  const hasCareerPage = Boolean(careerText || cvLink);
  const hasAboutPage = Boolean(aboutText);
  const showProfile = Boolean(bio || profileImage || profileHeading || quote || profileLink);
  const profileDestination = profileLink ? new URL(profileLink) : undefined;
  const channels = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(surface.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  const ink = luminance > 0.179 ? "#000000" : "#FFFFFF";
  const phone = whatsapp?.replace(/\D/g, "");
  const contact = email ? "mailto:" + email : phone ? "https://wa.me/" + phone : undefined;
  const paragraphs = introduction.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const hasWork = work.length > 0;
  const projects = hasWork && (
    <section id="personal-work" className="scroll-mt-24 border-t border-current/20 px-6 py-16 sm:px-12 lg:px-16">
      <h2 className="font-serif text-4xl tracking-tight sm:text-5xl">{portfolio ? "Selected work" : "Projects and ventures"}</h2>
      <div className={archive ? "mt-10 grid gap-10" : "mt-10 grid gap-x-8 gap-y-12 grid-cols-2 lg:grid-cols-3"}>
        {work.map((item, index) => {
          const link = websiteLink(item.description);
          return (
            <figure key={item.imageUrl + index} className={archive ? "grid items-center gap-6 border-b border-current/20 pb-8 md:grid-cols-2" : undefined}>
              <img src={item.imageUrl} alt="" loading="lazy"
                className="aspect-[4/3] w-full bg-white object-contain" />
              <figcaption className="py-4">
                <h3 className="break-words font-serif text-xl sm:text-3xl">{item.title}</h3>
                {link ? (
                  <a href={link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block underline underline-offset-4">Visit {item.title} <span aria-hidden="true">↗</span></a>
                ) : item.description && <p className="mt-2 max-w-prose leading-relaxed">{item.description}</p>}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );

  return (
    <article style={{ backgroundColor: surface, color: ink, backgroundImage: "radial-gradient(ellipse at top right, color-mix(in srgb, " + ink + " 11%, transparent), transparent 55%)" }}>
      <div className="mx-auto max-w-[90rem]">
        {!preview && <nav aria-label="Personal website" className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-5 sm:px-12 lg:px-16">
          <Link to="." aria-label={name + " home"} className="font-semibold tracking-tight hover:underline">
            {logo ? <img src={logo} alt={name} className="h-10 w-auto max-w-36 rounded bg-white object-contain px-2 py-1" /> : name}
          </Link>
          <div className="flex flex-wrap gap-5 text-sm">
            {hasAboutPage ? <Link to="?page=about" className="hover:underline">About Me</Link> : showProfile && <Link to={careerPage ? ".#personal-about" : "#personal-about"} className="hover:underline">About</Link>}
            {hasCareerPage && <Link to="?page=career" className="hover:underline">Career</Link>}
            {hasWork && <Link to={aboutPage || careerPage ? ".#personal-work" : "#personal-work"} className="hover:underline">Work</Link>}
            {contact && <Link to={aboutPage || careerPage ? ".#personal-contact" : "#personal-contact"} className="hover:underline">Contact</Link>}
          </div>
        </nav>}
        {careerPage && hasCareerPage ? (
          <section className="px-6 py-16 sm:px-12 lg:px-16">
            <Link to="." className="text-sm font-semibold underline underline-offset-4">Back to homepage</Link>
            <h1 id="store-main-content" tabIndex={-1} className="mt-6 scroll-mt-20 font-serif text-5xl tracking-tight sm:text-7xl">Career</h1>
            {careerText && <p className="mt-6 max-w-prose whitespace-pre-line text-lg leading-relaxed">{careerText}</p>}
            {cvLink && <a href={cvLink} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block underline underline-offset-4">View CV</a>}
          </section>
        ) : aboutPage && hasAboutPage ? (
          <section className="grid items-start gap-8 px-6 py-16 sm:px-12 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:px-16">
            <div>
              <Link to="." className="text-sm font-semibold underline underline-offset-4">Back to homepage</Link>
              <h1 id="store-main-content" tabIndex={-1} className="mt-6 scroll-mt-20 break-words font-serif text-5xl tracking-tight sm:text-7xl">About Me</h1>
              <p className="mt-6 max-w-prose whitespace-pre-line text-lg leading-relaxed">{aboutText}</p>
            </div>
            {profileImage && <img src={profileImage} alt={name} className="max-h-[34rem] w-full object-cover object-top" />}
          </section>
        ) : (
        <>
        <header id="personal-home" className={studio ? "grid justify-items-center px-6 py-12 text-center sm:px-12 lg:py-20" : activePortrait
          ? "grid items-center gap-5 px-6 pb-12 pt-4 sm:gap-7 sm:px-12 md:min-h-[36rem] lg:px-16 lg:pb-20 lg:pt-10 " + desktopHero
          : "px-6 py-16 sm:px-12 lg:px-16 lg:py-24"}>
          <div className={studio ? "min-w-0 pt-8" : activePortrait ? "min-w-0 self-center md:py-8 md:pr-7" : "min-w-0"}>
            <span aria-hidden="true" className={"mb-6 block h-1 w-16 " + (studio ? "mx-auto" : "")} style={{ backgroundColor: accent || "#D93446" }} />
            {logo && <img src={logo} alt="" className="mb-5 h-14 w-auto max-w-48 rounded bg-white object-contain px-3 py-1" />}
            <h1 id="store-main-content" tabIndex={-1} className="scroll-mt-20 break-words font-serif text-[clamp(3.1rem,7vw,7.5rem)] leading-[0.94] tracking-[-0.065em]">{name}</h1>
            {role && <p className="mt-4 text-lg font-semibold">{role}</p>}
            {headline && headline !== name && headline !== role && <p className="mt-4 text-xl font-medium">{headline}</p>}
            {paragraphs.map((paragraph, index) => (
              <p key={index} className={"mt-5 max-w-[58ch] text-base leading-relaxed sm:text-lg " + (studio ? "mx-auto" : "")}>{paragraph}</p>
            ))}
            {(hasWork || contact) && <div className={"mt-8 flex flex-wrap items-center gap-6 " + (studio ? "justify-center" : "")}>
              {contact && <a href="#personal-contact" className="inline-flex min-h-12 items-center border border-current px-6 font-semibold hover:underline">Get in touch <span aria-hidden="true" className="ml-3">↗</span></a>}
              {hasWork && <a href="#personal-work" className="font-medium underline underline-offset-4">Explore my work</a>}
            </div>}
          </div>
          {activePortrait && (
            <figure className={studio ? "relative order-first m-0 aspect-square w-full max-w-[22rem] overflow-hidden rounded-full" : "isolate relative order-first m-0 aspect-[4/5] max-h-[65svh] w-full overflow-hidden rounded-t-[32%] rounded-b-lg bg-black/15 md:max-h-none " + (portfolio || preview === "mobile" ? "" : preview === "desktop" ? "order-last" : "md:order-last")}>
              <motion.img key={activePortrait} src={activePortrait} alt={name}
                initial={reducedMotion ? false : { opacity: 0.85, scale: 1.065 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  opacity: { duration: reducedMotion ? 0 : 0.35 },
                  scale: { duration: reducedMotion ? 0 : count === 1 ? 2.2 : 1.2, ease: [0.22, 1, 0.36, 1] },
                }}
                className="absolute inset-0 size-full object-cover object-top" />
              {count > 1 && (
                <div className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-center gap-1 sm:bottom-4">
                  {portraits.map((url, index) => (
                    <button key={url} type="button" aria-label={"Show portrait " + (index + 1)}
                      aria-pressed={activePortrait === url}
                      onClick={() => { setPlaying(false); setPortraitIndex(index); }}
                      className={"grid size-10 place-items-center rounded-full bg-black/80 text-sm text-white " + (activePortrait === url ? "ring-2 ring-white" : "")}>
                      {index + 1}
                    </button>
                  ))}
                  {!reducedMotion && <button type="button" onClick={() => setPlaying((value) => !value)}
                    className="ml-1 min-h-10 rounded-full bg-black/80 px-4 text-sm text-white">
                    {playing ? "Pause" : "Play"}
                  </button>}
                </div>
              )}
            </figure>
          )}
        </header>
        {portfolio && projects}
        {showProfile && (
          <section id="personal-about" className="grid scroll-mt-24 gap-8 border-t border-current/20 px-6 py-16 sm:px-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] md:items-center lg:px-16">
            {profileImage && <img src={profileImage} alt={name} loading="lazy" className="aspect-[4/5] w-full max-w-sm object-cover object-top" />}
            <div className={profileImage ? undefined : "md:col-span-2"}>
              <h2 className="font-serif text-4xl tracking-tight sm:text-5xl">{profileHeading || "About"}</h2>
              {bio && <p className="mt-6 max-w-prose whitespace-pre-line text-lg leading-relaxed">{bio}</p>}
              {hasAboutPage && <Link to="?page=about" className="mt-6 block font-semibold underline underline-offset-4">Read my story</Link>}
              {quote && <blockquote className="mt-8 border-l-2 pl-5 font-serif text-2xl">{quote}</blockquote>}
              {profileLink && <a href={profileLink} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block underline underline-offset-4">{profileLabel || "Professional profile"}</a>}
            </div>
          </section>
        )}
        {!portfolio && projects}
        </>
        )}
        {!careerPage && featuredAchievements.length > 0 && (
          <section className="border-t border-current/20 px-6 py-14 sm:px-12 lg:px-16">
            <h2 className="font-serif text-4xl tracking-tight sm:text-5xl">Milestones &amp; achievements</h2>
            <div className="mt-8 grid gap-8 md:grid-cols-2">
              {featuredAchievements.map((entry, index) => (
                <article key={index} className="min-w-0 border-b border-current/20 pb-6">
                  {entry.photos.length > 0 && <div className={entry.photos.length === 1 ? "mb-5" : "mb-5 grid grid-cols-2 gap-2"}>
                    {entry.photos.map((photo, photoIndex) => (
                      <a key={photoIndex} href={websiteLink(photo)} target="_blank" rel="noopener noreferrer" aria-label={entry.title + " photo " + (photoIndex + 1)}>
                        <img src={photo} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-lg bg-black/10 object-contain" />
                      </a>
                    ))}
                  </div>}
                  {entry.date && <p className="mb-2 text-sm font-medium">{entry.date}</p>}
                  <h3 className="break-words font-serif text-2xl">{entry.title}</h3>
                  {entry.caption && <p className="mt-2 whitespace-pre-line break-words leading-relaxed">{entry.caption}</p>}
                </article>
              ))}
            </div>
          </section>
        )}
        {!careerPage && milestones.length > 0 && (
          <section className="border-t border-current/20 px-6 py-14 sm:px-12 lg:px-16">
            <h2 className="font-serif text-4xl tracking-tight sm:text-5xl">Milestones</h2>
            <ol className="mt-8 max-w-prose border-l border-current/30 pl-6">
              {milestones.map((milestone, index) => (
                <li key={index} className="relative py-3 leading-relaxed before:absolute before:-left-[29px] before:top-5 before:size-2 before:rounded-full before:bg-current">
                  {milestone}
                </li>
              ))}
            </ol>
          </section>
        )}
        {contact && (
          <section id="personal-contact" className="flex scroll-mt-24 flex-wrap items-center justify-between gap-6 border-t border-current/20 px-6 py-12 sm:px-12 lg:px-16">
            <h2 className="font-serif text-4xl tracking-tight">Get in touch</h2>
            <a href={contact} className="break-all font-medium underline underline-offset-4">{email || "Message me on WhatsApp"}</a>
          </section>
        )}
        {!preview && <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-current/20 px-6 py-8 text-sm sm:px-12 lg:px-16">
          <Link to="." className="font-semibold hover:underline">{name}</Link>
          <nav aria-label="Social and contact links" className="flex flex-wrap gap-4">
            {socialPlatforms.map(([platform, label]) => {
              const value = socials?.[platform];
              if (!value) return null;
              const url = websiteLink(createSocialUrl(platform, value));
              if (!url) return null;
              const destination = new URL(url);
              if (profileDestination &&
                destination.hostname.replace(/^www\./, "") === profileDestination.hostname.replace(/^www\./, "") &&
                destination.pathname.replace(/\/$/, "") === profileDestination.pathname.replace(/\/$/, "")) return null;
              return <a key={platform} href={url} target="_blank" rel="noopener noreferrer" className="hover:underline">{label}</a>;
            })}
            {phone && <a href={"https://wa.me/" + phone} className="hover:underline">WhatsApp</a>}
            {showStorvoBranding && <a href="https://app.storvo.co/" className="hover:underline">Built with Storvo</a>}
          </nav>
        </footer>}
      </div>
    </article>
  );
}
