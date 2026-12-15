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

type PersonalWebsiteProps = {
  layout: "portfolio" | "personal-brand";
  name: string;
  template?: string;
  role?: string;
  quote?: string;
  profileUrl?: string;
  profileLabel?: string;
  headline?: string;
  introduction: string;
  bio: string;
  image?: string | null;
  background?: string;
  accent?: string;
  work: { title: string; description?: string; imageUrl: string }[];
  email?: string | null;
  whatsapp?: string | null;
};

export default function PersonalWebsite({
  layout,
  name,
  template,
  role,
  quote,
  profileUrl,
  profileLabel,
  headline,
  introduction,
  bio,
  image,
  background,
  accent,
  work,
  email,
  whatsapp,
}: PersonalWebsiteProps) {
  const portfolio = layout === "portfolio";
  const studio = !portfolio && template === "studio";
  const archive = portfolio && template === "archive";
  const surface = background || (studio ? "#E6A472" : archive ? "#262B28" : portfolio ? "#E8EDF7" : "#102653");
  const profileLink = websiteLink(profileUrl);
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
      <div className={archive ? "mt-10 grid gap-10" : "mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3"}>
        {work.map((item, index) => {
          const link = websiteLink(item.description);
          return (
            <figure key={item.imageUrl + index} className={archive ? "grid items-center gap-6 border-b border-current/20 pb-8 md:grid-cols-2" : undefined}>
              <img src={item.imageUrl} alt="" loading="lazy"
                className="aspect-[4/3] w-full bg-white object-contain" />
              <figcaption className="py-4">
                <h3 className="font-serif text-3xl">{item.title}</h3>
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
    <article style={{ backgroundColor: surface, color: ink }}>
      <div className="mx-auto max-w-[90rem]">
        <nav aria-label="Personal website" className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-current/20 px-6 py-5 sm:px-12 lg:px-16">
          <a href="#personal-home" className="font-semibold tracking-tight hover:underline">{name}</a>
          <div className="flex flex-wrap gap-5 text-sm">
            {bio && <a href="#personal-about" className="hover:underline">About</a>}
            {hasWork && <a href="#personal-work" className="hover:underline">Work</a>}
            {contact && <a href="#personal-contact" className="hover:underline">Contact</a>}
          </div>
        </nav>
        <header id="personal-home" className={studio ? "grid justify-items-center px-6 py-12 text-center sm:px-12 lg:py-20" : image
          ? "grid md:min-h-[40rem] " + (portfolio ? "md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]" : "md:grid-cols-2")
          : "px-6 py-16 sm:px-12 lg:px-16 lg:py-24"}>
          <div className={studio ? "min-w-0 pt-8" : image ? "min-w-0 self-center px-6 py-12 sm:px-12 lg:px-16" : "min-w-0"}>
            <span aria-hidden="true" className={"mb-6 block h-1 w-16 " + (studio ? "mx-auto" : "")} style={{ backgroundColor: accent || "#D93446" }} />
            <h1 className="break-words font-serif text-6xl leading-[0.98] tracking-[-0.055em] sm:text-8xl xl:text-9xl">{name}</h1>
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
          {image && (
            <figure className={studio ? "relative order-first m-0 aspect-square w-full max-w-[22rem] overflow-hidden rounded-full" : "relative order-first m-0 aspect-[4/5] overflow-hidden md:aspect-auto " + (portfolio ? "" : "md:order-last")}>
              <img src={image} alt={name} fetchPriority="high" className="absolute inset-0 size-full object-cover object-[center_32%]" />
            </figure>
          )}
        </header>
        {portfolio && projects}
        {bio && (
          <section id="personal-about" className="grid scroll-mt-24 gap-6 border-t border-current/20 px-6 py-16 sm:px-12 md:grid-cols-[1fr_2fr] lg:px-16">
            <h2 className="font-serif text-4xl tracking-tight sm:text-5xl">About</h2>
            <div>
              <p className="max-w-prose whitespace-pre-line text-lg leading-relaxed">{bio}</p>
              {quote && <blockquote className="mt-8 border-l-2 pl-5 font-serif text-2xl">{quote}</blockquote>}
              {profileLink && <a href={profileLink} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block underline underline-offset-4">{profileLabel || "Professional profile"}</a>}
            </div>
          </section>
        )}
        {!portfolio && projects}
        {contact && (
          <footer id="personal-contact" className="flex scroll-mt-24 flex-wrap items-center justify-between gap-6 border-t border-current/20 px-6 py-12 sm:px-12 lg:px-16">
            <h2 className="font-serif text-4xl tracking-tight">Get in touch</h2>
            <a href={contact} className="break-all font-medium underline underline-offset-4">{email || "Message me on WhatsApp"}</a>
          </footer>
        )}
      </div>
    </article>
  );
}
