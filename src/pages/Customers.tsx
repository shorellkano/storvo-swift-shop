import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ArrowLeft,
  BriefcaseBusiness,
  Mail,
  MessageCircle,
  Repeat2,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/hooks/useStore";

import DashboardSidebar from "@/components/dashboard/DashboardSidebar";

import {
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

import { Button } from "@/components/ui/button";

const db = supabase as any;

type BusinessModel =
  | "physical"
  | "digital"
  | "service";

interface CustomerRecord {
  id: string;
  store_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  created_at: string;
  updated_at: string;
}

interface CustomerSummary
  extends CustomerRecord {
  activityCount: number;
  value: number;
  lastActivity: string | null;
}

const resolveBusinessModel = (
  store: any,
): BusinessModel => {
  const config =
    store?.storefront_config &&
    typeof store.storefront_config ===
      "object"
      ? store.storefront_config
      : {};

  const configuredModel =
    config.businessModel ||
    config.storefrontType ||
    config.fulfilmentType ||
    config.storefront?.type ||
    config.storefront?.mode;

  if (
    configuredModel === "service" ||
    config.fulfilmentType === "service"
  ) {
    return "service";
  }

  if (
    configuredModel === "digital" ||
    config.fulfilmentType === "digital"
  ) {
    return "digital";
  }

  return "physical";
};

const formatCurrency = (
  amount: number,
) =>
  new Intl.NumberFormat(
    "en-NG",
    {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0,
    },
  ).format(amount);

const formatDate = (
  value: string | null,
) => {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat(
    "en-NG",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    },
  ).format(
    new Date(value),
  );
};

