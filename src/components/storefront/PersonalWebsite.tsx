type PersonalWebsiteProps = {
  layout: "portfolio" | "personal-brand";
  name: string;
  headline: string;
  introduction: string;
  bio: string;
  image?: string | null;
  work: { title: string; description?: string; imageUrl: string }[];
  email?: string | null;
  whatsapp?: string | null;
};

export default function PersonalWebsite({ layout, name, headline, introduction, bio, image, work, email, whatsapp }: PersonalWebsiteProps) {
  const portfolio = layout === "portfolio";
  const phone = whatsapp?.replace(/\D/g, "");
  const contact = email ? "mailto:" + email : phone ? "https://wa.me/" + phone : undefined;
  const projects = work.length > 0 && (
    <section className="border-t border-current/15 px-6 py-14 sm:px-12">
      <h2 className="font-serif text-4xl">{portfolio ? "Selected work" : "Work and highlights"}</h2>
      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        {work.map((item, index) => (
          <figure key={item.imageUrl + index}>
            <img src={item.imageUrl} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-sm object-cover" />
            <figcaption className="mt-4">
              <h3 className="text-xl font-semibold">{item.title}</h3>
              {item.description && <p className="mt-2 leading-relaxed">{item.description}</p>}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );

  return (
    <article className={portfolio ? "bg-[#f6f2eb] text-[#29241e]" : "bg-[#edf1ed] text-[#182e25]"}>
      <header className={image ? "grid items-center gap-8 px-6 py-14 sm:px-12 md:grid-cols-[3fr_2fr]" : "px-6 py-14 sm:px-12 sm:py-24"}>
        <div>
          {headline && headline !== name && <p className="mb-5 text-sm font-semibold">{name}</p>}
          <h1 className="max-w-4xl break-words font-serif text-5xl leading-[1.04] sm:text-7xl">{headline || name}</h1>
          {introduction && <p className="mt-6 max-w-xl text-lg leading-relaxed">{introduction}</p>}
          {contact && <a className="mt-8 inline-flex min-h-12 items-center rounded-full border border-current px-6 font-semibold hover:underline" href={contact}>Get in touch</a>}
        </div>
        {image && <img src={image} alt="" className="aspect-[4/5] w-full max-w-lg rounded-sm object-cover" />}
      </header>
      {portfolio && projects}
      {bio && (
        <section className="border-t border-current/15 px-6 py-14 sm:px-12">
          <h2 className="font-serif text-4xl">About</h2>
          <p className="mt-5 max-w-2xl whitespace-pre-line leading-relaxed">{bio}</p>
        </section>
      )}
      {!portfolio && projects}
    </article>
  );
}
