-- Tracks the additive migration already applied in the Supabase SQL editor.
BEGIN;
ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS option_values jsonb;
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL;
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS variant_snapshot jsonb;
COMMIT;
