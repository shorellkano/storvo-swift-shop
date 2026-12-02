import {
  useEffect,
  useState,
} from "react";

import {
  Mail,
  MessageSquareText,
  Phone,
  Send,
  UserRound,
  X,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { toast } from "sonner";

const db = supabase as any;

interface ServiceEnquiryModalProps {
  storeSlug?: string;
  open: boolean;
  serviceTitle: string;
  storeName: string;
  brandColor: string;

  onClose: () => void;

  onWhatsApp?: () => void;
}

const resolveStoreSlug =
  () => {
    const pathname =
      window.location.pathname;

    const pathSlug =
      pathname
        .split("/store/")[1]
        ?.split("/")[0];

    if (pathSlug) {
      return pathSlug;
    }

    const hostname =
      window.location.hostname;

    if (
      hostname ===
        "localhost" ||
      hostname ===
        "127.0.0.1"
    ) {
      return "";
    }

    const parts =
      hostname.split(".");

    if (
      parts.length >= 3 &&
      parts[0] !== "app" &&
      parts[0] !== "www"
    ) {
      return parts[0];
    }

    return "";
  };

const ServiceEnquiryModal = ({
  storeSlug: suppliedStoreSlug,
  open,
  serviceTitle,
  storeName,
  brandColor,
  onClose,
  onWhatsApp,
}: ServiceEnquiryModalProps) => {
  const [
    customerName,
    setCustomerName,
  ] =
    useState("");

  const [
    customerEmail,
    setCustomerEmail,
  ] =
    useState("");

  const [
    customerPhone,
    setCustomerPhone,
  ] =
    useState("");

  const [
    message,
    setMessage,
  ] =
    useState("");

  const [
    submitting,
    setSubmitting,
  ] =
    useState(false);

  const [
    submitted,
    setSubmitted,
  ] =
    useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    setSubmitted(false);

    setMessage(
      serviceTitle
        ? `I'm interested in ${serviceTitle}.`
        : "",
    );
  }, [
    open,
    serviceTitle,
  ]);

  const handleClose =
    () => {
      if (submitting) {
        return;
      }

      setCustomerName("");
      setCustomerEmail("");
      setCustomerPhone("");
      setMessage("");
      setSubmitted(false);

      onClose();
    };

  const handleSubmit =
    async (
      event:
        React.FormEvent<HTMLFormElement>,
    ) => {
      event.preventDefault();

      const cleanName =
        customerName.trim();

      const cleanEmail =
        customerEmail.trim();

      const cleanPhone =
        customerPhone.trim();

      const cleanMessage =
        message.trim();

      if (!cleanName) {
        toast.error(
          "Please enter your name.",
        );

        return;
      }

      if (
        !cleanEmail &&
        !cleanPhone
      ) {
        toast.error(
          "Please provide an email address or phone number.",
        );

        return;
      }

      const storeSlug =
        suppliedStoreSlug || resolveStoreSlug();

      if (!storeSlug) {
        toast.error(
          "We could not identify this business. Please try again.",
        );

        return;
      }

      setSubmitting(true);

      try {
        const {
          data: storeData,
          error: storeError,
        } =
          await db
            .from("stores")
            .select(
              "id, name, is_active",
            )
            .eq(
              "slug",
              storeSlug,
            )
            .eq(
              "is_active",
              true,
            )
            .maybeSingle();

        if (
          storeError ||
          !storeData
        ) {
          throw (
            storeError ||
            new Error(
              "Business not found.",
            )
          );
        }

        let serviceId:
          | string
          | null = null;

        if (serviceTitle) {
          const {
            data:
              serviceData,
          } =
            await db
              .from(
                "services",
              )
              .select("id")
              .eq(
                "store_id",
                storeData.id,
              )
              .eq(
                "name",
                serviceTitle,
              )
              .eq(
                "is_active",
                true,
              )
              .limit(1)
              .maybeSingle();

          serviceId =
            serviceData?.id ||
            null;
        }

        const {
          error:
            enquiryError,
        } =
          await db
            .from(
              "service_enquiries",
            )
            .insert({
              store_id:
                storeData.id,

              service_id:
                serviceId,

             // Original Storvo enquiry fields
client_name:
  cleanName,

client_email:
  cleanEmail ||
  null,

client_phone:
  cleanPhone ||
  null,

// New CRM-compatible fields
customer_name:
  cleanName,

customer_email:
  cleanEmail ||
  null,

customer_phone:
  cleanPhone ||
  null,

              message:
                cleanMessage ||
                null,

              status:
                "new",

              source:
                "storefront",
            });

        if (
          enquiryError
        ) {
          throw enquiryError;
        }

        setSubmitted(true);

        toast.success(
          "Your enquiry has been sent.",
        );
      } catch (
        error: any
      ) {
        console.error(
          "Could not send service enquiry:",
          error,
        );

        toast.error(
          error?.message ||
            "We could not send your enquiry. Please try again.",
        );
      } finally {
        setSubmitting(false);
      }
    };

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Enquire about ${serviceTitle}`}
      onClick={
        handleClose
      }
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
        onClick={(
          event,
        ) =>
          event.stopPropagation()
        }
      >
        <button
          type="button"
          onClick={
            handleClose
          }
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition hover:text-foreground"
          aria-label="Close enquiry form"
        >
          <X className="h-4 w-4" />
        </button>

        <div
          className="px-6 py-7 text-white sm:px-8"
          style={{
            backgroundColor:
              brandColor,
          }}
        >
          <MessageSquareText className="h-7 w-7" />

          <p className="mt-5 text-xs font-black uppercase tracking-[0.18em] text-white/70">
            Service enquiry
          </p>

          <h2 className="mt-2 pr-10 font-display text-2xl font-black">
            {serviceTitle ||
              `Contact ${storeName}`}
          </h2>

          <p className="mt-2 text-sm leading-6 text-white/80">
            Tell{" "}
            {storeName} how
            they can help.
          </p>
        </div>

        {submitted ? (
          <div className="p-6 text-center sm:p-8">
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{
                backgroundColor:
                  `${brandColor}14`,
                color:
                  brandColor,
              }}
            >
              <Send className="h-6 w-6" />
            </div>

            <h3 className="mt-5 font-display text-xl font-black text-foreground">
              Enquiry sent
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
              Your details have
              been sent to{" "}
              {storeName}. They
              can now follow up
              with you directly.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button
                type="button"
                onClick={
                  handleClose
                }
                style={{
                  backgroundColor:
                    brandColor,
                }}
                className="text-white"
              >
                Done
              </Button>

              {onWhatsApp && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={
                    onWhatsApp
                  }
                >
                  Continue on
                  WhatsApp
                </Button>
              )}
            </div>
          </div>
        ) : (
          <form
            onSubmit={
              handleSubmit
            }
            className="space-y-5 p-6 sm:p-8"
          >
            <div>
              <label className="mb-2 block text-sm font-semibold text-foreground">
                Your name *
              </label>

              <div className="relative">
                <UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                <Input
                  value={
                    customerName
                  }
                  onChange={(
                    event,
                  ) =>
                    setCustomerName(
                      event
                        .target
                        .value,
                    )
                  }
                  placeholder="Your full name"
                  className="pl-9"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-foreground">
                  Phone
                </label>

                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                  <Input
                    value={
                      customerPhone
                    }
                    onChange={(
                      event,
                    ) =>
                      setCustomerPhone(
                        event
                          .target
                          .value,
                      )
                    }
                    placeholder="Phone number"
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-foreground">
                  Email
                </label>

                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                  <Input
                    type="email"
                    value={
                      customerEmail
                    }
                    onChange={(
                      event,
                    ) =>
                      setCustomerEmail(
                        event
                          .target
                          .value,
                      )
                    }
                    placeholder="Email address"
                    className="pl-9"
                  />
                </div>
              </div>
            </div>

            <p className="-mt-2 text-xs text-muted-foreground">
              Please provide at
              least a phone number
              or email address.
            </p>

            <div>
              <label className="mb-2 block text-sm font-semibold text-foreground">
                How can we help?
              </label>

              <Textarea
                value={
                  message
                }
                onChange={(
                  event,
                ) =>
                  setMessage(
                    event
                      .target
                      .value,
                  )
                }
                rows={5}
                placeholder="Tell us what you need..."
              />
            </div>

            <Button
              type="submit"
              disabled={
                submitting
              }
              className="w-full font-bold text-white"
              style={{
                backgroundColor:
                  brandColor,
              }}
            >
              {submitting
                ? "Sending..."
                : "Send enquiry"}

              {!submitting && (
                <Send className="ml-2 h-4 w-4" />
              )}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ServiceEnquiryModal;
