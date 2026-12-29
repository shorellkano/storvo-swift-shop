import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";

import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Store,
  Crown,
  BadgeCheck,
  UsersRound,
  Rocket,
  HandshakeIcon,
  Link2,
  Layers,
  FileDown,
  BriefcaseBusiness,
  MessageSquareText,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";

import { NavLink } from "@/components/NavLink";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import storvoLogo from "@/assets/storvo-logo.png";

import UpgradeModal from "@/components/dashboard/UpgradeModal";

import {
  type TeamRole,
  ROLE_LABELS,
  ROLE_COLORS,
  hasPermission,
} from "@/lib/teamPermissions";

type StoreBusinessModel =
  | "physical"
  | "digital"
  | "service";

interface DashboardSidebarProps {
  store: any;
  role?: TeamRole;
}

const resolveBusinessModel = (
  store: any,
): StoreBusinessModel => {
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

const DashboardSidebar = ({
  store,
  role = "owner",
}: DashboardSidebarProps) => {
  const { signOut, user } = useAuth();
  const { data: canAccessFounderGrowth } = useQuery({
    queryKey: ["founder-growth-access", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { error } = await supabase.rpc("founder_growth_summary", { signup_days: 7 });
      if (error?.code === "42501") return false;
      if (error) throw error;
      return true;
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const { state } =
    useSidebar();

  const collapsed =
    state === "collapsed";

  const navigate =
    useNavigate();

  const [
    showUpgrade,
    setShowUpgrade,
  ] =
    useState(false);

  const { isPro } =
    useSubscription(
      store?.id || null,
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

  /*
   * ADAPTIVE CORE
   *
   * Storvo already knows what kind
   * of business this seller runs.
   *
   * The dashboard language should
   * reflect that everywhere.
   */
  const inventoryLabel =
    isService
      ? "Services"
      : isDigital
        ? "Digital Products"
        : "Products";

  const transactionLabel =
    isService
      ? "Enquiries"
      : "Orders";

  const customerLabel =
    isService
      ? "Clients"
      : "Customers";

  const InventoryIcon =
    isService
      ? BriefcaseBusiness
      : isDigital
        ? FileDown
        : Package;

  const TransactionIcon =
    isService
      ? MessageSquareText
      : ShoppingCart;

  const menuItems = [
    {
      title:
        "Dashboard",
      url:
        "/dashboard",
      icon:
        LayoutDashboard,
      permission:
        null,
    },

   {
  title:
    inventoryLabel,
  url:
    isService
      ? "/dashboard/services"
      : "/dashboard/products",
  icon:
    InventoryIcon,
  permission:
    "products.view" as const,
},

    {
      title:
        transactionLabel,
      url:
  isService
    ? "/dashboard/enquiries"
    : "/dashboard/orders",
      icon:
        TransactionIcon,
      permission:
        "orders.view" as const,
    },

    ...(!isService && !isDigital ? [{
      title: "Enquiries",
      url: "/dashboard/enquiries",
      icon: MessageSquareText,
      permission: "orders.view" as const,
    }] : []),

    {
      title:
        customerLabel,
      url:
        "/dashboard/customers",
      icon:
        Users,
      permission:
        "customers.view" as const,
    },

    /*
     * Collections belong to product
     * businesses, not service businesses.
     */
    ...(
      isService
        ? []
        : [
            {
              title:
                "Collections",
              url:
                "/dashboard/collections",
              icon:
                Layers,
              permission:
                "products.view" as const,
            },
          ]
    ),

    {
      title:
        "Links",
      url:
        "/dashboard/links",
      icon:
        Link2,
      permission:
        null,
    },

    {
      title:
        "Analytics",
      url:
        "/dashboard/analytics",
      icon:
        BarChart3,
      permission:
        "analytics.view" as const,
    },

    {
      title:
        "Offers",
      url:
        "/dashboard/offers",
      icon:
        HandshakeIcon,
      permission:
        "orders.view" as const,
    },

    {
      title:
        "Growth Tools",
      url:
        "/dashboard/growth",
      icon:
        Rocket,
      permission:
        null,
      ownerOnly:
        true,
    },

    {
      title:
        "Verification",
      url:
        "/dashboard/verification",
      icon:
        BadgeCheck,
      permission:
        null,
      ownerOnly:
        true,
    },

    {
      title:
        "Team Members",
      url:
        "/dashboard/team",
      icon:
        UsersRound,
      permission:
        "team.manage" as const,
    },

    {
      title:
        "Store Settings",
      url:
        "/dashboard/settings",
      icon:
        Settings,
      permission:
        "store.settings" as const,
    },
  ];

  const visibleMenuItems =
    menuItems.filter(
      (item) => {
        if (isPersonal && ["/dashboard/services", "/dashboard/enquiries", "/dashboard/customers", "/dashboard/offers"].includes(item.url)) {
          return false;
        }
        if (
          item.ownerOnly &&
          role !== "owner"
        ) {
          return false;
        }

        if (
          item.permission ===
          null
        ) {
          return true;
        }

        return hasPermission(
          role,
          item.permission,
        );
      },
    );

  const handleSignOut =
    async () => {
      await signOut();

      navigate("/");
    };

  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarContent>
          <button
            onClick={() =>
              navigate("/")
            }
            className="flex items-center gap-2 px-4 py-4 w-full"
          >
            {!collapsed && (
              <div className="flex items-center">
                <img
                  src={
                    storvoLogo
                  }
                  alt="Storvo"
                  className="h-10 w-auto shrink-0 rounded-md border border-border/60 bg-card/80 p-1 shadow-sm"
                />
              </div>
            )}

            {collapsed && (
              <div className="mx-auto h-8 w-8 rounded-lg gradient-primary flex items-center justify-center">
                <Store className="h-4 w-4 text-primary-foreground" />
              </div>
            )}
          </button>

          {!collapsed &&
            store && (
              <div className="mx-4 mb-2 rounded-xl bg-accent p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  {isPersonal ? "Your website" : "Your store"}
                </p>

                <p className="text-sm font-semibold text-foreground truncate">
                  {
                    store.name
                  }
                </p>

                <p className="text-xs text-storvo-indigo">
                  {
                    store.slug
                  }
                  .storvo.co
                </p>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge
                    variant="outline"
                    className="text-[10px] capitalize"
                  >
                    {isPersonal ? (personalLayout === "portfolio" ? "Portfolio" : "Personal Brand") : isService
                      ? "Service business"
                      : isDigital
                        ? "Digital business"
                        : "Product business"}
                  </Badge>

                  {role !==
                    "owner" && (
                    <Badge
                      variant="outline"
                      className={`text-xs ${ROLE_COLORS[role]}`}
                    >
                      {
                        ROLE_LABELS[
                          role
                        ]
                      }
                    </Badge>
                  )}
                </div>
              </div>
            )}

          {!isPro &&
            !collapsed &&
            role ===
              "owner" && (
              <div className="mx-4 mb-4">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() =>
                    setShowUpgrade(
                      true,
                    )
                  }
                >
                  <Crown className="mr-2 h-3.5 w-3.5" />

                  Upgrade to Pro
                </Button>
              </div>
            )}

          <SidebarGroup>
            <SidebarGroupLabel>
              Menu
            </SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu>
                {visibleMenuItems.map(
                  (
                    item,
                  ) => (
                    <SidebarMenuItem
                      key={
                        item.url
                      }
                    >
                      <SidebarMenuButton
                        asChild
                      >
                        <NavLink
                          to={
                            item.url
                          }
                          end={
                            item.url ===
                            "/dashboard"
                          }
                          className="hover:bg-accent/50"
                          activeClassName="bg-accent text-storvo-indigo font-medium"
                        >
                          <item.icon className="mr-2 h-4 w-4" />

                          {!collapsed && (
                            <span>
                              {
                                item.title
                              }
                            </span>
                          )}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ),
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            {canAccessFounderGrowth && (
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Storvo Growth">
                  <NavLink to="/admin/growth" aria-label="Storvo Growth">
                    <BarChart3 className="mr-2 h-4 w-4" />
                    {!collapsed && <span>Storvo Growth</span>}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={
                  handleSignOut
                }
                className="text-muted-foreground hover:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" />

                {!collapsed && (
                  <span>
                    Sign Out
                  </span>
                )}
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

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
    </>
  );
};

export default DashboardSidebar;