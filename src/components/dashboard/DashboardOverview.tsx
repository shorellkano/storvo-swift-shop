import {
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/hooks/useSubscription";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Plus,
  DollarSign,
  ShoppingCart,
  Package,
  Crown,
  Bell,
  Eye,
  FileDown,
  BriefcaseBusiness,
  MessageSquareText,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import FreePlanBanner from "@/components/dashboard/FreePlanBanner";
import UpgradeModal from "@/components/dashboard/UpgradeModal";

import { toast } from "sonner";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  format,
  subDays,
  startOfDay,
} from "date-fns";

interface DashboardOverviewProps {
  store: any;
}

type BusinessModel =
  | "physical"
  | "digital"
  | "service";

const db =
  supabase as any;

const resolveBusinessModel = (
  store: any,
): BusinessModel => {
  const config =
    store?.storefront_config &&
    typeof store.storefront_config ===
      "object"
      ? store.storefront_config
      : {};

  const model =
    config.businessModel ||
    config.storefrontType ||
    config.fulfilmentType ||
    config.storefront?.type ||
    config.storefront?.mode;

  if (
    model === "service" ||
    config.fulfilmentType ===
      "service"
  ) {
    return "service";
  }

  if (
    model === "digital" ||
    config.fulfilmentType ===
      "digital"
  ) {
    return "digital";
  }

  return "physical";
};

const DashboardOverview = ({
  store,
}: DashboardOverviewProps) => {
  const navigate =
    useNavigate();

  const [
    showUpgrade,
    setShowUpgrade,
  ] =
    useState(false);

  const [
    stats,
    setStats,
  ] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    totalProducts: 0,
    totalVisitors: 0,
  });

  const [
    recentOrders,
    setRecentOrders,
  ] =
    useState<any[]>([]);

  const [
    chartData,
    setChartData,
  ] =
    useState<
      {
        day: string;
        orders: number;
        revenue: number;
      }[]
    >([]);

  const notifiedOrderIds =
    useRef<
      Set<string>
    >(
      new Set(),
    );

  const {
    isPro,
    productCount,
    canAddProduct,
  } =
    useSubscription(
      store?.id ||
        null,
    );

  const personalLayout = store?.storefront_config?.personalLayout;
  const isPersonal = personalLayout === "personal-brand" || personalLayout === "portfolio";

  const businessModel =
    resolveBusinessModel(
      store,
    );

  const isDigital =
    businessModel ===
    "digital";

  const isService =
    businessModel ===
    "service";
const storefrontUrl = (() => {
  if (
    (isPersonal && window.location.hostname.endsWith(".vercel.app")) ||
    window.location.hostname ===
      "localhost" ||
    window.location.hostname ===
      "127.0.0.1"
  ) {
    return `${window.location.origin}/store/${store.slug}`;
  }

  return `https://${store.slug}.storvo.co`;
})();
  /*
   * ADAPTIVE LANGUAGE
   */

  const itemSingular =
    isService
      ? "Service"
      : isDigital
        ? "Digital Product"
        : "Product";

  const itemPlural =
    isService
      ? "Services"
      : isDigital
        ? "Digital Products"
        : "Products";

  const transactionSingular =
    isService
      ? "Enquiry"
      : "Order";

  const transactionPlural =
    isService
      ? "Enquiries"
      : "Orders";

  const customerPlural =
    isService
      ? "Clients"
      : "Customers";

  const businessTypeLabel =
    isPersonal ? (personalLayout === "portfolio" ? "Portfolio" : "Personal Brand") : isService
      ? "Service Business"
      : isDigital
        ? "Digital Business"
        : "Product Business";

  const ItemIcon =
    isService
      ? BriefcaseBusiness
      : isDigital
        ? FileDown
        : Package;

  const TransactionIcon =
    isService
      ? MessageSquareText
      : ShoppingCart;

  const buildChart = (
    orders: any[],
  ) => {
    const days =
      Array.from(
        {
          length: 7,
        },
        (
          _,
          index,
        ) => {
          const date =
            subDays(
              new Date(),
              6 -
                index,
            );

          return {
            day:
              format(
                date,
                "EEE",
              ),

            date:
              startOfDay(
                date,
              ),

            orders:
              0,

            revenue:
              0,
          };
        },
      );

    for (
      const order of
      orders
    ) {
      const created =
        startOfDay(
          new Date(
            order.created_at,
          ),
        );

      const bucket =
        days.find(
          (
            day,
          ) =>
            day.date.getTime() ===
            created.getTime(),
        );

      if (bucket) {
        bucket.orders +=
          1;

        bucket.revenue +=
          Number(
            order.total ||
              0,
          );
      }
    }

    return days.map(
      ({
        day,
        orders,
        revenue,
      }) => ({
        day,
        orders,
        revenue,
      }),
    );
  };

