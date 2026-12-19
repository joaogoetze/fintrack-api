ALTER TABLE public.incomes ADD COLUMN IF NOT EXISTS projected boolean NOT NULL DEFAULT false;
UPDATE public.incomes SET projected = true WHERE due_date IS NOT NULL;
