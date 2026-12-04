import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/hooks/useStore";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ShoppingCart, Zap, Loader2 } from "lucide-react";
import ProductImageCarousel from "@/components/product/ProductImageCarousel";
import ProductVariantSelector, { useProductVariants, colourImages } from "@/components/product/ProductVariantSelector";
import CartDrawer from "@/components/storefront/CartDrawer";
import { useCart } from "@/hooks/useCart";

const ProductPreview = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { store, loading: storeLoading } = useStore();
  const [product, setProduct] = useState<any>(null);
  const variants = useProductVariants(product);
  const previewCart = useCart(id,true);
  const [showPreviewCart,setShowPreviewCart] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!store?.id || !id) return;

    const fetchData = async () => {
      const { data: prod } = await supabase
        .from("products")
        .select("*, product_images(*), product_videos(*)")
        .eq("id", id)
        .eq("store_id", store.id)
        .single();

      if (!prod) { navigate("/dashboard/products"); return; }
      setProduct(prod);
      setLoading(false);
    };

    fetchData();
  }, [store?.id, id, navigate]);

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(amount);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!product || !store) return null;

  const images = colourImages([...(product.product_images || [])].sort((a: any, b: any) => a.display_order - b.display_order),variants.colour);
  const brandColor = store.brand_color || "#6366F1";
  const selectedVariant = variants.match;
  const addPreview = () => {
    if (!selectedVariant || selectedVariant.stock_quantity<=0) return;
    const image = images.find((img:any)=>String(img.color_name||"").toLowerCase()===String(variants.colour||"").toLowerCase());
    previewCart.addToCart(product,1,{id:selectedVariant.id,options:selectedVariant.options,unitPrice:variants.amount,stock:selectedVariant.stock_quantity,imageUrl:image?.image_url});
    setShowPreviewCart(true);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <div className="sticky top-0 z-50 border-b border-border/60 bg-card/95 backdrop-blur-xl">
        <div className="mx-auto flex h-12 max-w-3xl items-center justify-between px-4">
          <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard/products")}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
          <span className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
            Preview Mode
          </span>
          <Button variant="outline" size="sm" onClick={() => navigate(`/dashboard/products/${id}/edit`)}>
            Edit
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-6">
        {/* Image carousel */}
        <ProductImageCarousel
          key={`${product.id}-${variants.colour||"all"}`}
          images={images}
          videos={product.product_videos || []}
          productName={product.name}
        />

        {/* Product details */}
        <div className="mt-6 space-y-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">{product.name}</h1>
            <p className="mt-1 text-2xl font-bold" style={{ color: brandColor }}>
              {product.has_variants ? variants.priceLabel : formatCurrency(Number(product.price))}
            </p>
          </div>

          {product.has_variants && <ProductVariantSelector model={variants} brandColor={brandColor}/>}

          {product.description && (
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>
          )}

          {!product.has_variants && product.track_inventory && (
            <p className="text-sm text-muted-foreground">
              {product.stock_quantity > 0 ? `${product.stock_quantity} in stock` : "Out of stock"}
            </p>
          )}

          {/* CTA buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              size="lg"
              className="flex-1 font-semibold text-primary-foreground"
              style={{ background: brandColor }}
              disabled={!product.has_variants || !selectedVariant || selectedVariant.stock_quantity<=0}
              onClick={addPreview}
            >
              <ShoppingCart className="mr-2 h-5 w-5" /> {product.has_variants ? "Test Add to Cart" : "Add to Cart"}
            </Button>
            <Button
              size="lg"
              className="flex-1 font-semibold"
              variant="outline"
              disabled
            >
              <Zap className="mr-2 h-5 w-5" /> Buy Now
            </Button>
          </div>

          <p className="text-center text-xs text-muted-foreground pt-2">
            {product.has_variants ? "Test your options in an isolated preview cart. No order or payment will be created." : "This is a preview. Buttons are disabled in preview mode."}
          </p>
          {product.has_variants && <Button type="button" variant="outline" className="w-full" onClick={()=>setShowPreviewCart(true)}>View test cart ({previewCart.cartCount})</Button>}
        </div>
      </div>
      <CartDrawer isOpen={showPreviewCart} onClose={()=>setShowPreviewCart(false)} cart={previewCart.cart} onUpdateQuantity={previewCart.updateQuantity} onRemove={previewCart.removeFromCart} onCheckout={()=>{}} brandColor={brandColor} deliveryFee={Number(store.delivery_fee||0)} preview />
    </div>
  );
};

export default ProductPreview;