const fetchStats =
  async () => {
    if (!store?.id) {
      return;
    }

    const transactionCountQuery =
      isService
        ? db
            .from(
              "service_enquiries",
            )
            .select("id", {
              count: "exact",
              head: true,
            })
            .eq(
              "store_id",
              store.id,
            )
        : supabase
            .from("orders")
            .select("id", {
              count: "exact",
              head: true,
            })
            .eq(
              "store_id",
              store.id,
            );

    const itemCountQuery =
      isService
        ? db
            .from("services")
            .select("id", {
              count: "exact",
              head: true,
            })
            .eq(
              "store_id",
              store.id,
            )
        : supabase
            .from("products")
            .select("id", {
              count: "exact",
              head: true,
            })
            .eq(
              "store_id",
              store.id,
            );

    const activityQuery =
      isService
        ? db
            .from(
              "service_enquiries",
            )
            .select(
              "created_at",
            )
            .eq(
              "store_id",
              store.id,
            )
            .gte(
              "created_at",
              subDays(
                new Date(),
                7,
              ).toISOString(),
            )
        : supabase
            .from("orders")
            .select(
              "total, created_at",
            )
            .eq(
              "store_id",
              store.id,
            )
            .gte(
              "created_at",
              subDays(
                new Date(),
                7,
              ).toISOString(),
            );

    const [
      transactionRes,
      itemCountRes,
      paymentsRes,
      activityRes,
      viewsRes,
    ] =
      await Promise.all([
        transactionCountQuery,

        itemCountQuery,

        supabase
          .from("payments")
          .select("amount")
          .eq(
            "store_id",
            store.id,
          )
          .eq(
            "status",
            "success",
          ),

        activityQuery,

        isService
  ? db
      .from("store_views")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq(
        "store_id",
        store.id,
      )
  : db
      .from("product_views")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq(
        "store_id",
        store.id,
      ),
          
      ]);

    const totalRevenue =
      (
        paymentsRes.data ||
        []
      ).reduce(
        (
          sum,
          payment,
        ) =>
          sum +
          Number(
            payment.amount ||
              0,
          ),
        0,
      );

    setStats({
      totalRevenue,

      totalOrders:
        transactionRes.count ||
        0,

      totalProducts:
        itemCountRes.count ||
        0,

      totalVisitors:
        viewsRes.count ||
        0,
    });

    setChartData(
      buildChart(
        activityRes.data ||
          [],
      ),
    );

    const recentQuery =
      isService
        ? db
            .from(
              "service_enquiries",
            )
            .select(
              `
                id,
                service_id,
                client_name,
                client_phone,
                client_email,
                customer_name,
                customer_phone,
                customer_email,
                message,
                status,
                created_at,
                services (
                  name
                )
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
            )
            .limit(5)
        : supabase
            .from("orders")
            .select(
              "*, customers(name, phone)",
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
            )
            .limit(5);

    const {
      data: recent,
    } =
      await recentQuery;

    setRecentOrders(
      recent ||
        [],
    );

    if (recent) {
      for (
        const item of
        recent
      ) {
        notifiedOrderIds.current.add(
          item.id,
        );
      }
    }
  };
  

 useEffect(() => {
  if (!store) {
    return;
  }

  fetchStats();

  const realtimeTable =
    isService
      ? "service_enquiries"
      : "orders";

  const channel =
    supabase
      .channel(
        isService
          ? `store-enquiries-${store.id}`
          : `store-orders-${store.id}`,
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table:
            realtimeTable,
          filter:
            `store_id=eq.${store.id}`,
        },
        (
          payload,
        ) => {
          const newItem =
            payload.new as any;

          if (
            notifiedOrderIds.current.has(
              newItem.id,
            )
          ) {
            return;
          }

          notifiedOrderIds.current.add(
            newItem.id,
          );

          if (isService) {
            const clientName =
              newItem.customer_name ||
              newItem.client_name ||
              "a potential client";

            toast.success(
              `New enquiry from ${clientName}`,
              {
                description:
                  newItem.message ||
                  "A new service enquiry has arrived.",

                duration:
                  8000,

                action: {
                  label:
                    "View enquiries",

                  onClick:
                    () =>
                      navigate(
                        "/dashboard/enquiries",
                      ),
                },
              },
            );
          } else {
            toast.success(
              `New order #${newItem.order_number}!`,
              {
                description:
                  new Intl.NumberFormat(
                    "en-NG",
                    {
                      style:
                        "currency",

                      currency:
                        "NGN",
                    },
                  ).format(
                    Number(
                      newItem.total ||
                        0,
                    ),
                  ),

                duration:
                  8000,

                action: {
                  label:
                    "View orders",

                  onClick:
                    () =>
                      navigate(
                        "/dashboard/orders",
                      ),
                },
              },
            );
          }

          fetchStats();
        },
      )
      .subscribe();

  return () => {
    supabase.removeChannel(
      channel,
    );
  };
}, [
  store?.id,
  businessModel,
]);

  const formatCurrency = (
    amount: number,
  ) =>
    new Intl.NumberFormat(
      "en-NG",
      {
        style:
          "currency",

        currency:
          "NGN",

        maximumFractionDigits:
          0,
      },
    ).format(
      amount,
    );

  const handleAddItem =
  () => {
    if (isPersonal) {
      navigate("/dashboard/settings");
      return;
    }
    if (isService) {
      navigate(
        "/dashboard/services",
      );

      return;
    }

    if (!canAddProduct) {
      setShowUpgrade(true);
      return;
    }

    navigate(
      "/dashboard/products/new",
    );
  };

      
  const statCards =
    [
      {
        label:
          "Revenue",

        value:
          formatCurrency(
            stats.totalRevenue,
          ),

        icon:
          DollarSign,

        color:
          "text-emerald-600 bg-emerald-50",
      },

      {
        label:
          transactionPlural,

        value:
          stats.totalOrders.toString(),

        icon:
          TransactionIcon,

        color:
          "text-storvo-indigo bg-accent",
      },

      {
        label:
          itemPlural,

        value:
          stats.totalProducts.toString(),

        icon:
          ItemIcon,

        color:
          "text-amber-600 bg-amber-50",
      },

      {
        label:
          "Visitors",

        value:
          stats.totalVisitors.toString(),

        icon:
          Eye,

        color:
          "text-blue-600 bg-blue-50",
      },
    ];

  const CustomTooltip =
    ({
      active,
      payload,
      label,
    }: any) => {
      if (
        !active ||
        !payload?.length
      ) {
        return null;
      }

      return (
        <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-card text-xs">
          <p className="font-semibold text-foreground mb-1">
            {label}
          </p>

          <p className="text-muted-foreground">
            {
              payload[
                0
              ].value
            }{" "}
            {transactionSingular.toLowerCase()}
            {payload[0]
              .value !==
            1
              ? "s"
              : ""}
          </p>
        </div>
      );
    };

  const hasNoActivity =
    chartData.every(
      (
        day,
      ) =>
        day.orders ===
        0,
    );

  return (
    <div className="space-y-6">
      {/*
       * BUSINESS COMMAND HEADER
       */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-foreground">
              Welcome back 👋
            </h1>

            <Badge
              variant={
                isPro
                  ? "default"
                  : "secondary"
              }
              className="text-xs"
            >
              {isPro ? (
                <>
                  <Crown className="mr-1 h-3 w-3" />
                  Pro
                </>
              ) : (
                "Free"
              )}
            </Badge>

            <Badge
              variant="outline"
              className="text-xs"
            >
              {
                businessTypeLabel
              }
            </Badge>
          </div>

          <p className="text-sm text-muted-foreground">
            Here's what's happening with{" "}
            <span className="font-medium text-foreground">
              {
                store.name
              }
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
  variant="outline"
  size="sm"
  onClick={() =>
  window.open(
    storefrontUrl,
    "_blank",
    "noopener,noreferrer",
  )
}
>
  <Eye className="mr-1.5 h-3.5 w-3.5" />
  View Website
</Button>
          {!isPro && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setShowUpgrade(
                  true,
                )
              }
            >
              <Crown className="mr-1.5 h-3.5 w-3.5" />

              Upgrade
            </Button>
          )}

          <Button
            variant="hero"
            onClick={
              handleAddItem
            }
          >
            <BriefcaseBusiness className="mr-2 h-4 w-4" />

