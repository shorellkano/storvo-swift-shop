type PersonalWebsiteProps = {
  layout: "portfolio" | "personal-brand";
  name: string;
  introduction: string;
  bio: string;
  image?: string | null;
  work: { title: string; description?: string; imageUrl: string }[];
  email?: string | null;
  whatsapp?: string | null;
};

export default function PersonalWebsite({
  layout,
  name,
  introduction,
  bio,
  image,
  work,
  email,
  whatsapp,
}: PersonalWebsiteProps) {
  const portfolio = layout === "portfolio";
  const phone = whatsapp?.replace(/\D/g, "");
  const contact = email ? "mailto:" + email : phone ? "https://wa.me/" + phone : undefined;
  const paragraphs = introduction.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const hasWork = work.length > 0;
  const projects = hasWork && (
    <section id="personal-work" className="scroll-mt-24 border-t border-current/20 px-6 py-16 sm:px-12 lg:px-16">
      <h2 className="font-serif text-4xl tracking-tight sm:text-5xl">{portfolio ? "Selected work" : "Projects and ventures"}</h2>
      <div className="mt-10 grid gap-x-8 gap-y-12 md:grid-cols-2">
        {work.map((item, index) => (
          <figure key={item.imageUrl + index} className={index === 0 ? "md:col-span-2" : undefined}>
            <img src={item.imageUrl} alt="" loading="lazy"
              className={index === 0 ? "aspect-[16/9] w-full object-cover" : "aspect-[4/3] w-full object-cover"} />
            <figcaption className="border-b border-current/20 py-5">
              <h3 className="font-serif text-3xl">{item.title}</h3>
              {item.description && <p className="mt-2 max-w-prose leading-relaxed">{item.description}</p>}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );

  return (
    <article className={portfolio ? "bg-[#f7f4ee] text-[#24211f]" : "bg-[#151619] text-[#f9f3e9]"}>
      <div className="mx-auto max-w-[90rem]">
        <nav aria-label="Personal website" className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-current/20 px-6 py-5 sm:px-12 lg:px-16">
          <a href="#personal-home" className="font-semibold tracking-tight hover:underline">{name}</a>
          <div className="flex flex-wrap gap-5 text-sm">
            {bio && <a href="#personal-about" className="hover:underline">About</a>}
            {hasWork && <a href="#personal-work" className="hover:underline">Work</a>}
            {contact && <a href="#personal-contact" className="hover:underline">Contact</a>}
          </div>
        </nav>
        <header id="personal-home" className={image
          ? "grid items-end gap-10 px-6 py-14 sm:px-12 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:px-16 lg:py-20"
          : "px-6 py-16 sm:px-12 lg:px-16 lg:py-24"}>
          <div className="min-w-0">
            <h1 className="break-words font-serif text-6xl leading-[0.98] tracking-[-0.055em] sm:text-8xl xl:text-9xl">{name}</h1>
            {paragraphs.map((paragraph, index) => (
              <p key={index} className="mt-5 max-w-[58ch] text-base leading-relaxed sm:text-lg">{paragraph}</p>
            ))}
            {(hasWork || contact) && <div className="mt-8 flex flex-wrap items-center gap-6">
              {contact && <a href="#personal-contact" className="inline-flex min-h-12 items-center bg-[#dfbea0] px-6 font-semibold text-[#201911] hover:bg-[#efd3b8]">Get in touch <span aria-hidden="true" className="ml-3">↗</span></a>}
              {hasWork && <a href="#personal-work" className="font-medium underline underline-offset-4">Explore my work</a>}
            </div>}
          </div>
          {image && <img src={image} alt="" className="aspect-[4/5] w-full max-w-xl object-cover" />}
        </header>
        {portfolio && projects}
        {bio && (
          <section id="personal-about" className="grid scroll-mt-24 gap-6 border-t border-current/20 px-6 py-16 sm:px-12 md:grid-cols-[1fr_2fr] lg:px-16">
            <h2 className="font-serif text-4xl tracking-tight sm:text-5xl">About</h2>
            <p className="max-w-prose whitespace-pre-line text-lg leading-relaxed">{bio}</p>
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
