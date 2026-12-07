# Storvo V2.6B — assisted custom domains

Three frontend files and one additive database migration. No Paystack or checkout changes. The new registry is separate from the unfinished legacy domain implementation.

## Install

1. On the existing feature/storvo-launch-v2-6 branch, check git status. Keep the V2.6A payment-test files uncommitted; this package does not overwrite them.
2. In Supabase SQL Editor, run the read-only preflight:

   ```sql
   SELECT domain, status FROM public.custom_domains ORDER BY created_at DESC;
   ```

   If any records exist, pause and review migration of those records. Do not run the migration yet. This release does not trust legacy verification flags.
3. If no records exist, copy the src and supabase directories into the repository, preserving all other files. Run the new migration once in SQL Editor.
4. Run npm run build, then run npm run dev if it is not running already. Open the Pro test store Settings, locate Custom domain, and check the new card. Use a domain you own and explicitly intend to test. Never use an unrelated business's domain.
5. Commit only this migration and the three frontend files. Deployment to production requires a separate review. A real custom-domain test requires the routing change deployed to the Vercel project first.

## Assisted connection workflow

1. Merchant enters a hostname on the Pro dashboard. One pending or active domain per store. They keep their Storvo URL.
2. Merchant adds the TXT record shown in the dashboard, using the full record name as the guide (DNS providers may require a relative name). No registrar passwords are needed.
3. Operator checks the request in SQL Editor:

   ```sql
   SELECT d.id, d.store_id, s.name, d.domain, d.status, d.ownership_token
   FROM public.storvo_domain_requests d JOIN public.stores s ON s.id=d.store_id
   WHERE d.status='pending';
   ```

4. Check TXT with PowerShell: Resolve-DnsName -Type TXT _storvo-verification.YOUR-DOMAIN -Server 8.8.8.8. Compare the exact returned value with the token in the request. If it does not match, do not activate.
5. In the correct Storvo Vercel project, add the exact hostname under Settings > Domains. Use the DNS records displayed by that project (A for apex or CNAME for subdomain, plus any extra verification records required). Do not change MX or other unrelated records. Never force-reassign a domain. If the merchant has a website already, agree a cutover time or use a new subdomain.
6. Wait for Vercel to confirm DNS configuration and HTTPS. Only after verifying both ownership and Vercel setup, activate the exact pending row:

   ```sql
   UPDATE public.storvo_domain_requests
   SET status='active', activated_at=now()
   WHERE id='REQUEST-UUID'
     AND store_id='STORE-UUID'
     AND domain='EXACT-HOSTNAME'
     AND ownership_token='VERIFIED-TXT-UUID'
     AND status='pending'
   RETURNING domain,status;
   ```

7. Check the custom root URL in a private window, a product/service page, manual checkout or enquiry, and the original Storvo URL. Confirm unrelated hosts show the unavailable page and no dashboard opens through the custom hostname. Test disconnect on a domain intended for testing only.
8. If owner disconnects, routing becomes unavailable on the next resolver read. Operator should detach the hostname from Vercel and coordinate removal of its routing DNS records. Keep the registry record until verified detachment. Release the reservation only with an explicit operator review.

## Important

- This is assisted activation, not automated DNS provisioning. Do not label domains as connected before the checks above are complete.
- The public resolver returns only the slug for an activated domain with an active, unexpired Pro subscription and active store.
- Old custom_domains client writes are revoked. Its old verify-domain endpoint does not activate the new registry; retire that endpoint after confirming no legacy consumers remain.
- Vercel Hobby is non-commercial and limited to 50 custom domains per project. Before commercial launch, upgrade to an appropriate commercial hosting plan or choose an appropriate alternative. See https://vercel.com/docs/plans/hobby and https://vercel.com/docs/domains/set-up-custom-domain.
- No production changes were made in preparing this package. End-to-end build and database checks must be performed in the actual repo/project.
