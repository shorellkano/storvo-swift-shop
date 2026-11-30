-- Storvo Services + Enquiries
-- Adaptive Core Phase 2

-- =========================================================
-- SERVICES
-- =========================================================

CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  store_id uuid NOT NULL
    REFERENCES public.stores(id)
    ON DELETE CASCADE,

  name text NOT NULL,

  slug text NOT NULL,

  short_description text,

  description text,

  pricing_type text NOT NULL DEFAULT 'quote'
    CHECK (
      pricing_type IN (
        'fixed',
        'from',
        'quote'
      )
    ),

  price numeric,

  service_area text,

  duration_minutes integer,

  cta_type text NOT NULL DEFAULT 'enquire'
    CHECK (
      cta_type IN (
        'enquire',
        'quote',
        'consultation',
        'whatsapp'
      )
    ),

  is_featured boolean NOT NULL DEFAULT false,

  is_active boolean NOT NULL DEFAULT true,

  display_order integer NOT NULL DEFAULT 0,

  created_at timestamptz NOT NULL DEFAULT now(),

  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE (store_id, slug)
);

ALTER TABLE public.services
ENABLE ROW LEVEL SECURITY;


-- Public storefronts can read active services.
CREATE POLICY "services_public_read"
ON public.services
FOR SELECT
USING (
  is_active = true
  OR
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
);


-- Store owner can create services.
CREATE POLICY "services_owner_insert"
ON public.services
FOR INSERT
WITH CHECK (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
);


-- Store owner can edit services.
CREATE POLICY "services_owner_update"
ON public.services
FOR UPDATE
USING (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
)
WITH CHECK (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
);


-- Store owner can delete services.
CREATE POLICY "services_owner_delete"
ON public.services
FOR DELETE
USING (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
);


-- =========================================================
-- SERVICE IMAGES
-- =========================================================

CREATE TABLE IF NOT EXISTS public.service_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  service_id uuid NOT NULL
    REFERENCES public.services(id)
    ON DELETE CASCADE,

  store_id uuid NOT NULL
    REFERENCES public.stores(id)
    ON DELETE CASCADE,

  image_url text NOT NULL,

  display_order integer NOT NULL DEFAULT 0,

  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.service_images
ENABLE ROW LEVEL SECURITY;


CREATE POLICY "service_images_public_read"
ON public.service_images
FOR SELECT
USING (true);


CREATE POLICY "service_images_owner_insert"
ON public.service_images
FOR INSERT
WITH CHECK (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
  AND
  service_id IN (
    SELECT id
    FROM public.services
    WHERE store_id IN (
      SELECT id
      FROM public.stores
      WHERE user_id = auth.uid()
    )
  )
);


CREATE POLICY "service_images_owner_update"
ON public.service_images
FOR UPDATE
USING (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
)
WITH CHECK (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
);


CREATE POLICY "service_images_owner_delete"
ON public.service_images
FOR DELETE
USING (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
);


-- =========================================================
-- SERVICE ENQUIRIES
-- =========================================================

CREATE TABLE IF NOT EXISTS public.service_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  store_id uuid NOT NULL
    REFERENCES public.stores(id)
    ON DELETE CASCADE,

  service_id uuid
    REFERENCES public.services(id)
    ON DELETE SET NULL,

  client_name text NOT NULL,

  client_phone text NOT NULL,

  client_email text,

  message text,

  preferred_date date,

  preferred_time text,

  source text NOT NULL DEFAULT 'storefront',

  status text NOT NULL DEFAULT 'new'
    CHECK (
      status IN (
        'new',
        'contacted',
        'quoted',
        'won',
        'closed'
      )
    ),

  quote_amount numeric,

  seller_note text,

  created_at timestamptz NOT NULL DEFAULT now(),

  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.service_enquiries
ENABLE ROW LEVEL SECURITY;


-- Public visitors may submit an enquiry,
-- but service/store relationship must be valid.
CREATE POLICY "service_enquiries_public_insert"
ON public.service_enquiries
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.stores
    WHERE id = service_enquiries.store_id
  )
  AND
  (
    service_enquiries.service_id IS NULL
    OR
    EXISTS (
      SELECT 1
      FROM public.services
      WHERE
        services.id = service_enquiries.service_id
        AND services.store_id = service_enquiries.store_id
        AND services.is_active = true
    )
  )
);


-- Only the store owner may view enquiries.
CREATE POLICY "service_enquiries_owner_select"
ON public.service_enquiries
FOR SELECT
USING (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
);


-- Only the store owner may update enquiry status,
-- quote information, notes, etc.
CREATE POLICY "service_enquiries_owner_update"
ON public.service_enquiries
FOR UPDATE
USING (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
)
WITH CHECK (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
);


CREATE POLICY "service_enquiries_owner_delete"
ON public.service_enquiries
FOR DELETE
USING (
  store_id IN (
    SELECT id
    FROM public.stores
    WHERE user_id = auth.uid()
  )
);


-- =========================================================
-- INDEXES
-- =========================================================

CREATE INDEX IF NOT EXISTS idx_services_store_id
ON public.services(store_id);

CREATE INDEX IF NOT EXISTS idx_services_store_active
ON public.services(store_id, is_active);

CREATE INDEX IF NOT EXISTS idx_services_store_featured
ON public.services(store_id, is_featured);

CREATE INDEX IF NOT EXISTS idx_services_display_order
ON public.services(store_id, display_order);

CREATE INDEX IF NOT EXISTS idx_service_images_service_id
ON public.service_images(service_id);

CREATE INDEX IF NOT EXISTS idx_service_images_store_id
ON public.service_images(store_id);

CREATE INDEX IF NOT EXISTS idx_service_enquiries_store_id
ON public.service_enquiries(store_id);

CREATE INDEX IF NOT EXISTS idx_service_enquiries_service_id
ON public.service_enquiries(service_id);

CREATE INDEX IF NOT EXISTS idx_service_enquiries_status
ON public.service_enquiries(store_id, status);

CREATE INDEX IF NOT EXISTS idx_service_enquiries_created_at
ON public.service_enquiries(store_id, created_at DESC);


-- =========================================================
-- SERVICE IMAGE STORAGE
-- =========================================================

INSERT INTO storage.buckets (
  id,
  name,
  public
)
VALUES (
  'service-images',
  'service-images',
  true
)
ON CONFLICT DO NOTHING;


CREATE POLICY "service_images_storage_public_read"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'service-images'
);


-- Files must use:
-- {store_id}/{service_id}/{filename}
--
-- Only the owner of that store may upload.
CREATE POLICY "service_images_storage_upload"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'service-images'
  AND
  auth.uid() IS NOT NULL
  AND
  EXISTS (
    SELECT 1
    FROM public.stores
    WHERE
      stores.id::text = split_part(storage.objects.name, '/', 1)
      AND stores.user_id = auth.uid()
  )
);


CREATE POLICY "service_images_storage_update"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'service-images'
  AND
  EXISTS (
    SELECT 1
    FROM public.stores
    WHERE
      stores.id::text = split_part(storage.objects.name, '/', 1)
      AND stores.user_id = auth.uid()
  )
);


CREATE POLICY "service_images_storage_delete"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'service-images'
  AND
  EXISTS (
    SELECT 1
    FROM public.stores
    WHERE
      stores.id::text = split_part(storage.objects.name, '/', 1)
      AND stores.user_id = auth.uid()
  )
);