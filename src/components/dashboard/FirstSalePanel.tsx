import {
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";

import { toast } from "sonner";

import {
  Copy,
  Check,
  MessageCircle,
  Instagram,
  Facebook,
  Share2,
  Download,
  MousePointerClick,
  ShoppingCart,
  Wallet,
  Sparkles,
  ChevronDown,
  ChevronUp,
  FileDown,
  Package,
} from "lucide-react";

const db = supabase as any;

interface FirstSalePanelProps {
  store: any;
}

type BusinessModel =
  | "physical"
  | "digital"
  | "service";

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

const formatNGN = (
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

const hexToRgb = (
  hex: string,
) => {
  const safeHex =
    hex.startsWith("#")
      ? hex
      : "#6366F1";

  const r =
    parseInt(
      safeHex.slice(1, 3),
      16,
    ) || 99;

  const g =
    parseInt(
      safeHex.slice(3, 5),
      16,
    ) || 102;

  const b =
    parseInt(
      safeHex.slice(5, 7),
      16,
    ) || 241;

  return {
    r,
    g,
    b,
  };
};

const darkenHex = (
  hex: string,
  amount = 0.4,
) => {
  const {
    r,
    g,
    b,
  } = hexToRgb(hex);

  return `rgb(${Math.round(
    r * (1 - amount),
  )}, ${Math.round(
    g * (1 - amount),
  )}, ${Math.round(
    b * (1 - amount),
  )})`;
};

const FirstSalePanel = ({
  store,
}: FirstSalePanelProps) => {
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
   * Services will receive their own
   * Enquiry Activation panel once
   * the Services + Enquiries module
   * is built.
   *
   * Do not show ecommerce language
   * to service businesses.
   */
  if (isService) {
    return null;
  }

  const itemLabel =
    isDigital
      ? "digital product"
      : "product";

  const itemLabelTitle =
    isDigital
      ? "Digital Product"
      : "Product";

  const ItemIcon =
    isDigital
      ? FileDown
      : Package;

  const CHECKLIST_ITEMS = [
    {
      id: "whatsapp",
      label:
        `Share your ${itemLabel} on WhatsApp`,
    },
    {
      id: "instagram_bio",
      label:
        "Add your Storvo link to your Instagram bio",
    },
    {
      id: "send_10",
      label:
        `Send your ${itemLabel} link to 10 potential customers`,
    },
    {
      id: "story_post",
      label:
        `Post your ${itemLabel} on your Instagram or TikTok story`,
    },
  ];

  const [
    firstProduct,
    setFirstProduct,
  ] =
    useState<any>(
      null,
    );

  const [
    totalOrders,
    setTotalOrders,
  ] =
    useState(0);

  const [
    totalSales,
    setTotalSales,
  ] =
    useState(0);

  const [
    totalRevenue,
    setTotalRevenue,
  ] =
    useState(0);

  const [
    totalClicks,
    setTotalClicks,
  ] =
    useState(0);

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    visible,
    setVisible,
  ] =
    useState(false);

  const [
    collapsed,
    setCollapsed,
  ] =
    useState(false);

  const [
    showCelebration,
    setShowCelebration,
  ] =
    useState(false);

  const prevSalesRef =
    useRef<
      number | null
    >(null);

  const [
    copied,
    setCopied,
  ] =
    useState(false);

  const checklistKey =
    `storvo_firstsale_checklist_${store?.id}`;

  const [
    checklist,
    setChecklist,
  ] =
    useState<
      Record<
        string,
        boolean
      >
    >(() => {
      if (
        typeof window ===
        "undefined"
      ) {
        return {};
      }

      try {
        return JSON.parse(
          localStorage.getItem(
            checklistKey,
          ) || "{}",
        );
      } catch {
        return {};
      }
    });

  const celebrationKey =
    `storvo_firstsale_celebrated_${store?.id}`;

  const productUrl =
    firstProduct
      ? `${window.location.origin}/store/${store.slug}?product=${firstProduct.slug}`
      : `${window.location.origin}/store/${store.slug}`;

  useEffect(() => {
    if (
      !store?.id
    ) {
      return;
    }

    loadData();

    const interval =
      window.setInterval(
        loadData,
        30000,
      );

    return () =>
      window.clearInterval(
        interval,
      );
  }, [
    store?.id,
  ]);

  const loadData =
    async () => {
      if (
        !store?.id
      ) {
        return;
      }

      try {
        const [
          productsRes,
          ordersRes,
          paymentsRes,
          viewsRes,
        ] =
          await Promise.all([
            supabase
              .from(
                "products",
              )
              .select(
                "id, name, slug, price, product_type, product_images(*)",
              )
              .eq(
                "store_id",
                store.id,
              )
              .eq(
                "is_active",
                true,
              )
              .order(
                "created_at",
                {
                  ascending:
                    true,
                },
              )
              .limit(1),

            supabase
              .from(
                "orders",
              )
              .select(
                "id",
                {
                  count:
                    "exact",
                  head:
                    true,
                },
              )
              .eq(
                "store_id",
                store.id,
              ),

            supabase
              .from(
                "payments",
              )
              .select(
                "amount",
              )
              .eq(
                "store_id",
                store.id,
              )
              .eq(
                "status",
                "success",
              ),

            db
              .from(
                "product_views",
              )
              .select(
                "id",
                {
                  count:
                    "exact",
                  head:
                    true,
                },
              )
              .eq(
                "store_id",
                store.id,
              ),
          ]);

        const product =
          productsRes.data?.[
            0
          ] ||
          null;

        const orderCount =
          ordersRes.count ||
          0;

        const successfulSalesCount =
          paymentsRes.data?.length ||
          0;

        const revenue =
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

        const clicks =
          viewsRes.count ||
          0;

        setFirstProduct(
          product,
        );

        setTotalOrders(
          orderCount,
        );

        setTotalSales(
          successfulSalesCount,
        );

        setTotalRevenue(
          revenue,
        );

        setTotalClicks(
          clicks,
        );

        setVisible(
          Boolean(
            product,
          ),
        );

        if (
          prevSalesRef.current !==
            null &&
          prevSalesRef.current ===
            0 &&
          successfulSalesCount >
            0
        ) {
          const alreadySeen =
            localStorage.getItem(
              celebrationKey,
            );

          if (
            !alreadySeen
          ) {
            setShowCelebration(
              true,
            );

            localStorage.setItem(
              celebrationKey,
              "1",
            );
          }
        }

        if (
          prevSalesRef.current ===
            null &&
          successfulSalesCount >
            0
        ) {
          const alreadySeen =
            localStorage.getItem(
              celebrationKey,
            );

          if (
            !alreadySeen
          ) {
            setShowCelebration(
              true,
            );

            localStorage.setItem(
              celebrationKey,
              "1",
            );
          }
        }

        prevSalesRef.current =
          successfulSalesCount;
      } catch (error) {
        console.error(
          "Could not load first-sale panel:",
          error,
        );
      } finally {
        setLoading(
          false,
        );
      }
    };

  const saveChecklist = (
    updated:
      Record<
        string,
        boolean
      >,
  ) => {
    setChecklist(
      updated,
    );

    localStorage.setItem(
      checklistKey,
      JSON.stringify(
        updated,
      ),
    );
  };

  const toggleCheck = (
    id: string,
  ) => {
    const updated = {
      ...checklist,
      [id]:
        !checklist[
          id
        ],
    };

    saveChecklist(
      updated,
    );
  };

  const autoCheck = (
    id: string,
  ) => {
    if (
      checklist[
        id
      ]
    ) {
      return;
    }

    const updated = {
      ...checklist,
      [id]: true,
    };

    saveChecklist(
      updated,
    );
  };

  const handleCopyLink =
    async () => {
      try {
        await navigator.clipboard.writeText(
          productUrl,
        );

        setCopied(
          true,
        );

        window.setTimeout(
          () =>
            setCopied(
              false,
            ),
          2000,
        );

        toast.success(
          "Link copied!",
        );

        autoCheck(
          "send_10",
        );
      } catch {
        toast.error(
          "Could not copy the link.",
        );
      }
    };

  const handleShareWhatsApp =
    () => {
      const text =
        `Check out ${firstProduct?.name || store.name} from ${store.name} - ${productUrl}`;

      window.open(
        `https://wa.me/?text=${encodeURIComponent(
          text,
        )}`,
        "_blank",
        "noopener,noreferrer",
      );

      autoCheck(
        "whatsapp",
      );
    };

  const handleShareFacebook =
    () => {
      window.open(
        `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
          productUrl,
        )}`,
        "_blank",
        "noopener,noreferrer",
      );
    };

  const handleShareSnapchat =
    () => {
      window.open(
        `https://www.snapchat.com/scan?attachmentUrl=${encodeURIComponent(
          productUrl,
        )}`,
        "_blank",
        "noopener,noreferrer",
      );
    };

  const handleShareInstagram =
    async () => {
      try {
        await navigator.clipboard.writeText(
          productUrl,
        );

        toast.success(
          "Link copied - paste it in your Instagram bio or story!",
        );

        autoCheck(
          "instagram_bio",
        );

        autoCheck(
          "story_post",
        );
      } catch {
        toast.error(
          "Could not copy the link.",
        );
      }
    };

  const handleDownloadStatusImage =
    () => {
      if (
        !firstProduct ||
        !store
      ) {
        return;
      }

      const canvas =
        document.createElement(
          "canvas",
        );

      canvas.width =
        1080;

      canvas.height =
        1350;

      const ctx =
        canvas.getContext(
          "2d",
        );

      if (!ctx) {
        return;
      }

      const brandColor =
        store.brand_color ||
        "#6366F1";

      const darkColor =
        darkenHex(
          brandColor,
          0.35,
        );

      const gradient =
        ctx.createLinearGradient(
          0,
          0,
          0,
          canvas.height,
        );

      gradient.addColorStop(
        0,
        brandColor,
      );

      gradient.addColorStop(
        1,
        darkColor,
      );

      ctx.fillStyle =
        gradient;

      ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height,
      );

      ctx.fillStyle =
        "rgba(0,0,0,0.25)";

      ctx.fillRect(
        0,
        canvas.height *
          0.5,
        canvas.width,
        canvas.height *
          0.5,
      );

      ctx.fillStyle =
        "rgba(255,255,255,0.8)";

      ctx.font =
        "bold 52px system-ui, sans-serif";

      ctx.textAlign =
        "center";

      ctx.fillText(
        store.name.toUpperCase(),
        540,
        760,
      );

      ctx.strokeStyle =
        "rgba(255,255,255,0.4)";

      ctx.lineWidth =
        2;

      ctx.beginPath();

      ctx.moveTo(
        200,
        800,
      );

      ctx.lineTo(
        880,
        800,
      );

      ctx.stroke();

      ctx.fillStyle =
        "#FFFFFF";

      ctx.font =
        "bold 72px system-ui, sans-serif";

      const name =
        firstProduct.name;

      const maxWidth =
        900;

      const words =
        name.split(
          " ",
        );

      let line =
        "";

      let y =
        900;

      for (
        const word of
        words
      ) {
        const test =
          line
            ? `${line} ${word}`
            : word;

        if (
          ctx.measureText(
            test,
          ).width >
            maxWidth &&
          line
        ) {
          ctx.fillText(
            line,
            540,
            y,
          );

          line =
            word;

          y +=
            90;
        } else {
          line =
            test;
        }
      }

      ctx.fillText(
        line,
        540,
        y,
      );

      ctx.fillStyle =
        "rgba(255,255,255,0.95)";

      ctx.font =
        "bold 60px system-ui, sans-serif";

      ctx.fillText(
        formatNGN(
          Number(
            firstProduct.price ||
              0,
          ),
        ),
        540,
        y + 100,
      );

      ctx.fillStyle =
        "rgba(255,255,255,0.15)";

      ctx.beginPath();

      ctx.roundRect(
        80,
        1230,
        920,
        80,
        40,
      );

      ctx.fill();

      ctx.fillStyle =
        "rgba(255,255,255,0.9)";

      ctx.font =
        "36px system-ui, sans-serif";

      const shortUrl =
        productUrl
          .replace(
            "https://",
            "",
          )
          .replace(
            "http://",
            "",
          );

      ctx.fillText(
        shortUrl,
        540,
        1280,
      );

      ctx.fillStyle =
        "rgba(255,255,255,0.2)";

      ctx.beginPath();

      ctx.roundRect(
        40,
        40,
        220,
        60,
        30,
      );

      ctx.fill();

      ctx.fillStyle =
        "rgba(255,255,255,0.9)";

      ctx.font =
        "bold 28px system-ui, sans-serif";

      ctx.fillText(
        "storvo.co",
        150,
        80,
      );

      const link =
        document.createElement(
          "a",
        );

      link.download =
        `${store.slug}-${firstProduct.slug}-promo.png`;

      link.href =
        canvas.toDataURL(
          "image/png",
        );

      link.click();

      toast.success(
        "Promo image downloaded!",
      );

      autoCheck(
        "story_post",
      );
    };

  const checkedCount =
    CHECKLIST_ITEMS.filter(
      (
        item,
      ) =>
        checklist[
          item.id
        ],
    ).length;

  if (
    loading ||
    !visible
  ) {
    return null;
  }

  const hasFirstSale =
    totalSales >
    0;

  return (
    <>
      <div className="mb-6 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-background to-background">
        <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>

            <div>
              {hasFirstSale ? (
                <>
                  <p className="text-sm font-semibold text-foreground">
                    Your business is gaining momentum.
                  </p>

                  <p className="text-xs text-muted-foreground">
                    Keep sharing your {itemLabel}s to grow your sales.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-foreground">
                    Your store is live - now let's get your first sale.
                  </p>

                  <p className="text-xs text-muted-foreground">
                    Share your {itemLabel} to reach your first customer.
                  </p>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setCollapsed(
                !collapsed,
              )
            }
            className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            {collapsed ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
          </button>
        </div>

        {!collapsed && (
          <div className="space-y-6 p-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-card p-4 text-center">
                <MousePointerClick className="mx-auto mb-1 h-5 w-5 text-muted-foreground" />

                <p className="text-2xl font-bold text-foreground">
                  {totalClicks}
                </p>

                <p className="text-xs text-muted-foreground">
                  {itemLabelTitle} Views
                </p>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 text-center">
                <ShoppingCart className="mx-auto mb-1 h-5 w-5 text-muted-foreground" />

                <p className="text-2xl font-bold text-foreground">
                  {totalOrders}
                </p>

                <p className="text-xs text-muted-foreground">
                  Orders
                </p>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 text-center">
                <Wallet className="mx-auto mb-1 h-5 w-5 text-muted-foreground" />

                <p className="text-2xl font-bold text-foreground">
                  {formatNGN(
                    totalRevenue,
                  )}
                </p>

                <p className="text-xs text-muted-foreground">
                  Revenue
                </p>
              </div>
            </div>

            {firstProduct && (
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <ItemIcon className="h-4 w-4 text-primary" />

                  <p className="text-sm font-semibold text-foreground">
                    Share{" "}
                    <span className="font-normal text-muted-foreground">
                      {firstProduct.name}
                    </span>
                  </p>
                </div>

                <div className="mb-3 flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2">
                  <code className="flex-1 truncate text-xs text-muted-foreground">
                    {productUrl
                      .replace(
                        "https://",
                        "",
                      )
                      .replace(
                        "http://",
                        "",
                      )}
                  </code>

                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 shrink-0 px-2"
                    onClick={
                      handleCopyLink
                    }
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    className="bg-green-600 text-white hover:bg-green-700"
                    onClick={
                      handleShareWhatsApp
                    }
                  >
                    <MessageCircle className="mr-1.5 h-3.5 w-3.5" />
                    WhatsApp
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={
                      handleShareInstagram
                    }
                  >
                    <Instagram className="mr-1.5 h-3.5 w-3.5" />
                    Instagram
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={
                      handleShareFacebook
                    }
                  >
                    <Facebook className="mr-1.5 h-3.5 w-3.5" />
                    Facebook
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={
                      handleShareSnapchat
                    }
                  >
                    <Share2 className="mr-1.5 h-3.5 w-3.5" />
                    Snapchat
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={
                      handleDownloadStatusImage
                    }
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Download Promo Image
                  </Button>
                </div>
              </div>
            )}

            {!hasFirstSale && (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">
                    First Sale Checklist
                  </p>

                  <Badge
                    variant="secondary"
                    className="text-xs"
                  >
                    {checkedCount}/
                    {CHECKLIST_ITEMS.length} done
                  </Badge>
                </div>

                <div className="space-y-2">
                  {CHECKLIST_ITEMS.map(
                    (
                      item,
                    ) => {
                      const done =
                        Boolean(
                          checklist[
                            item.id
                          ],
                        );

                      return (
                        <button
                          type="button"
                          key={
                            item.id
                          }
                          onClick={() =>
                            toggleCheck(
                              item.id,
                            )
                          }
                          className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                            done
                              ? "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/20"
                              : "border-border bg-card hover:border-primary/40 hover:bg-primary/5"
                          }`}
                        >
                          <div
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                              done
                                ? "border-green-500 bg-green-500"
                                : "border-muted-foreground/40"
                            }`}
                          >
                            {done && (
                              <Check className="h-3 w-3 text-white" />
                            )}
                          </div>

                          <span
                            className={
                              done
                                ? "text-green-700 line-through dark:text-green-400"
                                : "text-foreground"
                            }
                          >
                            {item.label}
                          </span>
                        </button>
                      );
                    },
                  )}
                </div>

                {checkedCount ===
                  CHECKLIST_ITEMS.length && (
                  <p className="mt-3 text-center text-xs font-medium text-primary">
                    Great work - you've completed the actions Storvo recommends for reaching your first customers.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <Dialog
        open={
          showCelebration
        }
        onOpenChange={
          setShowCelebration
        }
      >
        <DialogContent className="border-0 bg-gradient-to-br from-primary/10 to-background text-center sm:max-w-sm">
          <div className="flex flex-col items-center py-6">
            <div className="mb-4 text-6xl">
              🎉
            </div>

            <h2 className="mb-2 text-2xl font-bold text-foreground">
              Congratulations!
            </h2>

            <p className="mb-1 text-lg font-semibold text-primary">
              You just made your first sale on Storvo.
            </p>

            <p className="mb-6 text-sm text-muted-foreground">
              This is just the beginning. Keep sharing your {itemLabel}s and growing your business.
            </p>

            <div className="flex w-full flex-col gap-3">
              <Button
                onClick={() => {
                  setShowCelebration(
                    false,
                  );

                  handleShareWhatsApp();
                }}
                className="bg-green-600 text-white hover:bg-green-700"
              >
                <MessageCircle className="mr-2 h-4 w-4" />

                Share the news on WhatsApp
              </Button>

              <Button
                variant="outline"
                onClick={() =>
                  setShowCelebration(
                    false,
                  )
                }
              >
                View Dashboard
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default FirstSalePanel;