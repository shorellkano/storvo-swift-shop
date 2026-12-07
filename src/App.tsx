import AddService from "@/pages/AddService";
import Services from "@/pages/Services";
import { Toaster } from "@/components/ui/toaster";
import Analytics from "./pages/Analytics";
import Customers from "./pages/Customers";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import Enquiries from "./pages/Enquiries";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";

import Index from "./pages/Index";
import AuthPage from "./pages/AuthPage";
import StoreSetupWizard from "@/components/setup/StoreSetupWizard";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import AddProduct from "./pages/AddProduct";
import EditProduct from "./pages/EditProduct";
import ProductPreview from "./pages/ProductPreview";
import Orders from "./pages/Orders";
import StoreSettings from "./pages/StoreSettings";
import VerificationPage from "./pages/dashboard/VerificationPage";
import TeamMembersPage from "./pages/dashboard/TeamMembersPage";
import InviteAccept from "./pages/InviteAccept";
import Storefront from "./pages/Storefront";
import StoreLegalPage from "./pages/StoreLegalPage";
import Checkout from "./pages/Checkout";
import ResetPassword from "./pages/ResetPassword";
import Legal from "./pages/Legal";
import GrowthToolsPage from "./pages/dashboard/GrowthToolsPage";
import OffersPage from "./pages/dashboard/OffersPage";
import AgencyApply from "./pages/AgencyApply";
import AgencyDashboard from "./pages/agency/AgencyDashboard";
import Partners from "./pages/Partners";
import AffiliateRef from "./pages/AffiliateRef";
import AffiliateDashboard from "./pages/affiliate/AffiliateDashboard";
import ProductPage from "./pages/ProductPage";
import CollectionPage from "./pages/CollectionPage";
import LinksPage from "./pages/dashboard/LinksPage";
import CollectionsPage from "./pages/dashboard/CollectionsPage";
import OrderStatus from "./pages/OrderStatus";
import NotFound from "./pages/NotFound";
import { CustomDomainRoutes, isExternalHostname } from "./components/storefront/CustomDomainRoutes";
import PaymentTest from "./pages/dashboard/PaymentTest";
import CartPaymentTest from "./pages/dashboard/CartPaymentTest";
import PaymentReturn from "./pages/PaymentReturn";

const queryClient = new QueryClient();

const PLATFORM_DOMAIN = "storvo.co";

const RESERVED_SUBDOMAINS = new Set([
  "app",
  "www",
  "api",
  "admin",
]);

function getMerchantSubdomain(): string | null {
  const hostname = window.location.hostname.toLowerCase();

  const domainSuffix = `.${PLATFORM_DOMAIN}`;

  if (!hostname.endsWith(domainSuffix)) {
    return null;
  }

  const subdomain = hostname.slice(
    0,
    -domainSuffix.length,
  );

  if (
    !subdomain ||
    RESERVED_SUBDOMAINS.has(subdomain) ||
    !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(subdomain)
  ) {
    return null;
  }

  return subdomain;
}

const AppRoutes = () => {
  const location = useLocation();
  const merchantSubdomain = getMerchantSubdomain();

  // Render the merchant storefront at the subdomain root
  // while preserving the clean public-facing URL.
  const resolvedLocation =
    merchantSubdomain && location.pathname === "/"
      ? {
          ...location,
          pathname: `/store/${merchantSubdomain}`,
        }
      : location;

  return (
    <Routes location={resolvedLocation}>
      <Route path="/" element={<Index />} />

      <Route path="/auth" element={<AuthPage />} />

      <Route
        path="/setup"
        element={<StoreSetupWizard />}
      />

      <Route
        path="/store-setup-wizard"
        element={<StoreSetupWizard />}
      />

      <Route
        path="/dashboard"
        element={<Dashboard />}
      />

      <Route
        path="/dashboard/products"
        element={<Products />}
      />

      <Route
        path="/dashboard/products/new"
        element={<AddProduct />}
      />

      <Route
        path="/dashboard/products/:id/edit"
        element={<EditProduct />}
      />

      <Route
        path="/dashboard/products/:id/preview"
        element={<ProductPreview />}
      />

      <Route
        path="/dashboard/services"
        element={<Services />}
      />

      <Route
        path="/dashboard/services/new"
        element={<AddService />}
      />

      <Route
        path="/dashboard/services/:id/edit"
        element={<AddService />}
      />

      <Route
        path="/dashboard/enquiries"
        element={<Enquiries />}
      />

      <Route
        path="/dashboard/orders"
        element={<Orders />}
      />

      <Route
        path="/dashboard/customers"
        element={<Customers />}
      />

      <Route
        path="/dashboard/analytics"
        element={<Analytics />}
      />

      <Route
        path="/dashboard/settings"
        element={<StoreSettings />}
      />

      <Route
        path="/dashboard/verification"
        element={<VerificationPage />}
      />

      <Route
        path="/dashboard/growth"
        element={<GrowthToolsPage />}
      />

      <Route
        path="/dashboard/offers"
        element={<OffersPage />}
      />

      <Route
        path="/dashboard/team"
        element={<TeamMembersPage />}
      />

      <Route
        path="/dashboard/links"
        element={<LinksPage />}
      />

      <Route
        path="/dashboard/collections"
        element={<CollectionsPage />}
      />

      <Route
        path="/invite/:token"
        element={<InviteAccept />}
      />

      {import.meta.env.DEV && window.location.hostname === "localhost" && (
        <Route path="/dashboard/payment-test" element={<PaymentTest />} />
      )}
      {import.meta.env.DEV && window.location.hostname === "localhost" && (
        <Route path="/dashboard/cart-payment-test" element={<CartPaymentTest />} />
      )}

      {/* Public storefront */}
      <Route path="/payment-return" element={<PaymentReturn />} />
      <Route
        path="/store/:slug"
        element={<Storefront />}
      />

      <Route
        path="/store/:storeSlug/p/:productSlug"
        element={<ProductPage />}
      />

      <Route
        path="/store/:storeSlug/c/:collectionSlug"
        element={<CollectionPage />}
      />

      <Route
        path="/store/:slug/checkout"
        element={<Checkout />}
      />

      {/* Store-specific legal pages */}
      <Route
        path="/store/:slug/:policy"
        element={<StoreLegalPage />}
      />

      <Route
        path="/order/:orderNumber"
        element={<OrderStatus />}
      />

      <Route
        path="/reset-password"
        element={<ResetPassword />}
      />

      {/* Storvo platform legal pages */}
      <Route
        path="/legal/:page"
        element={<Legal />}
      />

      <Route
        path="/legal"
        element={<Legal />}
      />

      <Route
        path="/agency/apply"
        element={<AgencyApply />}
      />

      <Route
        path="/agency/dashboard"
        element={<AgencyDashboard />}
      />

      <Route
        path="/partners"
        element={<Partners />}
      />

      <Route
        path="/ref/:username"
        element={<AffiliateRef />}
      />

      <Route
        path="/affiliate/dashboard"
        element={<AffiliateDashboard />}
      />

      {/* Keep the catch-all route last */}
      <Route
        path="*"
        element={<NotFound />}
      />
    </Routes>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />

      <BrowserRouter>
        <AuthProvider>
          {isExternalHostname(window.location.hostname) ? <CustomDomainRoutes /> : <AppRoutes />}
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
