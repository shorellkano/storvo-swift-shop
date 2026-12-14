import { ArrowDown, ArrowRight, ArrowUpRight, BriefcaseBusiness, FileDown, Package, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import storvoLogo from "@/assets/storvo-logo.png";
import Pricing from "@/components/landing/Pricing";
import Footer from "@/components/landing/Footer";

const signup = "/auth?mode=signup";
const container = "mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12";
const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-500";
const action = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#bdaaff] px-6 text-sm font-semibold text-[#171122] transition-colors hover:bg-[#d5c7ff] " + focus;

const siteTypes = [
  {
    id: "physical",
    title: "Physical products",
    description: "Put your catalogue, prices, and product options in one place customers can shop.",
    example: "Deal Flow Systems",
    href: "https://deal-flow-systems.storvo.co/",
    icon: Package,
    panel: "bg-[#eee9fc] text-[#382461]",
  },
  {
    id: "digital",
    title: "Digital products",
    description: "Give your templates, guides, and digital kits a storefront of their own.",
    example: "Upbeatz Marcom Digital",
    href: "https://upbeatz-marcom-digital.storvo.co/",
    icon: FileDown,
    panel: "bg-[#f6eaf0] text-[#582843]",
  },
  {
    id: "services",
    title: "Service websites",
    description: "Show what you do, share your work, and give customers a clear way to enquire.",
    example: "Upbeatz Events",
    href: "https://upbeatzevents.storvo.co/",
    icon: BriefcaseBusiness,
    panel: "bg-[#e9f1ec] text-[#264940]",
  },
  {
    id: "personal",
    title: "Personal websites",
    description: "Introduce yourself, highlight your work, and share your links and contact details from one site.",
    example: "Olusola Akano",
    href: "https://olusola-akano.com.ng/",
    icon: UserRound,
    panel: "bg-[#f4eee4] text-[#59402d]",
  },
] as const;

export default function Index() {
  return (
    <div className="min-h-screen bg-[#f8f7fa] font-sans text-[#18141f]">
      <header className="bg-[#15111c] text-white">
        <nav aria-label="Main navigation" className={container + " flex min-h-20 items-center justify-between gap-4"}>
          <Link to="/" aria-label="Storvo home" className={"shrink-0 rounded-lg bg-white px-2 " + focus}>
            <img src={storvoLogo} alt="" className="h-9 w-auto object-contain sm:h-10" />
          </Link>
          <div className="hidden items-center gap-8 text-sm text-white/75 md:flex">
            <a href="#examples" className={"hover:text-white " + focus}>Website examples</a>
            <a href="#pricing" className={"hover:text-white " + focus}>Pricing</a>
          </div>
          <div className="flex shrink-0 items-center gap-4 sm:gap-6">
            <Link to="/auth" data-testid="button-login-nav" className={"text-sm font-medium hover:underline " + focus}>Sign in</Link>
            <Link to={signup} data-testid="button-create-store-nav" className={action + " px-4 sm:px-6"}>Start free</Link>
          </div>
        </nav>
      </header>

      <main>
        <section className="border-t border-white/10 bg-[#15111c] text-white">
          <div className={container + " py-20 sm:py-28 lg:py-36"}>
            <div className="mx-auto max-w-5xl text-center">
              <h1 className="text-balance text-[clamp(3.25rem,8vw,7rem)] font-semibold leading-[0.99] tracking-[-0.065em]">
                Give your work a home online.
              </h1>
              <p className="mx-auto mt-7 max-w-xl text-pretty text-lg leading-relaxed text-white/75 sm:text-xl">
                Build a website for your products, services, or personal brand. Share one link wherever people find you.
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
                <Link to={signup} className={action}>Build your site <ArrowRight aria-hidden="true" className="size-4" /></Link>
                <a href="#examples" className={"inline-flex min-h-12 items-center gap-2 text-sm font-medium hover:text-[#d5c7ff] " + focus}>
                  See live examples <ArrowDown aria-hidden="true" className="size-4" />
                </a>
              </div>
            </div>
            <nav aria-label="Website types" className="mx-auto mt-16 grid max-w-4xl grid-cols-2 overflow-hidden rounded-2xl border border-white/15 sm:grid-cols-4">
              {siteTypes.map(({ id, title, icon: Icon }) => (
                <a key={id} href={"#" + id} className={"flex min-h-20 items-center gap-3 border border-white/5 px-4 text-sm font-medium transition-colors hover:bg-white/10 sm:justify-center " + focus}>
                  <Icon aria-hidden="true" className="size-5 shrink-0 text-[#c9b7ff]" />
                  {title}
                </a>
              ))}
            </nav>
          </div>
        </section>

        <section id="examples" aria-labelledby="examples-title" className={container + " scroll-mt-8 py-20 sm:py-28"}>
          <h2 id="examples-title" className="max-w-3xl text-balance text-4xl font-semibold leading-[1.04] tracking-[-0.055em] sm:text-6xl">Explore website examples.</h2>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 sm:gap-5">
            {siteTypes.map(({ id, title, description, icon: Icon, panel, ...sample }) => (
              <article id={id} key={id} className={"flex min-h-64 scroll-mt-8 flex-col items-start rounded-3xl p-7 sm:p-9 " + panel}>
                <Icon aria-hidden="true" className="mb-7 size-6" />
                <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h3>
                <p className="mt-3 max-w-sm leading-relaxed">{description}</p>
                {"href" in sample && (
                  <a href={sample.href} className={"mt-auto inline-flex min-h-12 items-center gap-2 pt-5 text-sm font-semibold underline underline-offset-4 " + focus}>
                    Visit {sample.example} <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>

        <Pricing />

        <section aria-labelledby="start-title" className="bg-[#15111c] text-white">
          <div className={container + " flex flex-col items-start justify-between gap-7 py-16 sm:py-20 md:flex-row md:items-center"}>
            <h2 id="start-title" className="text-balance text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Ready to build your site?</h2>
            <Link to={signup} className={action + " shrink-0"}>Start free <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
