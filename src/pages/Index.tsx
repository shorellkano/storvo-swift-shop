import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, BriefcaseBusiness, FileDown, Globe2, Package, Store, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import storvoLogo from "@/assets/storvo-logo.png";
import Pricing from "@/components/landing/Pricing";
import Footer from "@/components/landing/Footer";

const signup = "/auth?mode=signup";
const primaryAction = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#512bd4] px-6 font-semibold text-white transition hover:bg-[#3f20ab] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#512bd4]";
const container = "mx-auto max-w-6xl px-5 sm:px-8";

const steps = [
  { title: "Start free", detail: "Choose a name and make the site yours." },
  { title: "Add what you offer", detail: "Add your catalogue, services, work, or contact details." },
  { title: "Share your site link", detail: "Put it in your bio, send it on WhatsApp, or add it to your posts." },
];

const websiteExamples = [
  {
    id: "physical", title: "Physical products", icon: Package, tint: "#ece5fc", ink: "#39256a",
    description: "Give shoppers one place to browse your catalogue, compare options, and see what’s available.",
    name: "Deal Flow Systems", href: "https://deal-flow-systems.storvo.co/",
  },
  {
    id: "digital", title: "Digital products", icon: FileDown, tint: "#e0eeea", ink: "#215047",
    description: "Give your templates, guides, and digital kits a dedicated storefront.",
    name: "Upbeatz Marcom Digital", href: "https://upbeatz-marcom-digital.storvo.co/",
  },
  {
    id: "services", title: "Service websites", icon: BriefcaseBusiness, tint: "#f4e2ed", ink: "#672f55",
    description: "Show your services and past work, with a clear way for customers to enquire.",
    name: "Upbeatz Events", href: "https://upbeatzevents.storvo.co/",
  },
  {
    id: "personal", title: "Personal websites", icon: UserRound, tint: "#f2e9dc", ink: "#62472e",
    description: "Create a portfolio for your work or a personal brand website that explains what you do and how to reach you.",
    name: "Olusola Akano", href: "https://olusola-akano.com.ng/",
  },
] as const;

