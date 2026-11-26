ALTER TABLE public.transfers ADD COLUMN IF NOT EXISTS expense_id integer;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS destination_wallet_id integer;
