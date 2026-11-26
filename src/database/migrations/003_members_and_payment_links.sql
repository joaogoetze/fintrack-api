ALTER TABLE public.wallets ADD COLUMN IF NOT EXISTS member_id integer;

ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS member_id integer;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS payment_method_id integer;

ALTER TABLE public.incomes ADD COLUMN IF NOT EXISTS member_id integer;
ALTER TABLE public.incomes ADD COLUMN IF NOT EXISTS payment_method_id integer;

ALTER TABLE public.recurring_transactions ADD COLUMN IF NOT EXISTS member_id integer;
ALTER TABLE public.recurring_transactions ADD COLUMN IF NOT EXISTS payment_method_id integer;
