ALTER TABLE public.recurring_transactions ADD COLUMN IF NOT EXISTS wallet_id integer;

UPDATE public.incomes i
SET wallet_id = pm.wallet_id
FROM public.payment_methods pm
WHERE i.payment_method_id = pm.id
  AND i.wallet_id IS NULL
  AND pm.wallet_id IS NOT NULL;

UPDATE public.recurring_transactions rt
SET wallet_id = pm.wallet_id
FROM public.payment_methods pm
WHERE rt.type = 'income'
  AND rt.payment_method_id = pm.id
  AND rt.wallet_id IS NULL
  AND pm.wallet_id IS NOT NULL;
