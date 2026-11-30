import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";

import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/hooks/useStore";

import DashboardSidebar from "@/components/dashboard/DashboardSidebar";

import {
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  ArrowLeft,
  MessageSquareText,
  Search,
  Mail,
  Phone,
  BriefcaseBusiness,
  Clock3,
} from "lucide-react";

import { toast } from "sonner";

const db = supabase as any;

type EnquiryStatus =
  | "new"
  | "contacted"
  | "quoted"
  | "won"
  | "lost";

interface ServiceEnquiry {
  id: string;
  store_id: string;
  service_id: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  message: string | null;
  status: EnquiryStatus;
  source: string;
  created_at: string;
  updated_at: string;

  services?: {
    name: string;
  } | null;
}

const statusLabel: Record<
  EnquiryStatus,
  string
> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost",
};

const statusClasses: Record<
  EnquiryStatus,
  string
> = {
  new:
    "border-blue-200 bg-blue-50 text-blue-700",
  contacted:
    "border-amber-200 bg-amber-50 text-amber-700",
  quoted:
    "border-violet-200 bg-violet-50 text-violet-700",
  won:
    "border-emerald-200 bg-emerald-50 text-emerald-700",
  lost:
    "border-red-200 bg-red-50 text-red-700",
};

const formatDate = (
  value: string,
) => {
  return new Intl.DateTimeFormat(
    "en-NG",
    {
      dateStyle: "medium",
      timeStyle: "short",
    },
  ).format(
    new Date(value),
  );
};

