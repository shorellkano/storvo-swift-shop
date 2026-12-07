# Storvo QuickLaunch — V2.6C catalogue MVP

This release imports editable CSV previews directly into existing product and service catalogues as inactive drafts. It does not publish anything, change payment settings, or import images/files. It does not scrape WhatsApp/Instagram.

## Install
1. Extract into the root of storvo-swift-shop-recovered. Only four frontend files, an additive migration, a test and this guide are included. No payment or domain file is replaced.
2. Verify the new migration exists, paste its contents into Supabase SQL Editor and run once. Then run npm run build. Start npm run dev after the build passes.
3. Open Products for a Pro product store or Services for a Pro service store as its owner. The QuickLaunch card displays Import CSV.

## Test with safe unpublished data
Open Import CSV and paste:

```csv
name,description,price
QuickLaunch Test Draft A,Unpublished test product,1000
QuickLaunch Test Draft B,Unpublished test product,2000
```

Preview, review, then import once. Check that two inactive items appear on Products and that they do not appear on the public shop. Do not activate. Remove only the two known test drafts using existing catalogue deletion controls after verification.

For a Pro service store:

```csv
name,description,price,pricing_type
QuickLaunch Test Consultation,Unpublished test service,,quote
QuickLaunch Test Booking,Unpublished test service,25000,from
```

Review and confirm inactivity. In each case, names must be unique within the store. A duplicate or invalid row rejects the entire transaction; if the connection fails, inspect the catalogue before retrying.

## Operational workflow
Prepare the merchant's CSV from the supplied catalogue and business details. Give the merchant the CSV and original images; the owner reviews/imports, and uses the existing editors to attach original images, assign collections, specify stock/variants or service details, then publish. The owner does not share credentials with support. Digital drafts must remain unpublished until private delivery has been implemented.

examples/oiza-catalogue-review.csv is a review-only transcription of the supplied Oiza Cocktails screenshot: 14 priced entries, with the two Kiwi Delight entries distinguished by drink type. Picture Review is not a sellable item; use its original photo in the gallery if approved. Confirm every name and price with the merchant. Do not import this example into Wigs by Layla or any unrelated business.

Limit: 20 product rows or 10 services per batch, active unexpired Pro and authenticated owner only. The server validates size, store, subscription, catalogue type, name, duplicate names and NGN prices. Products count against the existing 500-item Pro limit. Product and service inserts execute atomically. There is no automatic profile import, media import or collection assignment in this first release.

Local parser tests: node --experimental-strip-types --test tests/quicklaunch-csv.test.mjs (Node 22.6+).

Do not commit the temporary V2.6A bank test function call alongside these changes.