function WebsiteShowcase() {
  const [selected, setSelected] = useState(0);
  const reduceMotion = useReducedMotion();
  const example = websiteExamples[selected];
  const Icon = example.icon;

  return (
    <section id="features" aria-labelledby="store-types" className="scroll-mt-8 border-y border-[#e9e4f2] bg-[#fbfaff] py-16 sm:py-24">
      <div className={container}>
        <h2 id="store-types" className="max-w-2xl text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.05em] sm:text-5xl">
          Choose a site that fits what you do
        </h2>
        <div className="mt-9 grid gap-7 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
          <div role="group" aria-label="Choose a website type" className="flex flex-wrap content-start gap-x-4 gap-y-1 lg:flex-col lg:gap-0">
            {websiteExamples.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected === index}
                aria-controls="website-example"
                onClick={() => setSelected(index)}
                className="relative flex min-h-12 items-center gap-3 border-b border-[#e9e4f2] py-3 pr-2 text-left text-sm font-semibold text-[#524761] transition-colors hover:text-[#512bd4] focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-[#512bd4] aria-pressed:text-[#512bd4] lg:min-h-16 lg:text-base"
              >
                <item.icon aria-hidden="true" className="size-4 shrink-0 lg:size-5" />
                {item.title}
                {selected === index && (
                  <motion.span
                    layoutId={reduceMotion ? undefined : "website-type-underline"}
                    transition={{ duration: reduceMotion ? 0 : 0.25 }}
                    className="absolute inset-x-0 -bottom-px h-0.5 bg-[#512bd4]"
                  />
                )}
              </button>
            ))}
          </div>
          <div id="website-example" aria-live="polite" className="min-w-0 overflow-hidden rounded-[1.75rem] border border-[#e9e4f2] bg-white shadow-[0_22px_48px_-36px_#301856]">
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{ backgroundColor: example.tint }}
              transition={{ duration: reduceMotion ? 0 : 0.55 }}
              className="relative isolate flex h-56 items-center justify-center overflow-hidden px-8 sm:h-80"
            >
              <span className="absolute -right-24 top-[-55%] aspect-square w-[65%] rounded-full border border-white/60" />
              <span className="absolute -left-20 bottom-[-65%] aspect-square w-[65%] rounded-full border border-white/60" />
              <AnimatePresence initial={false}>
                <motion.div
                  key={example.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 22, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.98 }}
                  transition={{ duration: reduceMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute grid h-40 w-[76%] max-w-[24rem] grid-rows-[auto_1fr] overflow-hidden rounded-2xl border border-white/90 bg-white shadow-[0_20px_48px_-20px_#30185677] sm:h-56"
                  style={{ color: example.ink }}
                >
                  <div className="flex items-center gap-1.5 border-b border-black/5 px-4 py-3">
                    <span className="size-1.5 rounded-full bg-current opacity-30" />
                    <span className="size-1.5 rounded-full bg-current opacity-20" />
                    <span className="size-1.5 rounded-full bg-current opacity-10" />
                    <span className="ml-2 text-[10px] font-semibold sm:text-xs">{example.title}</span>
                  </div>
                  <div className="flex min-h-0 gap-3 p-3 sm:gap-4 sm:p-5">
                    <motion.div
                      initial={reduceMotion ? false : { opacity: 0, scale: 0.88 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : 0.08 }}
                      className={"grid min-h-0 shrink-0 place-items-center self-stretch rounded-xl " + (example.id === "personal" ? "w-1/3" : "w-1/2")}
                      style={{ backgroundColor: example.tint }}
                    >
                      <Icon className="size-7 sm:size-10" strokeWidth={1.4} />
                    </motion.div>
                    <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 sm:gap-3">
                      <span className="h-2 w-4/5 rounded-full bg-current opacity-75 sm:h-2.5" />
                      <span className="h-1.5 w-full rounded-full bg-current opacity-15" />
                      <span className="h-1.5 w-2/3 rounded-full bg-current opacity-15" />
                      <span className="mt-2 h-5 w-1/2 rounded-full bg-current opacity-80 sm:h-6" />
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
            <div className="flex flex-col gap-3 px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-7 sm:px-8">
              <p className="max-w-md text-sm leading-relaxed text-[#524761] sm:text-base">{example.description}</p>
              <div className="flex shrink-0 flex-col items-start sm:items-end">
              <a href={example.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start text-sm font-semibold text-[#512bd4] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-[#512bd4]">
                Visit {example.name}<span className="sr-only"> (opens in a new tab)</span> <ArrowRight aria-hidden="true" className="size-4" />
              </a>
                {example.id === "physical" && (
              <a href="https://wigs-by-layla.storvo.co/" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start text-sm font-semibold text-[#512bd4] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-[#512bd4]">
                Visit Wigs by Layla<span className="sr-only"> (opens in a new tab)</span> <ArrowRight aria-hidden="true" className="size-4" />
              </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Index() {
  return (
    <div className="min-h-screen bg-[#faf9fe] text-[#201539]">
      <header className="border-b border-[#e9e4f2] bg-white">
        <nav aria-label="Main navigation" className={container + " flex min-h-20 items-center justify-between gap-3"}>
          <Link to="/" aria-label="Storvo home" className="shrink-0">
            <img src={storvoLogo} alt="Storvo" className="h-10 w-auto object-contain sm:h-12" />
          </Link>
          <div className="hidden items-center gap-7 text-sm font-medium md:flex">
            <a href="#features" className="hover:underline">Website types</a>
            <a href="#how-it-works" className="hover:underline">How it works</a>
            <a href="#pricing" className="hover:underline">Pricing</a>
          </div>
          <div className="flex items-center gap-3 sm:gap-5">
            <Link to="/auth" data-testid="button-login-nav" className="whitespace-nowrap text-sm font-semibold hover:underline">Sign in</Link>
            <Link to={signup} data-testid="button-create-store-nav" className={primaryAction + " whitespace-nowrap px-4 text-xs sm:text-sm"}>
              Start free
            </Link>
          </div>
        </nav>
        <div className={container + " flex flex-wrap gap-x-5 gap-y-2 border-t border-[#e9e4f2] py-3 text-sm font-medium md:hidden"}>
          <a href="#features">Website types</a>
          <a href="#how-it-works">How it works</a>
          <a href="#pricing">Pricing</a>
        </div>
      </header>

      <main>
        <section className={container + " grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1fr_0.92fr] lg:gap-12"}>
          <div>
            <h1 className="max-w-2xl text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Give your work <span className="text-[#512bd4]">a home online.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#524761]">
              Build a website for your products, digital downloads, services, or personal brand. Share one link wherever people find you.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link to={signup} className={primaryAction}>
                Start free <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <a href="#features" className="inline-flex min-h-12 items-center gap-2 text-sm font-semibold hover:underline">
                Explore website types <ArrowDown aria-hidden="true" className="size-4" />
              </a>
            </div>
          </div>

          <div aria-hidden="true" className="relative overflow-hidden rounded-[2rem] bg-[#211337] p-5 sm:p-9">
            <div className="rounded-[1.5rem] border border-white/75 bg-white p-3 shadow-[0_22px_65px_-35px_#412478] sm:p-4">
              <div className="flex items-center gap-2 px-2 pb-3 text-sm font-bold">
                <Store className="size-4 text-[#512bd4]" /> Your Storvo website
              </div>
              <div className="rounded-2xl bg-[#301856] px-5 py-7 text-white sm:px-7">
                <Globe2 className="mb-4 size-5 text-[#d4c0ff]" />
                <p className="max-w-xs text-3xl font-extrabold tracking-tight sm:text-4xl">Make it yours.</p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#f0eaff] p-4 text-sm font-semibold"><Package className="mb-3 size-5 text-[#512bd4]" /> Products</div>
                <div className="rounded-xl bg-[#edf5f3] p-4 text-sm font-semibold"><FileDown className="mb-3 size-5 text-[#246253]" /> Digital products</div>
                <div className="rounded-xl bg-[#f9edf4] p-4 text-sm font-semibold"><BriefcaseBusiness className="mb-3 size-5 text-[#7d315c]" /> Services</div>
                <div className="rounded-xl bg-[#f5f0e8] p-4 text-sm font-semibold"><UserRound className="mb-3 size-5 text-[#78552e]" /> Personal sites</div>
              </div>
            </div>
          </div>
        </section>

        <WebsiteShowcase />

        <section id="how-it-works" aria-labelledby="setup" className={container + " scroll-mt-8 py-14 sm:py-20"}>
          <h2 id="setup" className="text-3xl font-extrabold tracking-tight sm:text-4xl">From setup to shared</h2>
          <ol className="mt-8 grid list-decimal gap-7 pl-6 marker:font-bold marker:text-[#512bd4] md:grid-cols-3 md:gap-10">
            {steps.map((step) => (
              <li key={step.title} className="pl-2">
                <h3 className="text-lg font-bold">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-[#524761]">{step.detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <Pricing />

        <section aria-labelledby="create-store" className={container + " py-14 sm:py-20"}>
          <div className="flex flex-col items-start justify-between gap-6 rounded-[2rem] bg-[#301856] px-7 py-9 text-white sm:px-12 lg:flex-row lg:items-center">
            <h2 id="create-store" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Ready to build your site?</h2>
            <Link to={signup} className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-white px-6 font-semibold text-[#301856] hover:bg-[#efe8ff]">
              Start free <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
