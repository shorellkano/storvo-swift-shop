import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ShieldCheck, Store } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type BusinessModel =
  | "product"
  | "service"
  | "digital";

type PolicyType =
  | "privacy"
  | "terms"
  | "cookies"
  | "refunds"
  | "delivery"
  | "digital-access"
  | "cancellations";

const asObject = (
  value: unknown,
): Record<string, any> =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};

const firstString = (
  ...values: unknown[]
) => {
  for (const value of values) {
    if (
      typeof value === "string" &&
      value.trim()
    ) {
      return value.trim();
    }
  }

  return "";
};

const resolveBusinessModel = (
  store: any,
): BusinessModel => {
  const config = asObject(
    store?.storefront_config,
  );

  const homepage = asObject(
    config.homepage,
  );

  const storefront = asObject(
    config.storefront,
  );

  const configured =
    firstString(
      config.businessModel,
      config.storefrontType,
      homepage.storefrontType,
      storefront.type,
      storefront.mode,
    ).toLowerCase();

  if (configured === "service") {
    return "service";
  }

  if (configured === "digital") {
    return "digital";
  }

  return "product";
};

const POLICY_TITLES: Record<
  PolicyType,
  string
> = {
  privacy: "Privacy Policy",
  terms: "Terms and Conditions",
  cookies: "Cookie Policy",
  refunds: "Returns and Refunds",
  delivery: "Delivery Policy",
  "digital-access":
    "Digital Access Policy",
  cancellations:
    "Cancellation Policy",
};

