# V2.7C — Atomic order finalisation

This update adds a transactional database rehearsal using the already-verified V2.7B cart payment. It also stages a disabled physical-product live finalizer. No existing order, payment, customer, subscription, inventory, Edge Function or webhook is changed. The live gate is empty, live intent creation is unavailable, and live finalizer execution is revoked from the API roles. Do not enable live payments or grant live execution.

## Install

1. Extract this package in the repository root.
2. Run the migration in SQL Editor.
3. Run npm run build and npm run dev. No Edge Function deployment needed.
4. Open http://localhost:5000/dashboard/cart-payment-test as the Wigs by Layla owner.
5. Refresh test status. It should still say verified. Click Finalize verified test order, then Repeat finalisation check. Both actions must return the same test order ID. No new Paystack payment is needed.

## Read-only verification

```sql
SELECT o.id AS test_order_id,o.status,o.total,
       p.mode,p.status AS payment_status,p.amount_kobo,
       (SELECT count(*) FROM public.storvo_test_finalized_items i WHERE i.order_id=o.id) AS items
FROM public.storvo_test_finalized_orders o
JOIN public.storvo_test_finalized_payments p ON p.order_id=o.id
WHERE o.store_id='4e21f336-61e1-4baa-98ac-46800fb6956b';
```

Expect one row, paid, 553500 NGN, test, success, 55350000 kobo and one item. Compare the same ID after a repeat. No real order or stock update occurs.

```sql
SELECT i.quantity,i.stock_before,i.stock_after,v.stock_quantity AS current_real_stock
FROM public.storvo_test_finalized_items i
JOIN public.storvo_test_finalized_orders o ON o.id=i.order_id
LEFT JOIN public.product_variants v ON v.id=i.variant_id
WHERE o.store_id='4e21f336-61e1-4baa-98ac-46800fb6956b';
```

The shadow movement should be 500 to 499; real stock is unaffected by this procedure.

## Staged live path (not activated)

The live finalizer locks the intent and current product/variant rows, compares the expected payment fields, creates the customer, order, items and payment in one transaction, and marks inventory applied only once. If current stock cannot be fulfilled after a verified payment, the subtransaction rolls back all order and inventory writes and marks the intent for reconciliation. This is not a pre-payment stock reservation. Refund and reconciliation handling, signed webhook verification, live initializer, access grants, customer callback and production activation must be reviewed and implemented before the live path can run. Digital and service processing remain separate future integrations. The actual PostgreSQL runtime has not been executed in the package-building environment; the migration and owner test above are the first runtime validation.
