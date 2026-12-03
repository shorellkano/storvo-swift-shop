import {
  useEffect,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/hooks/useStore";
import {
  useSubscription,
  FREE_IMAGE_LIMIT,
  PRO_IMAGE_LIMIT,
  FREE_PRODUCT_LIMIT,
  FREE_VIDEO_LIMIT,
  PRO_VIDEO_LIMIT,
} from "@/hooks/useSubscription";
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
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  ArrowLeft,
  Crown,
  X,
  UploadCloud,
  Plus,
  Minus,
  Palette,
  Ruler,
  Package,
  FileDown,
  BriefcaseBusiness,
} from "lucide-react";
import {
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import PostUploadSuccess from "@/components/dashboard/PostUploadSuccess";
import UpgradeModal from "@/components/dashboard/UpgradeModal";
import RelatedProductsPicker from "@/components/product/RelatedProductsPicker";

const AVAILABLE_SIZES = [
  "XXS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "XXXL",
  "28",
  "30",
  "32",
  "34",
  "36",
  "38",
  "40",
  "42",
  "One Size",
];

interface ColorOption {
  id: string;
  name: string;
  hex: string;
}

interface VariantRow {
  size: string;
  colorId: string;
  colorName: string;
  colorHex: string;
  sku: string;
  priceOverride: string;
  stock: number;
}

interface UploadImage {
  id: string;
  preview: string;
  file?: File;
  colorName?: string;
}

type ProductType =
  | "physical"
  | "digital";

const AddProduct = () => {
  const navigate =
    useNavigate();

  const {
    store,
    role,
  } = useStore();

  const storefrontConfig =
    store?.storefront_config &&
    typeof store.storefront_config ===
      "object"
      ? store.storefront_config
      : {};

  const configuredBusinessModel =
    storefrontConfig.businessModel ||
    storefrontConfig.storefrontType ||
    storefrontConfig.fulfilmentType ||
    storefrontConfig.storefront?.type ||
    storefrontConfig.storefront?.mode ||
    "product";

  const isDigitalStore =
    configuredBusinessModel ===
      "digital" ||
    storefrontConfig.fulfilmentType ===
      "digital";

  const isServiceStore =
    configuredBusinessModel ===
      "service" ||
    storefrontConfig.fulfilmentType ===
      "service";

  const storeProductType: ProductType =
    isDigitalStore
      ? "digital"
      : "physical";

  const pageTitle =
    isDigitalStore
      ? "Add Digital Product"
      : "Add Product";

  const productNamePlaceholder =
    isDigitalStore
      ? "e.g. Social Media Template Pack"
      : "e.g. Luxury Brazilian Wig";

  const descriptionPlaceholder =
    isDigitalStore
      ? "Describe your digital product..."
      : "Describe your product...";

  const [
    loading,
    setLoading,
  ] =
    useState(false);

  const [
    uploadImages,
    setUploadImages,
  ] =
    useState<UploadImage[]>(
      [],
    );

  const [
    uploadVideos,
    setUploadVideos,
  ] =
    useState<
      {
        id: string;
        name: string;
        file: File;
        preview: string;
      }[]
    >([]);

  const [
    createdProduct,
    setCreatedProduct,
  ] =
    useState<any>(null);

  const [
    showUpgrade,
    setShowUpgrade,
  ] =
    useState(false);

  const [
    existingProducts,
    setExistingProducts,
  ] =
    useState<any[]>([]);

  const [
    relatedProductIds,
    setRelatedProductIds,
  ] =
    useState<string[]>([]);

  const videoInputRef =
    useRef<HTMLInputElement>(
      null,
    );

  const imageInputRef =
    useRef<HTMLInputElement>(
      null,
    );

  const [
    hasVariants,
    setHasVariants,
  ] =
    useState(false);

  const [
    selectedSizes,
    setSelectedSizes,
  ] =
    useState<string[]>([]);

  const [
    colors,
    setColors,
  ] =
    useState<
      ColorOption[]
    >([]);

  const [
    newColorName,
    setNewColorName,
  ] =
    useState("");

  const [
    newColorHex,
    setNewColorHex,
  ] =
    useState("#000000");

  const [
    variantRows,
    setVariantRows,
  ] =
    useState<
      VariantRow[]
    >([]);

  const {
    canAddProduct,
    productCount,
    isPro,
    refetch,
  } = useSubscription(
    store?.id || null,
  );

  const [
    form,
    setForm,
  ] = useState({
    name: "",
    price: "",
    description: "",
    productType:
      "physical" as ProductType,
    trackInventory:
      false,
    stockQuantity:
      0,
    digitalFileUrl:
      "",
    isNegotiable:
      false,
    allowMediaDownload:
      false,
  });

  /*
   * ADAPTIVE CORE
   *
   * The seller already told Storvo
   * whether this is a physical or
   * digital business during onboarding.
   *
   * Do not ask them again.
   */
  useEffect(() => {
    if (!store) {
      return;
    }

    setForm(
      (previous) => ({
        ...previous,

        productType:
          storeProductType,

        /*
         * Digital stores never need
         * physical inventory.
         */
        trackInventory:
          storeProductType ===
          "physical"
            ? previous.trackInventory
            : false,

        stockQuantity:
          storeProductType ===
          "physical"
            ? previous.stockQuantity
            : 0,
      }),
    );

    if (
      storeProductType ===
      "digital"
    ) {
      setHasVariants(
        false,
      );

      setSelectedSizes(
        [],
      );

      setColors(
        [],
      );

      setVariantRows(
        [],
      );
    }
  }, [
    store?.id,
    storeProductType,
  ]);

  useEffect(() => {
    if (!store?.id) {
      return;
    }

    supabase
      .from("products")
      .select(
        "*, product_images(*)",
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
      .limit(6)
      .then(
        ({ data }) =>
          setExistingProducts(
            data || [],
          ),
      );
  }, [
    store?.id,
  ]);

  useEffect(() => {
    try {
      if (
        !hasVariants ||
        selectedSizes.length ===
          0 ||
        colors.length === 0
      ) {
        setVariantRows(
          [],
        );

        return;
      }

      const newRows:
        VariantRow[] =
          [];

      for (
        const size of
        selectedSizes
      ) {
        for (
          const color of
          colors
        ) {
          if (
            !size ||
            !color
          ) {
            continue;
          }

          const existing =
            variantRows.find(
              (row) =>
                row.size ===
                  size &&
                row.colorId ===
                  color.id,
            );

          newRows.push({
            size,
            colorId:
              color.id,
            colorName:
              color.name,
            colorHex:
              color.hex,

            sku:
              existing?.sku ||
              `${form.name
                .toUpperCase()
                .replace(
                  /[^A-Z0-9]/g,
                  "-",
                )}-${size}-${color.name
                .substring(
                  0,
                  3,
                )
                .toUpperCase()}`,

            priceOverride:
              existing?.priceOverride ||
              "",

            stock:
              existing?.stock ??
              0,
          });
        }
      }

      setVariantRows(
        newRows,
      );
    } catch (err) {
      console.error(
        "Error generating variants:",
        err,
      );
    }
  }, [
    hasVariants,
    selectedSizes,
    colors,
    form.name,
  ]);

  const maxImages =
    isPro
      ? PRO_IMAGE_LIMIT
      : FREE_IMAGE_LIMIT;

  const maxVideos =
    isPro
      ? PRO_VIDEO_LIMIT
      : FREE_VIDEO_LIMIT;

  const generateSlug = (
    name: string,
  ) =>
    name
      .toLowerCase()
      .replace(
        /[^a-z0-9]+/g,
        "-",
      )
      .replace(
        /(^-|-$)/g,
        "",
      );

  const resetForm =
    () => {
      setForm({
        name: "",
        price: "",
        description:
          "",
        productType:
          storeProductType,
        trackInventory:
          false,
        stockQuantity:
          0,
        digitalFileUrl:
          "",
        isNegotiable:
          false,
        allowMediaDownload:
          false,
      });

      setUploadImages(
        [],
      );

      setUploadVideos(
        [],
      );

      setRelatedProductIds(
        [],
      );

      setCreatedProduct(
        null,
      );

      setHasVariants(
        false,
      );

      setSelectedSizes(
        [],
      );

      setColors(
        [],
      );

      setVariantRows(
        [],
      );

      refetch();
    };

  const handleVideoSelect =
    (
      e: React.ChangeEvent<HTMLInputElement>,
    ) => {
      const files =
        Array.from(
          e.target.files ||
            [],
        );

      const remaining =
        Math.max(0, maxVideos -
        uploadVideos.length);

      const toAdd =
        files.slice(
          0,
          remaining,
        );

      const newVideos =
        toAdd.map(
          (file) => ({
            id:
              `${Date.now()}_${file.name}`,
            name:
              file.name,
            file,
            preview:
              URL.createObjectURL(
                file,
              ),
          }),
        );

      setUploadVideos(
        (previous) => [
          ...previous,
          ...newVideos,
        ],
      );

      e.target.value =
        "";
    };

  const removeVideo = (
    id: string,
  ) =>
    setUploadVideos(
      (previous) =>
        previous.filter(
          (video) =>
            video.id !== id,
        ),
    );

  const handleImageSelect =
    (
      e: React.ChangeEvent<HTMLInputElement>,
    ) => {
      const files =
        Array.from(
          e.target.files ||
            [],
        );

      const remaining =
        maxImages -
        uploadImages.length;

      const toAdd =
        files.slice(
          0,
          remaining,
        );

      const newImages:
        UploadImage[] =
          toAdd.map(
            (file) => ({
              id:
                `${Date.now()}_${file.name}`,
              preview:
                URL.createObjectURL(
                  file,
                ),
              file,
            }),
          );

      setUploadImages(
        (previous) => [
          ...previous,
          ...newImages,
        ],
      );

      if (
        imageInputRef.current
      ) {
        imageInputRef.current.value =
          "";
      }
    };

  const removeImage = (
    id: string,
  ) =>
    setUploadImages(
      (previous) =>
        previous.filter(
          (image) =>
            image.id !== id,
        ),
    );

  const toggleSize = (
    size: string,
  ) =>
    setSelectedSizes(
      (previous) =>
        previous.includes(
          size,
        )
          ? previous.filter(
              (value) =>
                value !== size,
            )
          : [
              ...previous,
              size,
            ],
    );

  const addColor =
    () => {
      try {
        if (
          !newColorName.trim()
        ) {
          toast.error(
            "Please enter a color name",
          );

          return;
        }

        const newColor:
          ColorOption = {
          id:
            Date.now().toString(),

          name:
            newColorName.trim(),

          hex:
            newColorHex,
        };

        setColors(
          (previous) => [
            ...previous,
            newColor,
          ],
        );

        setNewColorName(
          "",
        );

        setNewColorHex(
          "#000000",
        );

        toast.success(
          `Added color: ${newColor.name}`,
        );
      } catch (err) {
        console.error(
          "Error adding color:",
          err,
        );

        toast.error(
          "Failed to add color",
        );
      }
    };

  const removeColor = (
    id: string,
  ) =>
    setColors(
      (previous) =>
        previous.filter(
          (color) =>
            color.id !== id,
        ),
    );

  const updateVariantRow =
    (
      index: number,
      field:
        keyof VariantRow,
      value: any,
    ) =>
      setVariantRows(
        (previous) =>
          previous.map(
            (
              row,
              rowIndex,
            ) =>
              rowIndex ===
              index
                ? {
                    ...row,
                    [field]:
                      value,
                  }
                : row,
          ),
      );

  const handleImageColorChange =
    (
      index: number,
      colorName:
        string,
    ) =>
      setUploadImages(
        (previous) =>
          previous.map(
            (
              image,
              imageIndex,
            ) =>
              imageIndex ===
              index
                ? {
                    ...image,

                    colorName:
                      colorName ===
                      "all"
                        ? undefined
                        : colorName,
                  }
                : image,
          ),
      );

  const handleSubmit =
    async (
      e: React.FormEvent,
    ) => {
      e.preventDefault();

      if (!store) {
        return;
      }

      if (
        isServiceStore
      ) {
        toast.error(
          "This store is configured for services.",
        );

        return;
      }

      if (
        !canAddProduct
      ) {
        setShowUpgrade(
          true,
        );

        return;
      }

      const finalProductType:
        ProductType =
          storeProductType;

      if (
        finalProductType ===
          "physical" &&
        hasVariants
      ) {
        if (
          selectedSizes.length ===
          0
        ) {
          toast.error(
            "Please select at least one size",
          );

          return;
        }

        if (
          colors.length ===
          0
        ) {
          toast.error(
            "Please add at least one color",
          );

          return;
        }
      }

      setLoading(true);

      try {
        const slug =
          generateSlug(
            form.name,
          );

        const {
          data: product,
          error,
        } =
          await supabase
            .from(
              "products",
            )
            .insert({
              store_id:
                store.id,

              name:
                form.name,

              slug,

              price:
                parseFloat(
                  form.price,
                ) ||
                0,

              description:
                form.description,

              /*
               * IMPORTANT:
               * Never trust a manually-selected type.
               * The store model decides this.
               */
              product_type:
                finalProductType,

              track_inventory:
                finalProductType ===
                  "physical"
                  ? hasVariants
                    ? false
                    : form.trackInventory
                  : false,

              stock_quantity:
                finalProductType ===
                  "physical"
                  ? hasVariants
                    ? 0
                    : form.trackInventory
                      ? form.stockQuantity
                      : 0
                  : 0,

              digital_file_url:
                finalProductType ===
                "digital"
                  ? form.digitalFileUrl ||
                    null
                  : null,

              is_negotiable:
                form.isNegotiable,

              allow_media_download:
                isPro
                  ? form.allowMediaDownload
                  : false,

              has_variants:
                finalProductType ===
                  "physical"
                  ? hasVariants
                  : false,

              variant_options:
                finalProductType ===
                  "physical" &&
                hasVariants
                  ? JSON.stringify({
                      sizes:
                        selectedSizes,

                      colors:
                        colors.map(
                          (
                            color,
                          ) => ({
                            name:
                              color.name,

                            hex:
                              color.hex,
                          }),
                        ),
                    })
                  : "[]",
            } as any)
            .select()
            .single();

        if (error) {
          throw error;
        }

        if (
          finalProductType ===
            "physical" &&
          hasVariants &&
          variantRows.length >
            0
        ) {
          const {
            error:
              variantError,
          } =
            await supabase
              .from(
                "product_variants",
              )
              .insert(
                variantRows.map(
                  (variant) => ({
                    product_id:
                      product.id,

                    size:
                      variant.size,

                    color_name:
                      variant.colorName,

                    color_hex:
                      variant.colorHex,

                    sku:
                      variant.sku ||
                      null,

                    price_override:
                      variant.priceOverride
                        ? parseFloat(
                            variant.priceOverride,
                          )
                        : null,

                    stock_quantity:
                      variant.stock,
                  }),
                ),
              );

          if (
            variantError
          ) {
            throw variantError;
          }
        }

        await Promise.all(
          uploadImages.map(
            async (
              image,
              index,
            ) => {
              if (
                !image.file
              ) {
                return;
              }

              const fileExt =
                image.file.name
                  .split(".")
                  .pop();

              const filePath =
                `${store.id}/${product.id}/${index}.${fileExt}`;

              const {
                error:
                  imageUploadError,
              } =
                await supabase.storage
                  .from(
                    "product-images",
                  )
                  .upload(
                    filePath,
                    image.file,
                  );

              if (
                imageUploadError
              ) {
                throw imageUploadError;
              }

              const {
                data: {
                  publicUrl,
                },
              } =
                supabase.storage
                  .from(
                    "product-images",
                  )
                  .getPublicUrl(
                    filePath,
                  );

              const {
                error:
                  imageInsertError,
              } =
                await supabase
                  .from(
                    "product_images",
                  )
                  .insert({
                    product_id:
                      product.id,

                    image_url:
                      publicUrl,

                    display_order:
                      index,

                    color_name:
                      finalProductType ===
                        "physical"
                        ? image.colorName ||
                          null
                        : null,
                  });

              if (
                imageInsertError
              ) {
                throw imageInsertError;
              }
            },
          ),
        );

        await Promise.all(
          uploadVideos.map(
            async (
              video,
              index,
            ) => {
              const fileExt =
                video.file.name
                  .split(".")
                  .pop() ||
                "mp4";

              const filePath =
                `${store.id}/${product.id}/${Date.now()}_${index}.${fileExt}`;

              const {
                error:
                  videoUploadError,
              } =
                await supabase.storage
                  .from(
                    "product-videos",
                  )
                  .upload(
                    filePath,
                    video.file,
                  );

              if (
                videoUploadError
              ) {
                throw videoUploadError;
              }

              const {
                data: {
                  publicUrl,
                },
              } =
                supabase.storage
                  .from(
                    "product-videos",
                  )
                  .getPublicUrl(
                    filePath,
                  );

              const {
                error:
                  videoInsertError,
              } =
                await supabase
                  .from(
                    "product_videos",
                  )
                  .insert({
                    product_id:
                      product.id,

                    store_id:
                      store.id,

                    video_url:
                      publicUrl,

                    display_order:
                      uploadImages.length +
                      index,
                  });

              if (
                videoInsertError
              ) {
                throw videoInsertError;
              }
            },
          ),
        );

        if (
          relatedProductIds.length >
          0
        ) {
          const {
            error:
              relatedError,
          } =
            await supabase
              .from(
                "product_related",
              )
              .insert(
                relatedProductIds.map(
                  (
                    relatedId,
                    index,
                  ) => ({
                    product_id:
                      product.id,

                    related_product_id:
                      relatedId,

                    display_order:
                      index,
                  }),
                ),
              );

          if (
            relatedError
          ) {
            throw relatedError;
          }
        }

        setCreatedProduct({
          id:
            product.id,

          name:
            product.name,

          slug:
            product.slug ||
            slug,

          price:
            parseFloat(
              form.price,
            ) ||
            0,

          imageUrl:
            uploadImages[
              0
            ]?.preview,
        });
      } catch (
        error: any
      ) {
        console.error(
          "Add product error:",
          error,
        );

        toast.error(
          error.message ||
            "Could not add this product.",
        );
      } finally {
        setLoading(
          false,
        );
      }
    };

  if (!store) {
    return null;
  }

  /*
   * SERVICE STORES
   *
   * A service business should never
   * accidentally fall into a product form.
   *
   * Phase 2 will replace this with
   * the dedicated Add Service experience.
   */
  if (isServiceStore) {
    return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <DashboardSidebar
            store={store}
            role={role}
          />

          <div className="flex-1 flex flex-col">
            <header className="h-14 flex items-center border-b border-border/60 bg-card px-4">
              <SidebarTrigger className="mr-4" />

              <h2 className="font-display text-lg font-semibold text-foreground">
                Add Service
              </h2>
            </header>

            <main className="flex-1 bg-background p-6 flex items-center justify-center">
              <div className="max-w-lg text-center">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <BriefcaseBusiness className="h-8 w-8 text-primary" />
                </div>

                <h1 className="font-display text-2xl font-bold text-foreground">
                  This is a service business
                </h1>

                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  Storvo already knows this store sells services, so it will not ask you to create a physical or digital product.
                </p>

                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  The dedicated Add Service experience is the next Adaptive Core module.
                </p>

                <Button
                  className="mt-6"
                  onClick={() =>
                    navigate(
                      "/dashboard",
                    )
                  }
                >
                  Back to Dashboard
                </Button>
              </div>
            </main>
          </div>
        </div>
      </SidebarProvider>
    );
  }

  if (
    createdProduct
  ) {
    return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <DashboardSidebar
            store={store}
            role={role}
          />

          <div className="flex-1 flex flex-col">
            <header className="h-14 flex items-center border-b border-border/60 bg-card px-4">
              <SidebarTrigger className="mr-4" />

              <h2 className="font-display text-lg font-semibold text-foreground">
                {isDigitalStore
                  ? "Digital Product Added"
                  : "Product Added"}
              </h2>
            </header>

            <main className="flex-1 p-6 bg-background flex items-center justify-center">
              <PostUploadSuccess
                productName={
                  createdProduct.name
                }
                productId={
                  createdProduct.id
                }
                productSlug={
                  createdProduct.slug
                }
                productPrice={
                  createdProduct.price
                }
                productImageUrl={
                  createdProduct.imageUrl
                }
                storeSlug={
                  store.slug
                }
                onAddAnother={
                  resetForm
                }
              />
            </main>
          </div>
        </div>
      </SidebarProvider>
    );
  }

  if (
    !canAddProduct
  ) {
    return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <DashboardSidebar
            store={store}
            role={role}
          />

          <div className="flex-1 flex flex-col">
            <header className="h-14 flex items-center border-b border-border/60 bg-card px-4">
              <SidebarTrigger className="mr-4" />

              <h2 className="font-display text-lg font-semibold text-foreground">
                {pageTitle}
              </h2>
            </header>

            <main className="flex-1 p-6 bg-background flex items-center justify-center">
              <div className="mx-auto max-w-md text-center">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-accent">
                  <Crown className="h-8 w-8 text-accent-foreground" />
                </div>

                <h2 className="font-display text-xl font-bold text-foreground">
                  Free plan limit reached
                </h2>

                <p className="mt-2 text-sm text-muted-foreground">
                  You've added{" "}
                  {productCount} of{" "}
                  {FREE_PRODUCT_LIMIT}{" "}
                  products.
                </p>

                <div className="mt-6 space-y-3">
                  <Button
                    variant="hero"
                    size="lg"
                    className="w-full"
                    onClick={() =>
                      setShowUpgrade(
                        true,
                      )
                    }
                  >
                    <Crown className="mr-2 h-4 w-4" />
                    Upgrade to Pro
                  </Button>

                  <Button
                    variant="ghost"
                    onClick={() =>
                      navigate(
                        "/dashboard/products",
                      )
                    }
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Products
                  </Button>
                </div>
              </div>
            </main>
          </div>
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
          reason="limit"
        />
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <DashboardSidebar
          store={store}
          role={role}
        />

        <div className="flex-1 flex flex-col">
          <header className="h-14 flex items-center border-b border-border/60 bg-card px-4">
            <SidebarTrigger className="mr-4" />

            <h2 className="font-display text-lg font-semibold text-foreground">
              {pageTitle}
            </h2>
          </header>

          <main className="flex-1 p-4 sm:p-6 bg-background overflow-y-auto">
            <Button
              variant="ghost"
              onClick={() =>
                navigate(
                  "/dashboard/products",
                )
              }
              className="mb-4"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />

              Back to Products
            </Button>

            <div className="max-w-2xl mx-auto">
              <div className="rounded-2xl border border-border/60 bg-card p-6 sm:p-8 shadow-card">

                {/*
                 * A small contextual header.
                 * No dropdown.
                 * Storvo already knows the type.
                 */}
                <div className="mb-6 flex items-start gap-3 rounded-xl border border-border/60 bg-muted/30 p-4">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    {isDigitalStore ? (
                      <FileDown className="h-5 w-5 text-primary" />
                    ) : (
                      <Package className="h-5 w-5 text-primary" />
                    )}
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {isDigitalStore
                        ? "Digital product"
                        : "Physical product"}
                    </p>

                    <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                      {isDigitalStore
                        ? "Storvo has adapted this form for your digital business."
                        : "Storvo has adapted this form for your physical-product business."}
                    </p>
                  </div>
                </div>

                {!isPro && (
                  <div className="mb-5 flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                    <span className="text-xs text-muted-foreground">
                      {productCount} of{" "}
                      {FREE_PRODUCT_LIMIT}{" "}
                      products used
                      (Free plan)
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setShowUpgrade(
                          true,
                        )
                      }
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Upgrade
                    </button>
                  </div>
                )}

                <form
                  onSubmit={
                    handleSubmit
                  }
                  className="space-y-6"
                >
                  <div>
                    <Label htmlFor="name">
                      Product Name
                    </Label>

                    <Input
                      id="name"
                      value={
                        form.name
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm({
                          ...form,
                          name:
                            event.target
                              .value,
                        })
                      }
                      placeholder={
                        productNamePlaceholder
                      }
                      required
                      maxLength={
                        100
                      }
                    />
                  </div>

                  <div>
                    <Label htmlFor="price">
                      Price (₦)
                    </Label>

                    <Input
                      id="price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        form.price
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm({
                          ...form,
                          price:
                            event.target
                              .value,
                        })
                      }
                      placeholder="0.00"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="description">
                      Description
                    </Label>

                    <Textarea
                      id="description"
                      value={
                        form.description
                      }
                      onChange={(
                        event,
                      ) =>
                        setForm({
                          ...form,
                          description:
                            event.target
                              .value,
                        })
                      }
                      placeholder={
                        descriptionPlaceholder
                      }
                      rows={4}
                    />
                  </div>

                  {/*
                   * PRODUCT TYPE SELECTOR REMOVED.
                   *
                   * Digital store = digital.
                   * Physical store = physical.
                   *
                   * Storvo remembers.
                   */}

                  {storeProductType ===
                    "physical" && (
                    <>
                      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <Label className="text-base font-semibold flex items-center gap-2">
                              <Ruler className="h-4 w-4 text-primary" />
                              Use Size & Color Variants
                            </Label>

                            <p className="text-xs text-muted-foreground mt-1">
                              Enable for fashion items such as clothing, shoes or wigs that need sizes and colours.
                            </p>
                          </div>

                          <Switch
                            checked={
                              hasVariants
                            }
                            onCheckedChange={
                              setHasVariants
                            }
                          />
                        </div>
                      </div>

                      {hasVariants && (
                        <div className="space-y-6 rounded-xl border border-primary/20 bg-primary/5 p-5">
                          <div>
                            <Label className="flex items-center gap-2 mb-3">
                              <Ruler className="h-4 w-4" />
                              Available Sizes
                            </Label>

                            <div className="flex flex-wrap gap-2">
                              {AVAILABLE_SIZES.map(
                                (
                                  size,
                                ) => (
                                  <Badge
                                    key={
                                      size
                                    }
                                    variant={
                                      selectedSizes.includes(
                                        size,
                                      )
                                        ? "default"
                                        : "outline"
                                    }
                                    className={`cursor-pointer px-3 py-1.5 text-sm ${
                                      selectedSizes.includes(
                                        size,
                                      )
                                        ? "bg-primary hover:bg-primary/90"
                                        : "hover:border-primary/50 hover:text-primary"
                                    }`}
                                    onClick={() =>
                                      toggleSize(
                                        size,
                                      )
                                    }
                                  >
                                    {
                                      size
                                    }
                                  </Badge>
                                ),
                              )}
                            </div>
                          </div>

                          <div>
                            <Label className="flex items-center gap-2 mb-3">
                              <Palette className="h-4 w-4" />
                              Colors
                            </Label>

                            {colors.length >
                              0 && (
                              <div className="flex flex-wrap gap-2 mb-3">
                                {colors.map(
                                  (
                                    color,
                                  ) => (
                                    <div
                                      key={
                                        color.id
                                      }
                                      className="flex items-center gap-2 rounded-full border border-border bg-card pl-1 pr-3 py-1"
                                    >
                                      <div
                                        className="h-6 w-6 rounded-full border border-border/50 shadow-sm"
                                        style={{
                                          backgroundColor:
                                            color.hex,
                                        }}
                                        title={`Hex: ${color.hex}`}
                                      />

                                      <span className="text-sm font-medium text-foreground">
                                        {
                                          color.name
                                        }
                                      </span>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          removeColor(
                                            color.id,
                                          )
                                        }
                                        className="ml-1 rounded-full p-0.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                      >
                                        <X className="h-3 w-3" />
                                      </button>
                                    </div>
                                  ),
                                )}
                              </div>
                            )}

                            <div className="flex gap-2 items-end bg-muted/30 p-3 rounded-xl border border-border/50">
                              <div className="flex-1">
                                <Label className="text-xs text-muted-foreground mb-1.5 block">
                                  Color Name
                                </Label>

                                <Input
                                  placeholder="e.g. Navy Blue"
                                  value={
                                    newColorName
                                  }
                                  onChange={(
                                    event,
                                  ) =>
                                    setNewColorName(
                                      event
                                        .target
                                        .value,
                                    )
                                  }
                                  onKeyDown={(
                                    event,
                                  ) => {
                                    if (
                                      event.key ===
                                      "Enter"
                                    ) {
                                      event.preventDefault();

                                      addColor();
                                    }
                                  }}
                                  className="h-9"
                                />
                              </div>

                              <div className="flex flex-col items-center gap-1">
                                <Label className="text-xs text-muted-foreground">
                                  Pick
                                </Label>

                                <div className="relative h-9 w-14 overflow-hidden rounded-lg border border-border bg-white shadow-sm">
                                  <input
                                    type="color"
                                    value={
                                      newColorHex
                                    }
                                    onChange={(
                                      event,
                                    ) =>
                                      setNewColorHex(
                                        event
                                          .target
                                          .value,
                                      )
                                    }
                                    className="absolute -top-2 -left-2 h-16 w-20 cursor-pointer opacity-0"
                                  />

                                  <div
                                    className="h-full w-full pointer-events-none"
                                    style={{
                                      backgroundColor:
                                        newColorHex,
                                    }}
                                  />
                                </div>
                              </div>

                              <Button
                                type="button"
                                size="sm"
                                onClick={
                                  addColor
                                }
                                disabled={
                                  !newColorName.trim()
                                }
                                className="h-9 px-4"
                              >
                                <Plus className="h-4 w-4 mr-1" />
                                Add
                              </Button>
                            </div>
                          </div>

                          {variantRows.length >
                            0 && (
                            <div>
                              <Label className="mb-3 block">
                                Variant Inventory & Pricing
                              </Label>

                              <div className="overflow-x-auto rounded-lg border border-border">
                                <table className="w-full text-sm">
                                  <thead className="bg-muted/50">
                                    <tr>
                                      <th className="text-left px-3 py-2 font-medium">
                                        Size
                                      </th>

                                      <th className="text-left px-3 py-2 font-medium">
                                        Color
                                      </th>

                                      <th className="text-left px-3 py-2 font-medium">
                                        SKU
                                      </th>

                                      <th className="text-left px-3 py-2 font-medium">
                                        Price Override (₦)
                                      </th>

                                      <th className="text-left px-3 py-2 font-medium">
                                        Stock
                                      </th>
                                    </tr>
                                  </thead>

                                  <tbody>
                                    {variantRows.map(
                                      (
                                        row,
                                        index,
                                      ) => (
                                        <tr
                                          key={`${row.size}-${row.colorId}`}
                                          className="border-t border-border/50"
                                        >
                                          <td className="px-3 py-2">
                                            <Badge variant="secondary">
                                              {
                                                row.size
                                              }
                                            </Badge>
                                          </td>

                                          <td className="px-3 py-2">
                                            <div className="flex items-center gap-2">
                                              <div
                                                className="h-4 w-4 rounded-full border border-border/50"
                                                style={{
                                                  backgroundColor:
                                                    row.colorHex,
                                                }}
                                              />

                                              {
                                                row.colorName
                                              }
                                            </div>
                                          </td>

                                          <td className="px-3 py-2">
                                            <Input
                                              value={
                                                row.sku
                                              }
                                              onChange={(
                                                event,
                                              ) =>
                                                updateVariantRow(
                                                  index,
                                                  "sku",
                                                  event
                                                    .target
                                                    .value,
                                                )
                                              }
                                              className="h-8 text-xs"
                                              placeholder="Auto"
                                            />
                                          </td>

                                          <td className="px-3 py-2">
                                            <Input
                                              type="number"
                                              value={
                                                row.priceOverride
                                              }
                                              onChange={(
                                                event,
                                              ) =>
                                                updateVariantRow(
                                                  index,
                                                  "priceOverride",
                                                  event
                                                    .target
                                                    .value,
                                                )
                                              }
                                              className="h-8 text-xs"
                                              placeholder="Base"
                                              min="0"
                                            />
                                          </td>

                                          <td className="px-3 py-2">
                                            <div className="flex items-center gap-1">
                                              <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                className="h-7 w-7"
                                                onClick={() =>
                                                  updateVariantRow(
                                                    index,
                                                    "stock",
                                                    Math.max(
                                                      0,
                                                      row.stock -
                                                        1,
                                                    ),
                                                  )
                                                }
                                              >
                                                <Minus className="h-3 w-3" />
                                              </Button>

                                              <span className="w-8 text-center text-sm">
                                                {
                                                  row.stock
                                                }
                                              </span>

                                              <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                className="h-7 w-7"
                                                onClick={() =>
                                                  updateVariantRow(
                                                    index,
                                                    "stock",
                                                    row.stock +
                                                      1,
                                                  )
                                                }
                                              >
                                                <Plus className="h-3 w-3" />
                                              </Button>
                                            </div>
                                          </td>
                                        </tr>
                                      ),
                                    )}
                                  </tbody>
                                </table>
                              </div>

                              <p className="text-xs text-muted-foreground mt-2">
                                Total variants:{" "}
                                {
                                  variantRows.length
                                }{" "}
                                | Total stock:{" "}
                                {variantRows.reduce(
                                  (
                                    sum,
                                    variant,
                                  ) =>
                                    sum +
                                    variant.stock,
                                  0,
                                )}
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {!hasVariants && (
                        <div className="space-y-4 rounded-xl bg-muted/50 p-4">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="trackInventory">
                              Track Inventory
                            </Label>

                            <Switch
                              id="trackInventory"
                              checked={
                                form.trackInventory
                              }
                              onCheckedChange={(
                                value,
                              ) =>
                                setForm({
                                  ...form,
                                  trackInventory:
                                    value,
                                })
                              }
                            />
                          </div>

                          {form.trackInventory && (
                            <div>
                              <Label htmlFor="stock">
                                Stock Quantity
                              </Label>

                              <Input
                                id="stock"
                                type="number"
                                min="0"
                                value={
                                  form.stockQuantity
                                }
                                onChange={(
                                  event,
                                ) =>
                                  setForm({
                                    ...form,

                                    stockQuantity:
                                      parseInt(
                                        event
                                          .target
                                          .value,
                                      ) ||
                                      0,
                                  })
                                }
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {storeProductType ===
                    "digital" && (
                    <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                      <Label htmlFor="digitalUrl">
                        Download URL
                      </Label>

                      <p className="mb-2 mt-1 text-xs text-muted-foreground">
                        Add the secure link customers should receive for this digital product.
                      </p>

                      <Input
                        id="digitalUrl"
                        value={
                          form.digitalFileUrl
                        }
                        onChange={(
                          event,
                        ) =>
                          setForm({
                            ...form,

                            digitalFileUrl:
                              event
                                .target
                                .value,
                          })
                        }
                        placeholder="https://drive.google.com/..."
                      />
                    </div>
                  )}

                  <div>
                    <Label>
                      Product Images
                    </Label>

                    <p className="text-xs text-muted-foreground mb-2">
                      {
                        uploadImages.length
                      }
                      /{maxImages}{" "}
                      {!isPro
                        ? "(3 images on Free plan)"
                        : ""}
                    </p>

                    {uploadImages.length >
                      0 && (
                      <div className="space-y-3 mb-3">
                        {uploadImages.map(
                          (
                            image,
                            index,
                          ) => (
                            <div
                              key={
                                image.id
                              }
                              className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border/60"
                            >
                              <img
                                src={
                                  image.preview
                                }
                                alt=""
                                className="h-16 w-16 rounded object-cover bg-white"
                              />

                              <div className="flex-1">
                                {storeProductType ===
                                  "physical" &&
                                hasVariants &&
                                colors.length >
                                  0 ? (
                                  <>
                                    <Label className="text-xs text-muted-foreground mb-1 block">
                                      Image{" "}
                                      {index +
                                        1}{" "}
                                      - Assign to Color
                                    </Label>

                                    <Select
                                      value={
                                        image.colorName ||
                                        "all"
                                      }
                                      onValueChange={(
                                        colorName,
                                      ) =>
                                        handleImageColorChange(
                                          index,
                                          colorName,
                                        )
                                      }
                                    >
                                      <SelectTrigger className="h-9 text-sm">
                                        <SelectValue placeholder="Select color variant..." />
                                      </SelectTrigger>

                                      <SelectContent>
                                        <SelectItem value="all">
                                          All colors
                                        </SelectItem>

                                        {colors.map(
                                          (
                                            color,
                                          ) => (
                                            <SelectItem
                                              key={
                                                color.id
                                              }
                                              value={
                                                color.name
                                              }
                                            >
                                              <div className="flex items-center gap-2">
                                                <div
                                                  className="h-4 w-4 rounded-full border border-border"
                                                  style={{
                                                    backgroundColor:
                                                      color.hex,
                                                  }}
                                                />

                                                {
                                                  color.name
                                                }
                                              </div>
                                            </SelectItem>
                                          ),
                                        )}
                                      </SelectContent>
                                    </Select>
                                  </>
                                ) : (
                                  <p className="text-xs text-muted-foreground">
                                    Image{" "}
                                    {index +
                                      1}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  removeImage(
                                    image.id,
                                  )
                                }
                                className="rounded-full p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          ),
                        )}
                      </div>
                    )}

                    {uploadImages.length <
                      maxImages && (
                      <>
                        <input
                          ref={
                            imageInputRef
                          }
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={
                            handleImageSelect
                          }
                        />

                        <button
                          type="button"
                          onClick={() =>
                            imageInputRef.current?.click()
                          }
                          className="w-full rounded-xl border-2 border-dashed border-border/60 bg-muted/30 p-8 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground hover:border-primary/40 hover:bg-primary/5 transition-colors"
                        >
                          <UploadCloud className="h-8 w-8" />
                          <span>
                            Click to upload images
                          </span>
                        </button>
                      </>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label>
                        Product Videos
                      </Label>

                      <span className="text-xs text-muted-foreground">
                        {
                          uploadVideos.length
                        }
                        /{maxVideos}
                      </span>
                    </div>
                    <p className="mb-3 text-xs text-muted-foreground">Show customers your product in motion. Upload a video alongside your photos.</p>

                    {uploadVideos.length >
                      0 && (
                      <div className="space-y-2 mb-3">
                        {uploadVideos.map(
                          (
                            video,
                          ) => (
                            <div
                              key={
                                video.id
                              }
                              className="flex items-center gap-3 rounded-lg bg-muted/50 p-2"
                            >
                              <video
                                src={
                                  video.preview
                                }
                                className="h-10 w-16 rounded object-cover"
                              />

                              <span className="flex-1 text-sm text-foreground truncate">
                                {
                                  video.name
                                }
                              </span>

                              <button
                                type="button"
                                onClick={() =>
                                  removeVideo(
                                    video.id,
                                  )
                                }
                                className="rounded-full p-1 text-muted-foreground hover:text-destructive"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          ),
                        )}
                      </div>
                    )}

                    {uploadVideos.length <
                      maxVideos && (
                      <>
                        <input
                          ref={
                            videoInputRef
                          }
                          type="file"
                          accept="video/*"
                          multiple
                          className="hidden"
                          onChange={
                            handleVideoSelect
                          }
                        />

                        <button
                          type="button"
                          onClick={() =>
                            videoInputRef.current?.click()
                          }
                          className="w-full rounded-xl border-2 border-dashed border-border/60 bg-muted/30 p-4 flex items-center justify-center gap-2 text-sm text-muted-foreground hover:border-primary/40 hover:bg-primary/5 transition-colors"
                        >
                          <UploadCloud className="h-5 w-5" />
                          Add Video
                        </button>
                      </>
                    )}
                  </div>

                  <div className="rounded-xl bg-muted/50 p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="isNegotiable">
                          Price is Negotiable
                        </Label>

                        <p className="text-xs text-muted-foreground mt-0.5">
                          Buyers can make a price offer
                        </p>
                      </div>

                      <Switch
                        id="isNegotiable"
                        checked={
                          form.isNegotiable
                        }
                        onCheckedChange={(
                          value,
                        ) =>
                          setForm({
                            ...form,
                            isNegotiable:
                              value,
                          })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <Label
                          htmlFor="allowDownload"
                          className={
                            !isPro
                              ? "text-muted-foreground cursor-not-allowed"
                              : "cursor-pointer"
                          }
                        >
                          Allow Media Download{" "}
                          {!isPro && (
                            <Crown className="inline h-3.5 w-3.5 text-amber-500 ml-1" />
                          )}
                        </Label>

                        <p className="text-xs text-muted-foreground mt-0.5">
                          Buyers can save your photos/videos
                        </p>
                      </div>

                      <Switch
                        id="allowDownload"
                        checked={
                          isPro
                            ? form.allowMediaDownload
                            : false
                        }
                        onCheckedChange={(
                          value,
                        ) =>
                          isPro
                            ? setForm({
                                ...form,

                                allowMediaDownload:
                                  value,
                              })
                            : setShowUpgrade(
                                true,
                              )
                        }
                        disabled={
                          !isPro
                        }
                      />
                    </div>
                  </div>

                  <RelatedProductsPicker
                    storeId={
                      store.id
                    }
                    selectedIds={
                      relatedProductIds
                    }
                    onChange={
                      setRelatedProductIds
                    }
                  />

                  <Button
                    variant="hero"
                    size="lg"
                    className="w-full"
                    disabled={
                      loading
                    }
                  >
                    {loading
                      ? isDigitalStore
                        ? "Adding digital product..."
                        : "Adding product..."
                      : pageTitle}
                  </Button>
                </form>
              </div>
            </div>
          </main>
        </div>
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
        reason="limit"
      />
    </SidebarProvider>
  );
};

export default AddProduct;
