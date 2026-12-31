ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS month_start date;
ALTER TABLE public.incomes ADD COLUMN IF NOT EXISTS month_start date;