const Customers = () => {
  const navigate =
    useNavigate();

  const {
    store,
    role,
    loading: storeLoading,
  } = useStore();

  const [
    customers,
    setCustomers,
  ] =
    useState<
      CustomerSummary[]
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

  const businessModel =
    resolveBusinessModel(
      store,
    );

  const isService =
    businessModel ===
    "service";

  useEffect(() => {
    if (!store?.id) {
      return;
    }

    const fetchCustomers =
      async () => {
        setLoading(true);

        const {
          data:
            customerRows,
          error:
            customerError,
        } = await db
          .from(
            "customers",
          )
          .select(
            `
              id,
              store_id,
              name,
              email,
              phone,
              address,
              city,
              state,
              created_at,
              updated_at
            `,
          )
          .eq(
            "store_id",
            store.id,
          )
          .order(
            "created_at",
            {
              ascending:
                false,
            },
          );

        if (
          customerError
        ) {
          console.error(
            "Could not load customers:",
            customerError,
          );

          setCustomers(
            [],
          );

          setLoading(
            false,
          );

          return;
        }

        const baseCustomers =
          (customerRows ||
            []) as CustomerRecord[];

        if (
          baseCustomers.length ===
          0
        ) {
          setCustomers(
            [],
          );

          setLoading(
            false,
          );

          return;
        }

        if (isService) {
          const {
            data:
              enquiryRows,
            error:
              enquiryError,
          } = await db
            .from(
              "service_enquiries",
            )
            .select(
              `
                id,
                customer_id,
                status,
                quote_amount,
                created_at
              `,
            )
            .eq(
              "store_id",
              store.id,
            )
            .eq(
              "status",
              "won",
            );

          if (
            enquiryError
          ) {
            console.error(
              "Could not load won enquiries:",
              enquiryError,
            );
          }

          const wonEnquiries =
            enquiryRows ||
            [];

          const enriched =
            baseCustomers.map(
              (
                customer,
              ) => {
                const customerEnquiries =
                  wonEnquiries.filter(
                    (
                      enquiry:
                        any,
                    ) =>
                      enquiry.customer_id ===
                      customer.id,
                  );

                const value =
                  customerEnquiries.reduce(
                    (
                      total:
                        number,
                      enquiry:
                        any,
                    ) =>
                      total +
                      Number(
                        enquiry.quote_amount ||
                          0,
                      ),
                    0,
                  );

                const lastActivity =
                  customerEnquiries
                    .map(
                      (
                        enquiry:
                          any,
                      ) =>
                        enquiry.created_at,
                    )
                    .filter(
                      Boolean,
                    )
                    .sort(
                      (
                        a:
                          string,
                        b:
                          string,
                      ) =>
                        new Date(
                          b,
                        ).getTime() -
                        new Date(
                          a,
                        ).getTime(),
                    )[0] ||
                  null;

                return {
                  ...customer,
                  activityCount:
                    customerEnquiries.length,
                  value,
                  lastActivity,
                };
              },
            );

          setCustomers(
            enriched,
          );

          setLoading(
            false,
          );

          return;
        }

        const {
          data: orderRows,
          error: orderError,
        } = await db
          .from("orders")
          .select(
            `
              id,
              customer_id,
              total,
              status,
              created_at
            `,
          )
          .eq(
            "store_id",
            store.id,
          );

        if (orderError) {
          console.error(
            "Could not load customer orders:",
            orderError,
          );
        }

        const orders =
          orderRows || [];

        const enriched =
          baseCustomers.map(
            (
              customer,
            ) => {
              const customerOrders =
                orders.filter(
                  (
                    order:
                      any,
                  ) =>
                    order.customer_id ===
                    customer.id,
                );

              const value =
                customerOrders.reduce(
                  (
                    total:
                      number,
                    order:
                      any,
                  ) =>
                    total +
                    Number(
                      order.total ||
                        0,
                    ),
                  0,
                );

              const lastActivity =
                customerOrders
                  .map(
                    (
                      order:
                        any,
                    ) =>
                      order.created_at,
                  )
                  .filter(Boolean)
                  .sort(
                    (
                      a:
                        string,
                      b:
                        string,
                    ) =>
                      new Date(
                        b,
                      ).getTime() -
                      new Date(
                        a,
                      ).getTime(),
                  )[0] ||
                null;

              return {
                ...customer,
                activityCount:
                  customerOrders.length,
                value,
                lastActivity,
              };
            },
          );

        setCustomers(
          enriched,
        );

        setLoading(
          false,
        );
      };

    fetchCustomers();
  }, [
    store?.id,
    isService,
  ]);

  const filteredCustomers =
    useMemo(() => {
      const term =
        search
          .trim()
          .toLowerCase();

      if (!term) {
        return customers;
      }

      return customers.filter(
        (customer) =>
          customer.name
            ?.toLowerCase()
            .includes(
              term,
            ) ||
          customer.email
            ?.toLowerCase()
            .includes(
              term,
            ) ||
          customer.phone
            ?.toLowerCase()
            .includes(
              term,
            ),
      );
    }, [
      customers,
      search,
    ]);

  const totalCustomers =
    customers.length;

  const repeatCustomers =
    customers.filter(
      (customer) =>
        customer.activityCount >
        1,
    ).length;

  const activeCustomers =
    customers.filter(
      (customer) =>
        customer.activityCount >
        0,
    ).length;

  const totalValue =
    customers.reduce(
      (
        total,
        customer,
      ) =>
        total +
        customer.value,
      0,
    );

  const stats =
    isService
      ? [
          {
            label:
              "Total clients",
            value:
              totalCustomers.toString(),
            icon: Users,
          },
          {
            label:
              "Repeat clients",
            value:
              repeatCustomers.toString(),
            icon: Repeat2,
          },
          {
            label:
              "Clients with wins",
            value:
              activeCustomers.toString(),
            icon:
              BriefcaseBusiness,
          },
          {
            label:
              "Won value",
            value:
              formatCurrency(
                totalValue,
              ),
            icon:
              TrendingUp,
          },
        ]
      : [
          {
            label:
              "Total customers",
            value:
              totalCustomers.toString(),
            icon: Users,
          },
          {
            label:
              "Repeat customers",
            value:
              repeatCustomers.toString(),
            icon: Repeat2,
          },
          {
            label:
              "Customers with orders",
            value:
              activeCustomers.toString(),
            icon:
              BriefcaseBusiness,
          },
          {
            label:
              "Customer revenue",
            value:
              formatCurrency(
                totalValue,
              ),
            icon:
              TrendingUp,
          },
        ];

  const openWhatsApp = (
    customer:
      CustomerSummary,
  ) => {
    if (!customer.phone) {
      return;
    }

    const phone =
      customer.phone.replace(
        /\D/g,
        "",
      );

    const message =
      isService
        ? `Hello ${customer.name}, thank you for choosing ${store?.name}.`
        : `Hello ${customer.name}, thank you for shopping with ${store?.name}.`;

    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(
        message,
      )}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const openEmail = (
    customer:
      CustomerSummary,
  ) => {
    if (!customer.email) {
      return;
    }

    window.location.href =
      `mailto:${customer.email}`;
  };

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

            <div className="mx-3 hidden h-5 w-px bg-border sm:block" />

            <div className="flex min-w-0 flex-1 items-center gap-2">
              {isService ? (
                <BriefcaseBusiness className="h-5 w-5 text-primary" />
              ) : (
                <Users className="h-5 w-5 text-primary" />
              )}

              <h1 className="truncate font-display text-lg font-semibold text-foreground">
                {isService
                  ? "Clients"
                  : "Customers"}
              </h1>
            </div>

            <span className="text-sm text-muted-foreground">
              {totalCustomers}{" "}
              total
            </span>
          </header>

          <main className="flex-1 bg-background p-4 md:p-6">
            <div className="mx-auto w-full max-w-6xl space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map(
                  (stat) => (
                    <div
                      key={
                        stat.label
                      }
                      className="rounded-2xl border border-border/60 bg-card p-5 shadow-card"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-muted-foreground">
                          {
                            stat.label
                          }
                        </p>

                        <div className="rounded-xl bg-primary/10 p-2 text-primary">
                          <stat.icon className="h-4 w-4" />
                        </div>
                      </div>

                      <p className="mt-3 font-display text-2xl font-bold text-foreground">
                        {
                          stat.value
                        }
                      </p>
                    </div>
                  ),
                )}
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                <input
                  value={search}
                  onChange={(
                    event,
                  ) =>
                    setSearch(
                      event.target
                        .value,
                    )
                  }
                  placeholder={
                    isService
                      ? "Search clients by name, phone or email"
                      : "Search customers by name, phone or email"
                  }
                  className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-4 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                />
              </div>

              {filteredCustomers.length ===
              0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
                  <Users className="mx-auto mb-4 h-10 w-10 text-muted-foreground/60" />

                  <h2 className="font-display text-lg font-semibold text-foreground">
                    {isService
                      ? "No clients yet"
                      : "No customers yet"}
                  </h2>

                  <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                    {isService
                      ? "Clients will appear here automatically when a service enquiry is marked as Won."
                      : "Customers will appear here after they place an order."}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredCustomers.map(
                    (
                      customer,
                    ) => (
                      <div
                        key={
                          customer.id
                        }
                        className="rounded-2xl border border-border/60 bg-card p-5 shadow-card"
                      >
                        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0">
                            <div className="flex items-start gap-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
                                <Users className="h-5 w-5 text-primary" />
                              </div>

                              <div className="min-w-0">
                                <h3 className="truncate font-display text-base font-semibold text-foreground">
                                  {
                                    customer.name
                                  }
                                </h3>

                                {customer.phone && (
                                  <p className="mt-1 text-sm text-muted-foreground">
                                    {
                                      customer.phone
                                    }
                                  </p>
                                )}

                                {customer.email && (
                                  <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                                    <Mail className="h-4 w-4 shrink-0" />

                                    <span className="truncate">
                                      {
                                        customer.email
                                      }
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="grid w-full gap-3 sm:grid-cols-3 lg:w-auto">
                            <div className="min-w-[110px] rounded-xl bg-muted/50 px-4 py-3">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                {isService
                                  ? "Won enquiries"
                                  : "Orders"}
                              </p>

                              <p className="mt-1 font-display text-lg font-bold text-foreground">
                                {
                                  customer.activityCount
                                }
                              </p>
                            </div>

                            <div className="min-w-[110px] rounded-xl bg-muted/50 px-4 py-3">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                {isService
                                  ? "Won value"
                                  : "Spend"}
                              </p>

                              <p className="mt-1 font-display text-sm font-bold text-foreground">
                                {formatCurrency(
                                  customer.value,
                                )}
                              </p>
                            </div>

                            <div className="min-w-[120px] rounded-xl bg-muted/50 px-4 py-3">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                {isService
                                  ? "Last enquiry"
                                  : "Last order"}
                              </p>

                              <p className="mt-1 text-sm font-semibold text-foreground">
                                {customer.lastActivity
                                  ? formatDate(
                                      customer.lastActivity,
                                    )
                                  : isService
                                    ? "No won enquiry"
                                    : "No orders yet"}
                              </p>
                            </div>
                          </div>
                        </div>

                        {(customer.phone ||
                          customer.email) && (
                          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                            {customer.phone && (
                              <Button
                                type="button"
                                size="sm"
                                className="gap-2 bg-emerald-500 text-white hover:bg-emerald-600"
                                onClick={() =>
                                  openWhatsApp(
                                    customer,
                                  )
                                }
                              >
                                <MessageCircle className="h-4 w-4" />
                                WhatsApp
                              </Button>
                            )}

                            {customer.email && (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                className="gap-2"
                                onClick={() =>
                                  openEmail(
                                    customer,
                                  )
                                }
                              >
                                <Mail className="h-4 w-4" />
                                Email
                              </Button>
                            )}
                          </div>
                        )}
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

export default Customers;