{isPersonal ? "Edit website" : isService
  ? "Manage Services"
  : `Add ${itemSingular}`}
          </Button>
        </div>
      </div>

      {/*
       * Free plan warning remains,
       * but only for product-based stores.
       */}
      {!isService &&
        !isPro &&
        productCount >=
          8 && (
          <FreePlanBanner
            productCount={
              productCount
            }
            onUpgrade={() =>
              setShowUpgrade(
                true,
              )
            }
          />
        )}

      {/*
       * BUSINESS PULSE
       */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              Business Pulse
            </h2>

            <p className="mt-0.5 text-xs text-muted-foreground">
              A quick view of how your business is performing.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(isPersonal ? statCards.filter((stat) => stat.label === "Visitors") : statCards).map(
            (
              stat,
            ) => (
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

                  <div
                    className={`rounded-lg p-2 ${stat.color}`}
                  >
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
      </div>

      {!isPersonal && (<>
      {/*
       * 7 DAY ACTIVITY
       */}
      <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-card">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-display text-lg font-semibold text-foreground">
              {transactionPlural}: last 7 days
            </h3>

            <p className="mt-1 text-xs text-muted-foreground">
              Your recent business activity at a glance.
            </p>
          </div>

          <Bell
            className="h-4 w-4 text-muted-foreground"
            title="Real-time alerts enabled"
          />
        </div>

        {hasNoActivity ? (
          <div className="flex h-40 flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-foreground">
              No{" "}
              {transactionPlural.toLowerCase()}{" "}
              yet this week.
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              {isService
                ? "Share your business and services to start receiving enquiries."
                : isDigital
                  ? "Share your digital products and storefront to start receiving orders."
                  : "Share your products and storefront to start receiving orders."}
            </p>
          </div>
        ) : (
          <ResponsiveContainer
            width="100%"
            height={
              180
            }
          >
            <BarChart
              data={
                chartData
              }
              barSize={
                32
              }
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
                vertical={
                  false
                }
              />

              <XAxis
                dataKey="day"
                tick={{
                  fontSize:
                    12,

                  fill:
                    "hsl(var(--muted-foreground))",
                }}
                axisLine={
                  false
                }
                tickLine={
                  false
                }
              />

              <YAxis
                allowDecimals={
                  false
                }
                tick={{
                  fontSize:
                    12,

                  fill:
                    "hsl(var(--muted-foreground))",
                }}
                axisLine={
                  false
                }
                tickLine={
                  false
                }
                width={
                  24
                }
              />

              <Tooltip
                content={
                  <CustomTooltip />
                }
                cursor={{
                  fill:
                    "hsl(var(--accent))",

                  radius:
                    8,
                }}
              />

              <Bar
                dataKey="orders"
                fill="hsl(244 100% 65%)"
                radius={[
                  6,
                  6,
                  0,
                  0,
                ]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      </>)}
      {/*
       * RECENT ACTIVITY
       */}
      <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-foreground">
              Recent{" "}
              {
                transactionPlural
              }
            </h3>

            <p className="mt-1 text-xs text-muted-foreground">
              Your latest customer activity.
            </p>
          </div>

          {recentOrders.length >
            0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                navigate(
                  "/dashboard/orders",
                )
              }
            >
              View all →
            </Button>
          )}
        </div>

        {recentOrders.length === 0 ? (
  <div className="py-8 text-center">
    <p className="text-sm font-medium text-foreground">
      No{" "}
      {transactionPlural.toLowerCase()}{" "}
      yet.
    </p>

    <p className="mt-1 text-xs text-muted-foreground">
      {isService
        ? "Share your services to start receiving enquiries from potential clients."
        : isDigital
          ? "Share your digital products to start selling."
          : "Share your products to start selling."}
    </p>
  </div>
) : (
  <div className="space-y-3">
    {recentOrders.map((item) =>
      isService ? (
        <div
          key={item.id}
          className="rounded-xl bg-muted/50 p-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-foreground">
                {item.customer_name ||
                  item.client_name ||
                  "Potential client"}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {item.services?.name ||
                  "Service enquiry"}
              </p>
            </div>

            <span className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold capitalize text-foreground">
              {item.status || "new"}
            </span>
          </div>

          {item.message && (
            <p className="mt-3 line-clamp-2 text-xs leading-5 text-muted-foreground">
              {item.message}
            </p>
          )}

          <p className="mt-3 text-xs text-muted-foreground">
            {new Intl.DateTimeFormat(
              "en-NG",
              {
                dateStyle: "medium",
                timeStyle: "short",
              },
            ).format(
              new Date(
                item.created_at,
              ),
            )}
          </p>
        </div>
      ) : (
        <div
          key={item.id}
          className="flex items-center justify-between rounded-xl bg-muted/50 p-4"
        >
          <div>
            <p className="text-sm font-medium text-foreground">
              {item.customers?.name ||
                customerPlural.slice(
                  0,
                  -1,
                )}
            </p>

            <p className="text-xs text-muted-foreground">
              #{item.order_number}
            </p>
          </div>

          <div className="text-right">
            <p className="text-sm font-semibold text-foreground">
              {formatCurrency(
                Number(
                  item.total || 0,
                ),
              )}
            </p>

            <span
              className={`text-xs font-medium ${
                item.status === "paid" ||
                item.status === "delivered"
                  ? "text-emerald-600"
                  : item.status === "shipped"
                    ? "text-blue-600"
                    : item.status === "cancelled"
                      ? "text-red-500"
                      : "text-amber-600"
              }`}
            >
              {item.status}
            </span>
          </div>
        </div>
      ),
    )}
  </div>
)}
</div>
      <UpgradeModal
        open={
          showUpgrade
        }
        onOpenChange={
          setShowUpgrade
        }
        storeId={
          store?.id ||
          null
        }
      />
    </div>
  );
};

export default DashboardOverview;