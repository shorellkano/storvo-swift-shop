import { useEffect, useMemo, useState } from "react";
import ServiceCardVisual from "@/components/dashboard/ServiceCardVisual";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/hooks/useStore";
import { useSubscription } from "@/hooks/useSubscription";
import QuickLaunchImport from "@/components/dashboard/QuickLaunchImport";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {

  ArrowLeft,
  BriefcaseBusiness,
  Edit3,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
const db = supabase as any;
interface ServiceRecord {
  id: string;
  store_id: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  pricing_type: "fixed" | "from" | "quote";
  price: number | null;
  service_area: string | null;
  duration_minutes: number | null;
  cta_type: "enquire" | "quote" | "consultation" | "whatsapp";
  is_featured: boolean;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  service_images?: {
    id: string;
    image_url: string;
    display_order: number;
  }[];
}

const formatCurrency = (amount: number | null) => {
  if (amount === null || Number.isNaN(Number(amount))) {
    return "";
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(Number(amount));
};

const pricingLabel = (service: ServiceRecord) => {
  if (service.pricing_type === "quote") {
    return "Quote required";
  }

  if (service.pricing_type === "from") {
    return service.price
      ? `From ${formatCurrency(service.price)}`
      : "From price";
  }

  return service.price ? formatCurrency(service.price) : "Fixed price";
};

const Services = () => {
  const navigate = useNavigate();
  const { store, role, loading: storeLoading } = useStore();
  const { isPro } = useSubscription(store?.id || null);

  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
const seedGeneratedServices =
  async () => {
    if (!store?.id) {
      return;
    }

    const config =
      store.storefront_config &&
      typeof store.storefront_config === "object"
        ? store.storefront_config
        : {};

    /*
     * If this store has already been migrated once,
     * never recreate generated services again.
     */
    if (
      config.serviceRecordsInitialised === true
    ) {
      return;
    }

    const {
      count: existingServiceCount,
      error: serviceCountError,
    } = await db
      .from("services")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq(
        "store_id",
        store.id,
      );

    if (serviceCountError) {
      throw serviceCountError;
    }

    /*
     * If real services already exist,
     * simply mark this store as migrated.
     */
    if ((existingServiceCount || 0) > 0) {
      const {
        error: markerError,
      } = await supabase
        .from("stores")
        .update({
          storefront_config: {
            ...config,
            serviceRecordsInitialised: true,
          },
        } as any)
        .eq(
          "id",
          store.id,
        );

      if (markerError) {
        throw markerError;
      }

      return;
    }

    const generatedContent =
      config.generatedContent &&
      typeof config.generatedContent === "object"
        ? config.generatedContent
        : {};

    const generatedServices =
      Array.isArray(
        generatedContent.services,
      )
        ? generatedContent.services
        : [];

    const cleanServices =
      generatedServices.filter(
        (service: any) =>
          typeof service?.title === "string" &&
          service.title.trim(),
      );

    const makeSlug =
      (value: string) =>
        value
          .toLowerCase()
          .trim()
          .replace(/&/g, "and")
          .replace(
            /[^a-z0-9]+/g,
            "-",
          )
          .replace(
            /^-+|-+$/g,
            "",
          );

    if (cleanServices.length > 0) {
      const serviceRows =
        cleanServices.map(
          (
            service: any,
            index: number,
          ) => ({
            store_id:
              store.id,

            name:
              service.title.trim(),

            slug:
              makeSlug(
                service.title,
              ) ||
              `service-${index + 1}`,

            short_description:
              typeof service.description ===
                "string" &&
              service.description.trim()
                ? service.description.trim()
                : null,

            description:
              typeof service.description ===
                "string" &&
              service.description.trim()
                ? service.description.trim()
                : null,

            pricing_type:
              "quote",

            price:
              null,

            service_area:
              config.serviceArea ||
              null,

            duration_minutes:
              null,

            cta_type:
              "enquire",

            is_featured:
              index === 0,

            is_active:
              true,

            display_order:
              index,
          }),
        );

      const {
        error: insertError,
      } = await db
        .from("services")
        .insert(
          serviceRows as any,
        );

      if (insertError) {
        throw insertError;
      }
    }

    /*
     * Mark migration complete whether or not
     * generated services were available.
     */
    const {
      error: markerError,
    } = await supabase
      .from("stores")
      .update({
        storefront_config: {
          ...config,
          serviceRecordsInitialised: true,
        },
      } as any)
      .eq(
        "id",
        store.id,
      );

    if (markerError) {
      throw markerError;
    }
  };
  const fetchServices = async (storeId: string) => {
    setServicesLoading(true);

    const { data, error } = await db
      .from("services")
      .select(
        `
        *,
        service_images(
          id,
          image_url,
          display_order
        )
      `,
      )
      .eq("store_id", storeId)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load services:", error);
      toast.error("Could not load services.");
      setServices([]);
      setServicesLoading(false);
      return;
    }

    setServices((data as ServiceRecord[]) || []);
    setServicesLoading(false);
  };

  useEffect(() => {
  if (!store?.id) {
    return;
  }

  const initialiseServices =
    async () => {
      try {
        await seedGeneratedServices();

        await fetchServices(
          store.id,
        );
      } catch (error) {
        console.error(
          "Could not initialise services:",
          error,
        );

        toast.error(
          "Could not prepare your services.",
        );

        setServicesLoading(false);
      }
    };

  initialiseServices();
}, [store?.id]);

  const filteredServices = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return services;
    }

    return services.filter((service) => {
      return (
        service.name.toLowerCase().includes(term) ||
        service.short_description?.toLowerCase().includes(term) ||
        service.description?.toLowerCase().includes(term) ||
        service.service_area?.toLowerCase().includes(term)
      );
    });
  }, [services, search]);

  const handleDelete = async (service: ServiceRecord) => {
    const confirmed = window.confirm(
      `Delete "${service.name}"? This will also remove its service images. Existing enquiries will remain in your enquiry history.`,
    );

    if (!confirmed) {
      return;
    }

    setDeletingId(service.id);

    const { error } = await db
  .from("services")
  .delete()
      .eq("id", service.id)
      .eq("store_id", store.id);

    if (error) {
      console.error("Could not delete service:", error);
      toast.error("Could not delete this service.");
      setDeletingId(null);
      return;
    }

    toast.success("Service deleted.");
    setServices((current) =>
      current.filter((item) => item.id !== service.id),
    );
    setDeletingId(null);
  };

  if (storeLoading || !store || servicesLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <DashboardSidebar store={store} role={role} />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center border-b border-border bg-background/95 px-4 backdrop-blur md:px-6">
            <SidebarTrigger className="mr-3" />

            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => navigate("/dashboard")}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Dashboard
              </Button>

              <div className="hidden h-5 w-px bg-border sm:block" />

              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-semibold text-foreground">
                  Services
                </h2>
              </div>
            </div>

            <Button
              variant="hero"
              onClick={() => navigate("/dashboard/services/new")}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Service
            </Button>
          </header>

          <main className="flex-1 bg-background p-4 md:p-6">
            <div className="mx-auto w-full max-w-6xl space-y-6">
              {role === "owner" && isPro && <QuickLaunchImport key={store.id} storeId={store.id} kind="services" onImported={() => void fetchServices(store.id)} />}
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                      <BriefcaseBusiness className="h-5 w-5 text-primary" />
                    </div>

                    <div>
                      <h1 className="font-display text-2xl font-bold text-foreground">
                        Your Services
                      </h1>

                      <p className="text-sm text-muted-foreground">
                        {services.length} service
                        {services.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>

                  <p className="max-w-2xl text-sm text-muted-foreground">
                    Manage the services customers can discover and enquire about
                    from your Storvo website.
                  </p>
                </div>

                {services.length > 3 && (
                  <div className="relative w-full lg:w-80">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search services..."
                      className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                )}
              </div>

              {services.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                    <BriefcaseBusiness className="h-7 w-7 text-primary" />
                  </div>

                  <h3 className="mt-5 font-display text-lg font-semibold text-foreground">
                    No services yet
                  </h3>

                  <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                    Add your first service so customers can understand what you
                    offer and send an enquiry.
                  </p>

                  <Button
                    variant="hero"
                    className="mt-6"
                    onClick={() => navigate("/dashboard/services/new")}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Your First Service
                  </Button>
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-12 text-center">
                  <p className="text-sm text-muted-foreground">
                    No services match your search.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredServices.map((service) => {
                    const firstImage = [...(service.service_images || [])].sort(
                      (a, b) => a.display_order - b.display_order,
                    )[0];

                    return (
                      <article
                        key={service.id}
                        className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-card"
                      >
                        {firstImage?.image_url ? (
  <div className="aspect-[16/9] bg-muted">
    <img
      src={firstImage.image_url}
      alt={service.name}
      className="h-full w-full object-cover"
    />
  </div>
) : (
 <ServiceCardVisual
  serviceName={service.name}
/>
)}

                        <div className="space-y-4 p-5">
                          <div>
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <Badge
                                variant={
                                  service.is_active ? "default" : "secondary"
                                }
                              >
                                {service.is_active ? "Active" : "Inactive"}
                              </Badge>

                              {service.is_featured && (
                                <Badge variant="outline">Featured</Badge>
                              )}
                            </div>

                            <h3 className="font-display text-lg font-semibold text-foreground">
                              {service.name}
                            </h3>

                            <p className="mt-1 text-sm font-medium text-primary">
                              {pricingLabel(service)}
                            </p>

                            {service.short_description && (
                              <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                                {service.short_description}
                              </p>
                            )}
                          </div>

                          {(service.service_area ||
                            service.duration_minutes) && (
                            <div className="space-y-1 text-xs text-muted-foreground">
                              {service.service_area && (
                                <p>Service area: {service.service_area}</p>
                              )}

                              {service.duration_minutes && (
                                <p>
                                  Duration: {service.duration_minutes} minutes
                                </p>
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-2 border-t border-border pt-4">
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1"
                              onClick={() =>
                                navigate(
                                  `/dashboard/services/${service.id}/edit`,
                                )
                              }
                            >
                              <Edit3 className="mr-2 h-3.5 w-3.5" />
                              Edit
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={deletingId === service.id}
                              onClick={() => handleDelete(service)}
                              className="text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Services;
