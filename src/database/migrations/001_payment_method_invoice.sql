CREATE TABLE IF NOT EXISTS public.payment_methods
(
    id serial NOT NULL,
    name character varying COLLATE pg_catalog."default" NOT NULL,
    wallet_id integer NOT NULL,
    workspace_id integer NOT NULL,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT payment_methods_pkey PRIMARY KEY (id)
);

ALTER TABLE public.payment_methods ADD COLUMN IF NOT EXISTS kind character varying DEFAULT 'immediate';
ALTER TABLE public.payment_methods ADD COLUMN IF NOT EXISTS closing_day integer;
ALTER TABLE public.payment_methods ADD COLUMN IF NOT EXISTS due_day integer;

UPDATE public.payment_methods SET kind = 'immediate' WHERE kind IS NULL;

ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS purchased_at date;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS installment_group_id integer;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS installment_index integer;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS installment_count integer;
