CREATE TABLE IF NOT EXISTS public.incomes
(
    id serial NOT NULL,
    name character varying COLLATE pg_catalog."default",
    amount numeric(12,2),
    date date,
    wallet_id integer,
    recurring_transaction_id integer,
    due_date date,
    paid boolean DEFAULT true,
    projected boolean NOT NULL DEFAULT false,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    workspace_id integer,
    member_id integer,
    payment_method_id integer,
    month_start date,
    CONSTRAINT incomes_pkey PRIMARY KEY (id)
);

ALTER TABLE public.incomes ADD COLUMN IF NOT EXISTS member_id integer;
ALTER TABLE public.incomes ADD COLUMN IF NOT EXISTS payment_method_id integer;
ALTER TABLE public.incomes ADD COLUMN IF NOT EXISTS projected boolean NOT NULL DEFAULT false;