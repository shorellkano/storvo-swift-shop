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

        <section id="features" aria-labelledby="store-types" className="scroll-mt-8 border-y border-[#e9e4f2] bg-white py-14 sm:py-20">
          <div className={container}>
            <h2 id="store-types" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Choose a site that fits what you do</h2>
            <div className="mt-7 grid gap-5 md:grid-cols-2">
              <article className="rounded-3xl bg-[#f1ebff] p-7 sm:p-9">
                <Package aria-hidden="true" className="mb-5 size-7 text-[#512bd4]" />
                <h3 className="text-2xl font-bold">Physical products</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-[#524761]">Show your catalogue, prices, photos, and product options. Give customers a single link to browse your range.</p>
                <a href="https://deal-flow-systems.storvo.co/" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline">
                  Visit Deal Flow Systems <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              </article>
              <article className="rounded-3xl bg-[#f9edf4] p-7 sm:p-9">
                <BriefcaseBusiness aria-hidden="true" className="mb-5 size-7 text-[#7d315c]" />
                <h3 className="text-2xl font-bold">Service website</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-[#524761]">Show what you do, share examples of your work, and make it easy for customers to enquire.</p>
                <a href="https://upbeatzevents.storvo.co/" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-[#612247] hover:underline">
                  See Upbeatz Events <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              </article>
              <article className="rounded-3xl bg-[#edf5f3] p-7 sm:p-9">
                <FileDown aria-hidden="true" className="mb-5 size-7 text-[#246253]" />
                <h3 className="text-2xl font-bold">Digital products</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-[#524761]">Give templates, guides, and other digital products a storefront with room to show what buyers get.</p>
                <a href="https://upbeatz-marcom-digital.storvo.co/" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline">
                  Visit Upbeatz Marcom Digital <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              </article>
              <article className="rounded-3xl bg-[#f5f0e8] p-7 sm:p-9">
                <UserRound aria-hidden="true" className="mb-5 size-7 text-[#78552e]" />
                <h3 className="text-2xl font-bold">Personal website</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-[#524761]">Introduce yourself, highlight your work, and give people one place to find your links and contact details.</p>
                <a href="https://olusola-akano.com.ng/" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline">
                  View Olusola Akano’s website <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              </article>
            </div>
          </div>
        </section>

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
