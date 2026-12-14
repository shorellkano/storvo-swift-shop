import PrivateDigitalAsset from "@/components/product/PrivateDigitalAsset";
import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/hooks/useStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Crown, X, UploadCloud } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import { useSubscription, FREE_IMAGE_LIMIT, PRO_IMAGE_LIMIT, FREE_VIDEO_LIMIT, PRO_VIDEO_LIMIT } from "@/hooks/useSubscription";
import DraggableImageUpload from "@/components/product/DraggableImageUpload";
import UpgradeModal from "@/components/dashboard/UpgradeModal";
import RelatedProductsPicker from "@/components/product/RelatedProductsPicker";
import { useVariantCheckoutReady } from "@/hooks/useVariantCheckoutReady";

type EditableVariant = { id: string; size: string; color_name: string; option_values: Record<string,string> | null; sku: string; price: string; stock: string; is_active: boolean };

function variantLabel(v: EditableVariant) {
  if (v.option_values && typeof v.option_values === "object" && Object.keys(v.option_values).length) return Object.entries(v.option_values).map(([name,value])=>`${name}: ${value}`).join(" · ");
  return [v.size, v.color_name].filter(Boolean).join(" · ");
}

const EditProduct = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { store, role, loading: storeLoading } = useStore();
  const variantCheckoutReady=useVariantCheckoutReady(store?.id);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [allImages, setAllImages] = useState<{ id: string; preview: string; file?: File; isExisting?: boolean; originalId?: string }[]>([]);
  const [originalExistingIds, setOriginalExistingIds] = useState<string[]>([]);
  const [existingVideos, setExistingVideos] = useState<{ id: string; video_url: string; display_order: number }[]>([]);
  const [uploadVideos, setUploadVideos] = useState<{ id: string; name: string; file: File; preview: string }[]>([]);
  const [relatedProductIds, setRelatedProductIds] = useState<string[]>([]);
  const [hasVariants, setHasVariants] = useState(false);
  const [variantDraft, setVariantDraft] = useState(false);
  const [variants, setVariants] = useState<EditableVariant[]>([]);
  const [variantsError, setVariantsError] = useState(false);
  const [savingVariant, setSavingVariant] = useState<string | null>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: "",
    price: "",
    description: "",
    productType: "physical" as "physical" | "digital",
    trackInventory: false,
    stockQuantity: 0,
    digitalFileUrl: "",
    isActive: true,
    isNegotiable: false,
    allowMediaDownload: false,
  });

  useEffect(() => {
    if (!store?.id || !id) return;

    const fetchData = async () => {
      const { data: product } = await supabase
        .from("products")
        .select("*, product_images(*)")
        .eq("id", id)
        .eq("store_id", store.id)
        .single();

      if (!product) { navigate("/dashboard/products"); return; }

      const hasOptions = Boolean((product as any).has_variants);
      setHasVariants(hasOptions);
      setVariantDraft(hasOptions && !product.is_active);
      setVariantsError(false);
      setVariants([]);
      if (hasOptions) {
        const {data: rows, error: variantError} = await (supabase as any).from("product_variants").select("id,size,color_name,option_values,sku,price_override,stock_quantity,is_active").eq("product_id",id).order("created_at");
        if (variantError) { setVariantsError(true); toast.error("Could not load product variants."); }
        else setVariants((rows || []).map((row:any)=>({...row, sku:row.sku ?? "", price:row.price_override == null ? "" : String(row.price_override), stock:String(row.stock_quantity ?? 0)})));
      }

      setForm({
        name: product.name,
        price: String(product.price),
        description: product.description || "",
        productType: product.product_type as "physical" | "digital",
        trackInventory: product.track_inventory,
        stockQuantity: product.stock_quantity || 0,
        digitalFileUrl: product.digital_file_url || "",
        isActive: product.is_active,
        isNegotiable: (product as any).is_negotiable || false,
        allowMediaDownload: (product as any).allow_media_download || false,
      });

      const sorted = (product.product_images || []).sort((a: any, b: any) => a.display_order - b.display_order);
      setAllImages(sorted.map((img: any) => ({
        id: img.id,
        preview: img.image_url,
        isExisting: true,
        originalId: img.id,
      })));
      setOriginalExistingIds(sorted.map((img: any) => img.id));

      const { data: vids } = await supabase
        .from("product_videos")
        .select("*")
        .eq("product_id", id)
        .order("display_order");
      setExistingVideos(vids || []);

      const { data: related } = await supabase
        .from("product_related")
        .select("related_product_id")
        .eq("product_id", id)
        .order("display_order");
      setRelatedProductIds((related || []).map((r: any) => r.related_product_id));

      setLoading(false);
    };

    fetchData();
  }, [store?.id, id, navigate]);

  const { isPro } = useSubscription(store?.id || null);
  const maxImages = isPro ? PRO_IMAGE_LIMIT : FREE_IMAGE_LIMIT;
  const maxVideos = isPro ? PRO_VIDEO_LIMIT : FREE_VIDEO_LIMIT;
  const totalVideos = existingVideos.length + uploadVideos.length;

  const generateSlug = (name: string) =>
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const remaining = Math.max(0, maxVideos - totalVideos);
    const toAdd = files.slice(0, remaining);
    const newVideos = toAdd.map((file) => ({
      id: `${Date.now()}_${file.name}`,
      name: file.name,
      file,
      preview: URL.createObjectURL(file),
    }));
    setUploadVideos((prev) => [...prev, ...newVideos]);
    e.target.value = "";
  };

  const removeExistingVideo = async (videoId: string) => {
    const vid = existingVideos.find((v) => v.id === videoId);
    if (vid) {
      const path = vid.video_url.split("/product-videos/")[1];
      if (path) await supabase.storage.from("product-videos").remove([path]);
      await supabase.from("product_videos").delete().eq("id", videoId);
      setExistingVideos((prev) => prev.filter((v) => v.id !== videoId));
    }
  };

  const removeNewVideo = (id: string) => setUploadVideos((prev) => prev.filter((v) => v.id !== id));

  const changeVariant = (variantId:string, patch:Partial<EditableVariant>) => setVariants(previous=>previous.map(v=>v.id===variantId?{...v,...patch}:v));
  const saveVariant = async (v:EditableVariant) => {
    if (!id || savingVariant || variantsError) return;
    const stock = Number(v.stock), price = v.price.trim() === "" ? null : Number(v.price);
    if (!v.stock.trim() || !Number.isInteger(stock) || stock < 0 || stock > 2147483647 || (price !== null && (!Number.isFinite(price) || price < 0))) { toast.error("Enter a valid stock quantity and price."); return; }
    if (v.sku.trim() && variants.some(other=>other.id!==v.id && other.sku.trim().toLowerCase()===v.sku.trim().toLowerCase())) { toast.error("Each variant must have its own SKU."); return; }
    setSavingVariant(v.id);
    try {
      const {error} = await (supabase as any).from("product_variants").update({sku:v.sku.trim() || null,price_override:price,stock_quantity:stock,is_active:v.is_active}).eq("id",v.id).eq("product_id",id).select("id").single();
      if (error) throw error;
      toast.success("Variant saved.");
    } catch (err:any) { toast.error(err.message || "Could not save variant."); }
    finally { setSavingVariant(null); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !id || savingVariant) return;
    setSaving(true);

    try {
      const { error } = await supabase
        .from("products")
        .update({
          name: form.name,
          slug: generateSlug(form.name),
          price: parseFloat(form.price),
          description: form.description,
          track_inventory: hasVariants ? false : form.trackInventory,
          stock_quantity: !hasVariants && form.trackInventory ? form.stockQuantity : 0,
          digital_file_url: form.productType === "digital" ? form.digitalFileUrl : null,
          is_active: variantDraft && !variantCheckoutReady ? false : form.isActive,
          is_negotiable: form.isNegotiable,
          allow_media_download: isPro ? form.allowMediaDownload : false,
        } as any)
        .eq("id", id).eq("store_id",store.id);

      if (error) throw error;

      const currentExistingIds = allImages.filter(img => img.isExisting).map(img => img.originalId!);
      const removedIds = originalExistingIds.filter(id => !currentExistingIds.includes(id));

      for (const imgId of removedIds) {
        const { data: imgData } = await supabase.from("product_images").select("image_url").eq("id", imgId).single();
        if (imgData) {
          const path = imgData.image_url.split("/product-images/")[1];
          if (path) await supabase.storage.from("product-images").remove([path]);
          await supabase.from("product_images").delete().eq("id", imgId);
        }
      }

      const existingInOrder = allImages.filter(img => img.isExisting);
      for (let i = 0; i < existingInOrder.length; i++) {
        await supabase.from("product_images").update({ display_order: allImages.indexOf(existingInOrder[i]) }).eq("id", existingInOrder[i].originalId!);
      }

      const newItems = allImages.filter(img => !img.isExisting && img.file);
      await Promise.all(newItems.map(async (img) => {
        const i = allImages.indexOf(img);
        const fileExt = img.file!.name.split(".").pop();
        const filePath = `${store.id}/${id}/${Date.now()}_${i}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from("product-images").upload(filePath, img.file!);
        if (uploadError) { console.error(uploadError); return; }
        const { data: { publicUrl } } = supabase.storage.from("product-images").getPublicUrl(filePath);
        await supabase.from("product_images").insert({ product_id: id, image_url: publicUrl, display_order: i });
      }));

      await Promise.all(uploadVideos.map(async (vid, i) => {
        const fileExt = vid.file.name.split(".").pop() || "mp4";
        const filePath = `${store.id}/${id}/${Date.now()}_${i}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from("product-videos").upload(filePath, vid.file);
        if (uploadError) { console.error(uploadError); return; }
        const { data: { publicUrl } } = supabase.storage.from("product-videos").getPublicUrl(filePath);
        await supabase.from("product_videos").insert({ product_id: id, store_id: store.id, video_url: publicUrl, display_order: allImages.length + existingVideos.length + i });
      }));

      // Save related products: delete all then re-insert
      await supabase.from("product_related").delete().eq("product_id", id);
      if (relatedProductIds.length > 0) {
        await supabase.from("product_related").insert(
          relatedProductIds.map((rId, i) => ({
            product_id: id,
            related_product_id: rId,
            display_order: i,
          }))
        );
      }

      toast.success("Product updated!");
      navigate("/dashboard/products");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !store) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <DashboardSidebar store={store} role={role} />
        <div className="flex-1 flex flex-col">
          <header className="h-14 flex items-center border-b border-border/60 bg-card px-4">
            <SidebarTrigger className="mr-4" />
            <h2 className="font-display text-lg font-semibold text-foreground">Edit Product</h2>
          </header>
          <main className="flex-1 p-4 sm:p-6 bg-background">
            <Button variant="ghost" onClick={() => navigate("/dashboard/products")} className="mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Products
            </Button>

            <div className="mx-auto max-w-2xl rounded-2xl border border-border/60 bg-card p-6 sm:p-8 shadow-card">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="flex items-center justify-between">
                  <Label htmlFor="isActive">{variantDraft && !variantCheckoutReady ? "Draft — variant checkout pending" : form.productType === "digital" ? "Published on storefront" : "Product Active"}</Label>
                  <Switch
                    id="isActive"
                    checked={form.isActive}
                    disabled={variantDraft && (!variantCheckoutReady || variantsError || !variants.some(v=>v.is_active && Number(v.stock)>0))}
                    onCheckedChange={(v) => setForm({ ...form, isActive: v })}
                  />
                </div>

                <div>
                  <Label htmlFor="name">Product Name</Label>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    maxLength={100}
                  />
                </div>

                <div>
                  <Label htmlFor="price">Price (₦)</Label>
                  <Input
                    id="price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    rows={4}
                    placeholder="Describe your product..."
                  />
                </div>

                {hasVariants && <section className="space-y-3 rounded-xl border p-4">
                  <Label className="text-base font-semibold">Product variants</Label>
                  <p className="text-xs text-muted-foreground">Manage existing combinations. Save each variant individually before saving the product details.</p>
                  {variantsError ? <p className="text-sm text-destructive">Unable to load variants. Reload this page to try again.</p> : !variants.length ? <p className="text-sm text-muted-foreground">No saved combinations found.</p> : variants.map(v=><div key={v.id} className="space-y-2 rounded-lg border p-3">
                    <p className="font-medium text-sm">{variantLabel(v)}</p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <label className="text-xs">SKU<Input value={v.sku} onChange={e=>changeVariant(v.id,{sku:e.target.value})} placeholder="Optional" /></label>
                      <label className="text-xs">Price override (₦)<Input type="number" min="0" step="0.01" value={v.price} onChange={e=>changeVariant(v.id,{price:e.target.value})} placeholder="Base price" /></label>
                      <label className="text-xs">Stock<Input type="number" min="0" step="1" value={v.stock} onChange={e=>changeVariant(v.id,{stock:e.target.value})} /></label>
                    </div>
                    <div className="flex items-center justify-between gap-2"><label className="flex items-center gap-2 text-xs"><Switch checked={v.is_active} onCheckedChange={value=>changeVariant(v.id,{is_active:value})}/>Available option</label><Button type="button" size="sm" variant="outline" disabled={!!savingVariant || saving} onClick={()=>saveVariant(v)}>{savingVariant===v.id?"Saving…":"Save variant"}</Button></div>
                  </div>)}
                </section>}

                {form.productType === "physical" && !hasVariants && (
                  <div className="space-y-4 rounded-xl bg-muted/50 p-4">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="trackInventory">Track Inventory</Label>
                      <Switch
                        id="trackInventory"
                        checked={form.trackInventory}
                        onCheckedChange={(v) => setForm({ ...form, trackInventory: v })}
                      />
                    </div>
                    {form.trackInventory && (
                      <div>
                        <Label htmlFor="stock">Stock Quantity</Label>
                        <Input
                          id="stock"
                          type="number"
                          min="0"
                          value={form.stockQuantity}
                          onChange={(e) => setForm({ ...form, stockQuantity: parseInt(e.target.value) || 0 })}
                        />
                      </div>
                    )}
                  </div>
                )}

                {form.productType === "digital" && (
                  <div>
                    <Label htmlFor="digitalUrl">Download URL</Label>
                    <Input
                      id="digitalUrl"
                      value={form.digitalFileUrl}
                      onChange={(e) => setForm({ ...form, digitalFileUrl: e.target.value })}
                      placeholder="https://drive.google.com/..."
                    />
                  </div>
                )}

                {form.productType === "digital" && id && <PrivateDigitalAsset key={id} productId={id} />}

                <DraggableImageUpload
                  images={allImages}
                  onChange={setAllImages}
                  maxImages={maxImages}
                  isPro={isPro}
                />

                {/* Video Management */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Product Videos</Label>
                    <span className="text-xs text-muted-foreground">{totalVideos}/{maxVideos}</span>
                  </div>

                  {existingVideos.map((vid) => (
                    <div key={vid.id} className="flex items-center gap-3 rounded-lg bg-muted/50 p-2 mb-2">
                      <video src={vid.video_url} className="h-10 w-16 rounded object-cover" />
                      <span className="flex-1 text-sm text-foreground truncate">Video {vid.display_order + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeExistingVideo(vid.id)}
                        className="rounded-full p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  {uploadVideos.map((vid) => (
                    <div key={vid.id} className="flex items-center gap-3 rounded-lg bg-muted/50 p-2 mb-2">
                      <video src={vid.preview} className="h-10 w-16 rounded object-cover" />
                      <span className="flex-1 text-sm text-foreground truncate">{vid.name}</span>
                      <button
                        type="button"
                        onClick={() => removeNewVideo(vid.id)}
                        className="rounded-full p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  {totalVideos < maxVideos && (
                    <>
                      <input ref={videoInputRef} type="file" accept="video/*" multiple className="hidden" onChange={handleVideoSelect} />
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="w-full rounded-xl border-2 border-dashed border-border/60 bg-muted/30 p-4 flex items-center justify-center gap-2 text-sm text-muted-foreground hover:border-primary/40 hover:bg-primary/5 transition-colors"
                      >
                        <UploadCloud className="h-5 w-5" /> Add Video
                      </button>
                    </>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">Upload product demonstrations or lifestyle clips. Customers can play them in the product gallery.</p>

                {/* Negotiation & Download Settings */}
                <div className="rounded-xl bg-muted/50 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="isNegotiable" className="cursor-pointer">Price is Negotiable</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">Buyers can make a price offer</p>
                    </div>
                    <Switch
                      id="isNegotiable"
                      checked={form.isNegotiable}
                      onCheckedChange={(v) => setForm({ ...form, isNegotiable: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="allowDownload" className={!isPro ? "text-muted-foreground cursor-not-allowed" : "cursor-pointer"}>
                        Allow Media Download {!isPro && <Crown className="inline h-3.5 w-3.5 text-amber-500 ml-1" />}
                      </Label>
                      <p className="text-xs text-muted-foreground mt-0.5">Buyers can save photos and videos</p>
                    </div>
                    <Switch
                      id="allowDownload"
                      checked={isPro ? form.allowMediaDownload : false}
                      onCheckedChange={(v) => isPro ? setForm({ ...form, allowMediaDownload: v }) : setShowUpgrade(true)}
                      disabled={!isPro}
                    />
                  </div>
                </div>

                {/* Related Products */}
                <RelatedProductsPicker
                  storeId={store.id}
                  currentProductId={id}
                  selectedIds={relatedProductIds}
                  onChange={setRelatedProductIds}
                />

                <Button variant="hero" size="lg" className="w-full" disabled={saving || !!savingVariant}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            </div>
          </main>
        </div>
      </div>
      <UpgradeModal open={showUpgrade} onOpenChange={setShowUpgrade} storeId={store?.id || null} />
    </SidebarProvider>
  );
};

export default EditProduct;