const Enquiries = () => {
  const navigate =
    useNavigate();

  const {
    store,
    role,
    loading: storeLoading,
  } = useStore();

  const [
    enquiries,
    setEnquiries,
  ] =
    useState<
      ServiceEnquiry[]
    >([]);

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    statusFilter,
    setStatusFilter,
  ] =
    useState<
      "all" | EnquiryStatus
    >("all");

  const [
    updatingId,
    setUpdatingId,
  ] =
    useState<
      string | null
    >(null);

  const fetchEnquiries =
    async (
      storeId: string,
    ) => {
      setLoading(true);

      const {
        data,
        error,
      } =
        await db
          .from(
            "service_enquiries",
          )
          .select(
            `
              *,
              services (
                name
              )
            `,
          )
          .eq(
            "store_id",
            storeId,
          )
          .order(
            "created_at",
            {
              ascending: false,
            },
          );

      if (error) {
        console.error(
          "Could not load enquiries:",
          error,
        );

        toast.error(
          "Could not load enquiries.",
        );

        setEnquiries([]);
        setLoading(false);

        return;
      }

      setEnquiries(
        (data ||
          []) as ServiceEnquiry[],
      );

      setLoading(false);
    };

  useEffect(() => {
    if (!store?.id) {
      return;
    }

    fetchEnquiries(
      store.id,
    );
  }, [store?.id]);

  const updateStatus =
    async (
      enquiryId: string,
      status: EnquiryStatus,
    ) => {
      setUpdatingId(
        enquiryId,
      );

      const {
        error,
      } =
        await db
          .from(
            "service_enquiries",
          )
          .update({
            status,
            updated_at:
              new Date().toISOString(),
          })
          .eq(
            "id",
            enquiryId,
          )
          .eq(
            "store_id",
            store.id,
          );

      if (error) {
        console.error(
          "Could not update enquiry:",
          error,
        );

        toast.error(
          "Could not update enquiry.",
        );

        setUpdatingId(
          null,
        );

        return;
      }

      setEnquiries(
        (
          current,
        ) =>
          current.map(
            (
              enquiry,
            ) =>
              enquiry.id ===
              enquiryId
                ? {
                    ...enquiry,
                    status,
                  }
                : enquiry,
          ),
      );

      toast.success(
        `Enquiry marked ${statusLabel[
          status
        ].toLowerCase()}.`,
      );

      setUpdatingId(
        null,
      );
    };

  const filteredEnquiries =
    useMemo(() => {
      const term =
        search
          .trim()
          .toLowerCase();

      return enquiries.filter(
        (
          enquiry,
        ) => {
          const matchesStatus =
            statusFilter ===
              "all" ||
            enquiry.status ===
              statusFilter;

          if (
            !matchesStatus
          ) {
            return false;
          }

          if (!term) {
            return true;
          }

          return [
            enquiry.customer_name,
            enquiry.customer_email,
            enquiry.customer_phone,
            enquiry.message,
            enquiry.services
              ?.name,
          ]
            .filter(Boolean)
            .some(
              (
                value,
              ) =>
                String(
                  value,
                )
                  .toLowerCase()
                  .includes(
                    term,
                  ),
            );
        },
      );
    }, [
      enquiries,
      search,
      statusFilter,
    ]);

  const newCount =
    enquiries.filter(
      (
        enquiry,
      ) =>
        enquiry.status ===
        "new",
    ).length;

  const activeCount =
    enquiries.filter(
      (
        enquiry,
      ) =>
        enquiry.status ===
          "contacted" ||
        enquiry.status ===
          "quoted",
    ).length;

  const wonCount =
    enquiries.filter(
      (
        enquiry,
      ) =>
        enquiry.status ===
        "won",
    ).length;

  if (
    storeLoading ||
    !store ||
    loading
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
          store={store}
          role={role}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center border-b border-border bg-background/95 px-4 backdrop-blur md:px-6">
            <SidebarTrigger className="mr-3" />

            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  navigate(
                    "/dashboard",
                  )
                }
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Dashboard
              </Button>

              <div className="hidden h-5 w-px bg-border sm:block" />

              <h2 className="truncate font-display text-lg font-semibold text-foreground">
                Enquiries
              </h2>
            </div>
          </header>

          <main className="flex-1 bg-background p-4 md:p-6">
            <div className="mx-auto w-full max-w-6xl space-y-6">
              <div>
                <div className="mb-2 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                    <MessageSquareText className="h-5 w-5 text-primary" />
                  </div>

                  <div>
                    <h1 className="font-display text-2xl font-bold text-foreground">
                      Service Enquiries
                    </h1>

                    <p className="text-sm text-muted-foreground">
                      {enquiries.length} enquiry
                      {enquiries.length !==
                      1
                        ? "ies"
                        : ""}
                    </p>
                  </div>
                </div>

                <p className="max-w-2xl text-sm text-muted-foreground">
                  Track potential clients from first enquiry through contact, quote and conversion.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-sm text-muted-foreground">
                    Total enquiries
                  </p>

                  <p className="mt-2 text-2xl font-bold">
                    {enquiries.length}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-sm text-muted-foreground">
                    New
                  </p>

                  <p className="mt-2 text-2xl font-bold">
                    {newCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-sm text-muted-foreground">
                    In progress
                  </p>

                  <p className="mt-2 text-2xl font-bold">
                    {activeCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-sm text-muted-foreground">
                    Won
                  </p>

                  <p className="mt-2 text-2xl font-bold">
                    {wonCount}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                  <input
                    value={
                      search
                    }
                    onChange={(
                      event,
                    ) =>
                      setSearch(
                        event
                          .target
                          .value,
                      )
                    }
                    placeholder="Search enquiries..."
                    className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <select
                  value={
                    statusFilter
                  }
                  onChange={(
                    event,
                  ) =>
                    setStatusFilter(
                      event
                        .target
                        .value as
                        | "all"
                        | EnquiryStatus,
                    )
                  }
                  className="h-10 rounded-xl border border-input bg-background px-3 text-sm outline-none"
                >
                  <option value="all">
                    All statuses
                  </option>

                  <option value="new">
                    New
                  </option>

                  <option value="contacted">
                    Contacted
                  </option>

                  <option value="quoted">
                    Quoted
                  </option>

                  <option value="won">
                    Won
                  </option>

                  <option value="lost">
                    Lost
                  </option>
                </select>
              </div>

              {enquiries.length ===
              0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                    <MessageSquareText className="h-7 w-7 text-primary" />
                  </div>

                  <h3 className="mt-5 font-display text-lg font-semibold text-foreground">
                    No enquiries yet
                  </h3>

                  <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                    New enquiries from your service website will appear here automatically.
                  </p>
                </div>
              ) : filteredEnquiries.length ===
                0 ? (
                <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
                  No enquiries match your search or filter.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredEnquiries.map(
                    (
                      enquiry,
                    ) => (
                      <div
                        key={
                          enquiry.id
                        }
                        className="rounded-2xl border border-border bg-card p-5 shadow-sm"
                      >
                        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-lg font-semibold text-foreground">
                                {
                                  enquiry.customer_name
                                }
                              </h3>

                              <Badge
                                variant="outline"
                                className={
                                  statusClasses[
                                    enquiry
                                      .status
                                  ]
                                }
                              >
                                {
                                  statusLabel[
                                    enquiry
                                      .status
                                  ]
                                }
                              </Badge>
                            </div>

                            {enquiry
                              .services
                              ?.name && (
                              <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                                <BriefcaseBusiness className="h-4 w-4" />

                                {
                                  enquiry
                                    .services
                                    .name
                                }
                              </div>
                            )}

                            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                              {enquiry.customer_email && (
                                <div className="flex items-center gap-2">
                                  <Mail className="h-4 w-4" />

                                  <a
                                    href={`mailto:${enquiry.customer_email}`}
                                    className="hover:text-foreground"
                                  >
                                    {
                                      enquiry.customer_email
                                    }
                                  </a>
                                </div>
                              )}

                              {enquiry.customer_phone && (
                                <div className="flex items-center gap-2">
                                  <Phone className="h-4 w-4" />

                                  <a
                                    href={`tel:${enquiry.customer_phone}`}
                                    className="hover:text-foreground"
                                  >
                                    {
                                      enquiry.customer_phone
                                    }
                                  </a>
                                </div>
                              )}

                              <div className="flex items-center gap-2">
                                <Clock3 className="h-4 w-4" />

                                {formatDate(
                                  enquiry.created_at,
                                )}
                              </div>
                            </div>

                            {enquiry.message && (
                              <div className="mt-4 rounded-xl bg-muted/50 p-4">
                                <p className="whitespace-pre-wrap text-sm leading-6 text-foreground">
                                  {
                                    enquiry.message
                                  }
                                </p>
                              </div>
                            )}
                          </div>

                          <div className="w-full lg:w-48">
                            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                              Enquiry status
                            </label>

                            <select
                              value={
                                enquiry.status
                              }
                              disabled={
                                updatingId ===
                                enquiry.id
                              }
                              onChange={(
                                event,
                              ) =>
                                updateStatus(
                                  enquiry.id,
                                  event
                                    .target
                                    .value as EnquiryStatus,
                                )
                              }
                              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none"
                            >
                              <option value="new">
                                New
                              </option>

                              <option value="contacted">
                                Contacted
                              </option>

                              <option value="quoted">
                                Quoted
                              </option>

                              <option value="won">
                                Won
                              </option>

                              <option value="lost">
                                Lost
                              </option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ),
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Enquiries;