const StoreLegalPage = () => {
  const { slug, policy } =
    useParams<{
      slug: string;
      policy: PolicyType;
    }>();

  const [store, setStore] =
    useState<any>(null);

  const [loading, setLoading] =
    useState(true);

  useEffect(() => {
    const fetchStore = async () => {
      if (!slug) {
        setLoading(false);
        return;
      }

      const { data } =
        await supabase
          .from("stores")
          .select("*")
          .eq("slug", slug)
          .eq("is_active", true)
          .maybeSingle();

      setStore(data || null);
      setLoading(false);
    };

    fetchStore();
  }, [slug]);

  const businessModel =
    useMemo(
      () =>
        store
          ? resolveBusinessModel(
              store,
            )
          : "product",
      [store],
    );

  const pageType: PolicyType =
    policy &&
    policy in POLICY_TITLES
      ? policy
      : "terms";

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
        <Store className="h-14 w-14 text-muted-foreground" />

        <h1 className="mt-4 text-2xl font-bold text-foreground">
          Store not found
        </h1>

        <Link to="/">
          <Button className="mt-6">
            Go to Storvo
          </Button>
        </Link>
      </div>
    );
  }

  const brandColor =
    store.brand_color ||
    "#6366F1";

  const email =
    store.email ||
    store.business_email ||
    "";

  const phone =
    store.phone_number ||
    store.phone ||
    "";

  const address =
    store.address ||
    store.business_address ||
    "";

  const renderPolicy = () => {
    switch (pageType) {
      case "privacy":
        return (
          <>
            <p>
              {store.name} respects
              the privacy of customers
              and visitors using this
              storefront.
            </p>

            <h2>
              Information we may
              receive
            </h2>

            <p>
              Information may include
              details you provide when
              making an enquiry,
              placing an order,
              completing checkout or
              contacting the business.
            </p>

            <h2>
              How information is used
            </h2>

            <p>
              Information may be used
              to respond to enquiries,
              process purchases,
              provide customer support,
              fulfil orders or services
              and maintain business
              records.
            </p>

            <h2>
              Payments
            </h2>

            <p>
              Payment processing may
              be handled by third-party
              payment providers.
              Payment card details are
              not intended to be stored
              directly by this
              storefront.
            </p>

            <h2>
              Contact
            </h2>

            <p>
              Contact {store.name} if
              you have questions about
              how your information is
              handled.
            </p>
          </>
        );

      case "terms":
        return (
          <>
            <p>
              These terms apply when
using the{" "}
{store.name} storefront
and when purchasing,
booking or enquiring
about its offerings.
            </p>

            <h2>
              Business information
            </h2>

            <p>
              Product, service, price,
              availability and other
              information should be
              reviewed before
              completing a purchase or
              confirming a service.
            </p>

            <h2>
              Orders and enquiries
            </h2>

            <p>
              Submitting an order,
              booking request or
              enquiry does not override
              any additional terms
              clearly communicated by
              the business.
            </p>

            <h2>
              Payments
            </h2>

            <p>
              Where online payment is
              available, transactions
              may be processed through
              an external payment
              provider.
            </p>

            <h2>
              Contact
            </h2>

            <p>
              Questions about an order,
              service or purchase
              should be directed to{" "}
              {store.name}.
            </p>
          </>
        );

      case "cookies":
        return (
          <>
            <p>
              This storefront may use
              essential browser
              technologies to operate
              correctly and improve the
              customer experience.
            </p>

            <h2>
              Essential storage
            </h2>

            <p>
              Browser storage may be
              used for features such as
              shopping carts, session
              information and basic
              storefront preferences.
            </p>

            <h2>
              Analytics
            </h2>

            <p>
              Storvo or the business
              may use basic analytics
              to understand storefront
              visits and performance.
            </p>

            <h2>
              Your browser
            </h2>

            <p>
              You can manage cookies
              and site storage through
              your browser settings,
              although disabling
              essential storage may
              affect some features.
            </p>
          </>
        );

      case "delivery":
        return (
          <>
            <p>
              This policy applies to
              physical products sold by{" "}
              {store.name}.
            </p>

            <h2>
              Delivery arrangements
            </h2>

            <p>
              Available delivery or
              collection options,
              charges and estimated
              timelines should be
              confirmed during checkout
              or directly with the
              seller.
            </p>

            <h2>
              Delivery details
            </h2>

            <p>
              Customers are responsible
              for providing accurate
              delivery information.
            </p>

            <h2>
              Delays
            </h2>

            <p>
              Where delays occur, the
              customer should contact
              the business directly for
              an update.
            </p>
          </>
        );

      case "refunds":
        return businessModel ===
          "digital" ? (
          <>
            <p>
              This policy applies to
              digital products sold by{" "}
              {store.name}.
            </p>

            <h2>
              Digital purchases
            </h2>

            <p>
              Because digital products
              may become accessible
              immediately after
              purchase, refund
              eligibility may depend on
              whether access,
              downloading or delivery
              has already occurred.
            </p>

            <h2>
              Problems with access
            </h2>

            <p>
              If a digital product is
              unavailable, materially
              different from its
              description or cannot be
              accessed, contact the
              business for support.
            </p>

            <h2>
              Refund requests
            </h2>

            <p>
              Refund requests are
              reviewed by the seller
              based on the purchase
              circumstances and any
              applicable consumer
              rights.
            </p>
          </>
        ) : (
          <>
            <p>
              This policy applies to
              physical products sold by{" "}
              {store.name}.
            </p>

            <h2>
              Returns
            </h2>

            <p>
              Customers should contact
              the seller promptly if an
              item arrives damaged,
              incorrect or materially
              different from its
              description.
            </p>

            <h2>
              Eligibility
            </h2>

            <p>
              Return and refund
              eligibility may depend on
              the condition of the
              product, the type of item,
              the reason for the return
              and applicable consumer
              rights.
            </p>

            <h2>
              Contact first
            </h2>

            <p>
              Contact {store.name}
              before returning an item
              so the correct next step
              can be confirmed.
            </p>
          </>
        );

      case "digital-access":
        return (
          <>
            <p>
              This policy applies to
              digital products and
              online resources sold by{" "}
              {store.name}.
            </p>

            <h2>
              Access
            </h2>

            <p>
              Eligible digital
              purchases may be made
              available after successful
              payment or order
              confirmation.
            </p>

            <h2>
              Delivery method
            </h2>

            <p>
              Access may be provided by
              download, email, account
              access, link or another
              digital delivery method
              stated by the seller.
            </p>

            <h2>
              Access problems
            </h2>

            <p>
              Customers experiencing
              access problems should
              contact the seller using
              the contact information
              shown on this storefront.
            </p>
          </>
        );

      case "cancellations":
        return (
          <>
            <p>
              This policy applies to
              service enquiries,
              bookings and
              appointments with{" "}
              {store.name}.
            </p>

            <h2>
              Changes and
              cancellations
            </h2>

            <p>
              Customers should contact
              the business as early as
              possible if a booking or
              agreed service needs to
              be changed or cancelled.
            </p>

            <h2>
              Deposits and payments
            </h2>

            <p>
              Any deposit,
              cancellation charge or
              rescheduling condition
              should be confirmed by
              the business before the
              service is booked.
            </p>

            <h2>
              Service-specific terms
            </h2>

            <p>
              Some services may require
              additional terms based on
              timing, preparation,
              third-party suppliers or
              other commitments.
            </p>
          </>
        );

      default:
        return null;
    }
  };

  return (
  <div className="min-h-screen bg-background">
    <header className="border-b border-border/60 bg-card">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
        <Link
          to={`/store/${slug}`}
          className="inline-flex items-center gap-2 text-sm font-bold text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {store.name}
        </Link>

        <div className="flex items-center gap-2">
          {store.logo_url ? (
            <img
              src={store.logo_url}
              alt={`${store.name} logo`}
              className="h-9 w-9 rounded-lg object-contain"
            />
          ) : (
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-black text-white"
              style={{
                backgroundColor: brandColor,
              }}
            >
              {store.name
                ?.charAt(0)
                .toUpperCase()}
            </div>
          )}
        </div>
      </div>
    </header>

    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm sm:p-10">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl"
          style={{
            backgroundColor: `${brandColor}14`,
            color: brandColor,
          }}
        >
          <ShieldCheck className="h-6 w-6" />
        </div>

        <p
          className="mt-6 text-xs font-black uppercase tracking-[0.18em]"
          style={{
            color: brandColor,
          }}
        >
          {store.name}
        </p>

        <h1 className="mt-2 font-display text-3xl font-black text-foreground sm:text-4xl">
          {POLICY_TITLES[pageType]}
        </h1>

        <p className="mt-3 text-sm text-muted-foreground">
          Storefront policy information for{" "}
          {store.name}.
        </p>

        <div
          className="
            mt-8
            space-y-4
            text-[15px]
            leading-7
            text-foreground
            [&_h2]:mt-8
            [&_h2]:text-lg
            [&_h2]:font-black
            [&_h2]:tracking-tight
            [&_h2]:text-foreground
            [&_p]:text-muted-foreground
          "
        >
          {renderPolicy()}
        </div>

        {(email ||
          phone ||
          address) && (
          <div className="mt-10 rounded-2xl border border-border/60 bg-muted/30 p-5">
            <h2 className="font-black text-foreground">
              Contact {store.name}
            </h2>

            <div className="mt-3 space-y-1 text-sm text-muted-foreground">
              {email && (
                <p>{email}</p>
              )}

              {phone && (
                <p>{phone}</p>
              )}

              {address && (
                <p>{address}</p>
              )}
            </div>
          </div>
        )}

        <p className="mt-8 text-xs leading-5 text-muted-foreground">
          This storefront policy provides
          general business information and
          is not a substitute for
          independent legal advice.
          Businesses remain responsible for
          ensuring their policies comply
          with applicable laws and
          regulations.
        </p>
      </div>
    </main>
  </div>
);
};

export default StoreLegalPage;