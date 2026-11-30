import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/hooks/useStore";

import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

import {
  ArrowLeft,
  BriefcaseBusiness,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";

import { toast } from "sonner";

type PricingType =
  | "fixed"
  | "from"
  | "quote";

type CtaType =
  | "enquire"
  | "quote"
  | "consultation"
  | "whatsapp";

interface PendingImage {
  id: string;
  file: File;
  previewUrl: string;
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

const AddService = () => {
  const navigate = useNavigate();
    const { id: serviceId } =
    useParams<{
      id: string;
    }>();

  const isEditMode =
    Boolean(serviceId);

  const [
    serviceLoading,
    setServiceLoading,
  ] = useState(
    Boolean(serviceId),
  );

  const {
    store,
    role,
    loading: storeLoading,
  } = useStore();

  const [saving, setSaving] =
    useState(false);

  const [name, setName] =
    useState("");

  const [
    shortDescription,
    setShortDescription,
  ] = useState("");

  const [
    description,
    setDescription,
  ] = useState("");

  const [
    pricingType,
    setPricingType,
  ] =
    useState<PricingType>(
      "quote",
    );

  const [price, setPrice] =
    useState("");

  const [
    serviceArea,
    setServiceArea,
  ] = useState("");

  const [
    durationMinutes,
    setDurationMinutes,
  ] = useState("");

  const [
    ctaType,
    setCtaType,
  ] =
    useState<CtaType>(
      "enquire",
    );

  const [
    isFeatured,
    setIsFeatured,
  ] = useState(false);

  const [
    isActive,
    setIsActive,
  ] = useState(true);

  const [
    images,
    setImages,
  ] =
    useState<
      PendingImage[]
    >([]);

  const [
    imageInputKey,
    setImageInputKey,
  ] = useState(0);

  useEffect(() => {
  if (
    !store?.id ||
    !serviceId
  ) {
    setServiceLoading(false);
    return;
  }

  const loadService =
    async () => {
      try {
        setServiceLoading(true);

        const {
          data,
          error,
        } = await (
          supabase as any
        )
          .from("services")
          .select("*")
          .eq(
            "id",
            serviceId,
          )
          .eq(
            "store_id",
            store.id,
          )
          .maybeSingle();

        if (error) {
          throw error;
        }

        if (!data) {
          toast.error(
            "Service not found.",
          );

          navigate(
            "/dashboard/services",
          );

          return;
        }

        setName(
          data.name || "",
        );

        setShortDescription(
          data.short_description ||
            "",
        );

        setDescription(
          data.description ||
            "",
        );

        setPricingType(
          data.pricing_type ||
            "quote",
        );

        setPrice(
          data.price !== null &&
            data.price !== undefined
            ? String(data.price)
            : "",
        );

        setServiceArea(
          data.service_area ||
            "",
        );

        setDurationMinutes(
          data.duration_minutes
            ? String(
                data.duration_minutes,
              )
            : "",
        );

        setCtaType(
          data.cta_type ||
            "enquire",
        );

        setIsFeatured(
          Boolean(
            data.is_featured,
          ),
        );

        setIsActive(
          data.is_active !== false,
        );
      } catch (error) {
        console.error(
          "Could not load service:",
          error,
        );

        toast.error(
          "Could not load this service.",
        );

        navigate(
          "/dashboard/services",
        );
      } finally {
        setServiceLoading(false);
      }
    };

  loadService();
}, [
  store?.id,
  serviceId,
  navigate,
]);

const slug =
  useMemo(
    () =>
      slugify(name),
    [name],
  );
  const canSave =
    name.trim().length >
      1 &&
    !saving;

  const handleImageSelect = (
    files:
      FileList | null,
  ) => {
    if (!files) {
      return;
    }

    const incoming =
      Array.from(files);

    const availableSlots =
      Math.max(
        0,
        6 -
          images.length,
      );

    const selected =
      incoming.slice(
        0,
        availableSlots,
      );

    if (
      incoming.length >
      availableSlots
    ) {
      toast.info(
        "You can upload up to 6 service images.",
      );
    }

    const mapped =
      selected.map(
        (
          file,
          index,
        ) => ({
          id: `${Date.now()}-${index}-${file.name}`,
          file,
          previewUrl:
            URL.createObjectURL(
              file,
            ),
        }),
      );

    setImages(
      (
        current,
      ) => [
        ...current,
        ...mapped,
      ],
    );

    setImageInputKey(
      (
        current,
      ) =>
        current + 1,
    );
  };

  const removeImage = (
    id: string,
  ) => {
    setImages(
      (
        current,
      ) => {
        const target =
          current.find(
            (
              item,
            ) =>
              item.id ===
              id,
          );

        if (target) {
          URL.revokeObjectURL(
            target.previewUrl,
          );
        }

        return current.filter(
          (
            item,
          ) =>
            item.id !==
            id,
        );
      },
    );
  };

  const uploadImages =
    async (
      serviceId: string,
    ) => {
      if (
        !store?.id ||
        images.length ===
          0
      ) {
        return;
      }

      for (
        let index = 0;
        index <
        images.length;
        index += 1
      ) {
        const item =
          images[
            index
          ];

        const extension =
          item.file.name
            .split(".")
            .pop()
            ?.toLowerCase() ||
          "jpg";

        const filename =
          `${crypto.randomUUID()}.${extension}`;

        const storagePath =
          `${store.id}/${serviceId}/${filename}`;

        const {
          error:
            uploadError,
        } =
          await supabase.storage
            .from(
              "service-images",
            )
            .upload(
              storagePath,
              item.file,
              {
                cacheControl:
                  "3600",
                upsert:
                  false,
              },
            );

        if (
          uploadError
        ) {
          throw uploadError;
        }

        const {
          data:
            publicUrlData,
        } =
          supabase.storage
            .from(
              "service-images",
            )
            .getPublicUrl(
              storagePath,
            );

        const {
          error:
            imageRowError,
        } =
          await (
            supabase as any
          )
            .from(
              "service_images",
            )
            .insert({
              service_id:
                serviceId,
              store_id:
                store.id,
              image_url:
                publicUrlData.publicUrl,
              display_order:
                index,
            });

        if (
          imageRowError
        ) {
          throw imageRowError;
        }
      }
    };

const handleSave =
  async () => {
    if (!store?.id) {
      toast.error(
        "Store not found.",
      );
      return;
    }

    if (!name.trim()) {
      toast.error(
        "Enter a service name.",
      );
      return;
    }

    if (!slug) {
      toast.error(
        "Enter a valid service name.",
      );
      return;
    }

    if (
      pricingType !== "quote" &&
      !price
    ) {
      toast.error(
        "Enter a price for this service.",
      );
      return;
    }

    const numericPrice =
      pricingType === "quote"
        ? null
        : Number(price);

    const numericDuration =
      durationMinutes
        ? Number(
            durationMinutes,
          )
        : null;

    if (
      numericPrice !== null &&
      (
        Number.isNaN(
          numericPrice,
        ) ||
        numericPrice < 0
      )
    ) {
      toast.error(
        "Enter a valid service price.",
      );
      return;
    }

    if (
      numericDuration !== null &&
      (
        Number.isNaN(
          numericDuration,
        ) ||
        numericDuration <= 0
      )
    ) {
      toast.error(
        "Enter a valid duration.",
      );
      return;
    }

    setSaving(true);

    try {
      let slugQuery =
        (
          supabase as any
        )
          .from("services")
          .select("id")
          .eq(
            "store_id",
            store.id,
          )
          .eq(
            "slug",
            slug,
          );

      if (
        isEditMode &&
        serviceId
      ) {
        slugQuery =
          slugQuery.neq(
            "id",
            serviceId,
          );
      }

      const {
        data:
          existingSlug,
      } =
        await slugQuery
          .maybeSingle();

      if (existingSlug) {
        toast.error(
          "A service with this name already exists.",
        );
        return;
      }

      const servicePayload = {
        store_id:
          store.id,

        name:
          name.trim(),

        slug,

        short_description:
          shortDescription.trim() ||
          null,

        description:
          description.trim() ||
          null,

        pricing_type:
          pricingType,

        price:
          numericPrice,

        service_area:
          serviceArea.trim() ||
          null,

        duration_minutes:
          numericDuration,

        cta_type:
          ctaType,

        is_featured:
          isFeatured,

        is_active:
          isActive,
      };

      if (
        isEditMode &&
        serviceId
      ) {
        const {
          error:
            updateError,
        } = await (
          supabase as any
        )
          .from("services")
          .update(
            servicePayload,
          )
          .eq(
            "id",
            serviceId,
          )
          .eq(
            "store_id",
            store.id,
          );

        if (updateError) {
          throw updateError;
        }

        await uploadImages(
          serviceId,
        );

        toast.success(
          "Service updated.",
        );
      } else {
        const {
          data:
            createdService,
          error:
            createError,
        } = await (
          supabase as any
        )
          .from("services")
          .insert({
            ...servicePayload,
            display_order: 0,
          })
          .select("id")
          .single();

        if (createError) {
          throw createError;
        }

        if (
          !createdService?.id
        ) {
          throw new Error(
            "Service was created without an ID.",
          );
        }

        await uploadImages(
          createdService.id,
        );

        toast.success(
          "Service created.",
        );
      }

      navigate(
        "/dashboard/services",
      );
    } catch (
      error: any
    ) {
      console.error(
        isEditMode
          ? "Could not update service:"
          : "Could not create service:",
        error,
      );

      toast.error(
        error?.message ||
          (
            isEditMode
              ? "Could not update service."
              : "Could not create service."
          ),
      );
    } finally {
      setSaving(false);
    }
  };
 if (
  storeLoading ||
  serviceLoading ||
  !store
) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <DashboardSidebar
          store={
            store
          }
          role={
            role
          }
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center border-b border-border bg-background/95 px-4 backdrop-blur md:px-6">
            <SidebarTrigger className="mr-3" />

            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                navigate(
                  "/dashboard/services",
                )
              }
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Services
            </Button>
          </header>

          <main className="flex-1 bg-background p-4 md:p-6">
            <div className="mx-auto w-full max-w-5xl space-y-6">
              <div>
                <div className="mb-2 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                    <BriefcaseBusiness className="h-5 w-5 text-primary" />
                  </div>

                  <div>
                   <h1 className="font-display text-2xl font-bold text-foreground">
  {isEditMode
    ? "Edit Service"
    : "Add Service"}
</h1>

<p className="text-sm text-muted-foreground">
  {isEditMode
    ? "Update the service information customers see on your Storvo website."
    : "Add a real service customers can discover and enquire about."}
</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="space-y-6">
                  <section className="rounded-2xl border border-border/60 bg-card p-6 shadow-card">
                    <div className="space-y-5">
                      <div>
                        <Label htmlFor="service-name">
                          Service Name
                        </Label>

                        <Input
                          id="service-name"
                          value={
                            name
                          }
                          onChange={(
                            event,
                          ) =>
                            setName(
                              event
                                .target
                                .value,
                            )
                          }
                          placeholder="e.g. Deep Cleaning Service"
                          className="mt-2"
                        />

                        {slug && (
                          <p className="mt-2 text-xs text-muted-foreground">
                            URL slug:{" "}
                            <span className="font-mono">
                              {slug}
                            </span>
                          </p>
                        )}
                      </div>

                      <div>
                        <Label htmlFor="short-description">
                          Short Description
                        </Label>

                        <Input
                          id="short-description"
                          value={
                            shortDescription
                          }
                          onChange={(
                            event,
                          ) =>
                            setShortDescription(
                              event
                                .target
                                .value,
                            )
                          }
                          placeholder="A short summary customers will see first."
                          className="mt-2"
                        />
                      </div>

                      <div>
                        <Label htmlFor="description">
                          Full Description
                        </Label>

                        <Textarea
                          id="description"
                          value={
                            description
                          }
                          onChange={(
                            event,
                          ) =>
                            setDescription(
                              event
                                .target
                                .value,
                            )
                          }
                          placeholder="Explain what the service includes, who it is for and what customers should expect."
                          className="mt-2 min-h-[160px]"
                        />
                      </div>
                    </div>
                  </section>

                  <section className="rounded-2xl border border-border/60 bg-card p-6 shadow-card">
                    <div className="mb-5">
                      <h2 className="font-display text-lg font-semibold text-foreground">
                        Pricing
                      </h2>

                      <p className="mt-1 text-sm text-muted-foreground">
                        Choose how Storvo should present the cost of this service.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label>
                          Pricing Type
                        </Label>

                        <Select
                          value={
                            pricingType
                          }
                          onValueChange={(
                            value,
                          ) =>
                            setPricingType(
                              value as PricingType,
                            )
                          }
                        >
                          <SelectTrigger className="mt-2">
                            <SelectValue />
                          </SelectTrigger>

                          <SelectContent>
                            <SelectItem value="fixed">
                              Fixed Price
                            </SelectItem>

                            <SelectItem value="from">
                              From Price
                            </SelectItem>

                            <SelectItem value="quote">
                              Quote Required
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {pricingType !==
                        "quote" && (
                        <div>
                          <Label htmlFor="price">
                            Price (NGN)
                          </Label>

                          <Input
                            id="price"
                            type="number"
                            min="0"
                            value={
                              price
                            }
                            onChange={(
                              event,
                            ) =>
                              setPrice(
                                event
                                  .target
                                  .value,
                              )
                            }
                            placeholder="0"
                            className="mt-2"
                          />
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-border/60 bg-card p-6 shadow-card">
                    <div className="mb-5">
                      <h2 className="font-display text-lg font-semibold text-foreground">
                        Service Details
                      </h2>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="service-area">
                          Service Area
                        </Label>

                        <Input
                          id="service-area"
                          value={
                            serviceArea
                          }
                          onChange={(
                            event,
                          ) =>
                            setServiceArea(
                              event
                                .target
                                .value,
                            )
                          }
                          placeholder="e.g. Lagos Mainland or Nationwide"
                          className="mt-2"
                        />
                      </div>

                      <div>
                        <Label htmlFor="duration">
                          Duration
                          <span className="ml-1 font-normal text-muted-foreground">
                            (optional)
                          </span>
                        </Label>

                        <Input
                          id="duration"
                          type="number"
                          min="1"
                          value={
                            durationMinutes
                          }
                          onChange={(
                            event,
                          ) =>
                            setDurationMinutes(
                              event
                                .target
                                .value,
                            )
                          }
                          placeholder="Minutes"
                          className="mt-2"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <Label>
                          Customer Action
                        </Label>

                        <Select
                          value={
                            ctaType
                          }
                          onValueChange={(
                            value,
                          ) =>
                            setCtaType(
                              value as CtaType,
                            )
                          }
                        >
                          <SelectTrigger className="mt-2">
                            <SelectValue />
                          </SelectTrigger>

                          <SelectContent>
                            <SelectItem value="enquire">
                              Enquire
                            </SelectItem>

                            <SelectItem value="quote">
                              Get a Quote
                            </SelectItem>

                            <SelectItem value="consultation">
                              Book Consultation
                            </SelectItem>

                            <SelectItem value="whatsapp">
                              WhatsApp
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </section>

                  <section className="rounded-2xl border border-border/60 bg-card p-6 shadow-card">
                    <div className="mb-5">
                      <h2 className="font-display text-lg font-semibold text-foreground">
                        Service Images
                      </h2>

                      <p className="mt-1 text-sm text-muted-foreground">
                        Add up to 6 images that help customers understand the service.
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {images.map(
                        (
                          item,
                        ) => (
                          <div
                            key={
                              item.id
                            }
                            className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-muted"
                          >
                            <img
                              src={
                                item.previewUrl
                              }
                              alt=""
                              className="h-full w-full object-cover"
                            />

                            <button
                              type="button"
                              onClick={() =>
                                removeImage(
                                  item.id,
                                )
                              }
                              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-background/90 text-destructive shadow"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ),
                      )}

                      {images.length <
                        6 && (
                        <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 text-center transition hover:border-primary hover:bg-primary/5">
                          <ImagePlus className="mb-2 h-6 w-6 text-muted-foreground" />

                          <span className="text-sm font-medium text-foreground">
                            Add Image
                          </span>

                          <span className="mt-1 text-xs text-muted-foreground">
                            JPG, PNG or WebP
                          </span>

                          <input
                            key={
                              imageInputKey
                            }
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(
                              event,
                            ) =>
                              handleImageSelect(
                                event
                                  .target
                                  .files,
                              )
                            }
                          />
                        </label>
                      )}
                    </div>
                  </section>
                </div>

                <aside className="space-y-5">
                  <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-card">
                    <h2 className="font-display text-base font-semibold text-foreground">
                      Visibility
                    </h2>

                    <div className="mt-5 space-y-5">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            Active
                          </p>

                          <p className="mt-1 text-xs text-muted-foreground">
                            Show this service on your public website.
                          </p>
                        </div>

                        <Switch
                          checked={
                            isActive
                          }
                          onCheckedChange={
                            setIsActive
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            Featured
                          </p>

                          <p className="mt-1 text-xs text-muted-foreground">
                            Highlight this service more prominently.
                          </p>
                        </div>

                        <Switch
                          checked={
                            isFeatured
                          }
                          onCheckedChange={
                            setIsFeatured
                          }
                        />
                      </div>
                    </div>
                  </section>

                  <section className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
                    <div className="flex items-start gap-3">
                      <BriefcaseBusiness className="mt-0.5 h-5 w-5 shrink-0 text-primary" />

                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Storvo Service
                        </p>

                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          Customers will be able to discover this service and send an enquiry instead of going through a normal product checkout.
                        </p>
                      </div>
                    </div>
                  </section>

                  <Button
                    variant="hero"
                    className="w-full"
                    disabled={
                      !canSave
                    }
                    onClick={
                      handleSave
                    }
                  >
                    {saving ? (
  <>
    <Loader2 className="mr-2 h-4 w-4 animate-spin" />

    {isEditMode
      ? "Saving Changes..."
      : "Creating Service..."}
  </>
) : (
  <>
    <Plus className="mr-2 h-4 w-4" />

    {isEditMode
      ? "Save Changes"
      : "Add Service"}
  </>
)}
                  </Button>

                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={
                      saving
                    }
                    onClick={() =>
                      navigate(
                        "/dashboard/services",
                      )
                    }
                  >
                    Cancel
                  </Button>
                </aside>
              </div>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default AddService;