CREATE TABLE IF NOT EXISTS public.expenses
(
    id serial NOT NULL,
    name character varying COLLATE pg_catalog."default",
    amount numeric(12,2),
    date date,
    wallet_id integer,
    recurring_transaction_id integer,
    due_date date,
    paid boolean DEFAULT true,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    workspace_id integer,
    category_id integer,
    member_id integer,
    payment_method_id integer,
    purchased_at date,
    installment_group_id integer,
    installment_index integer,
    installment_count integer,
    destination_wallet_id integer,
    month_start date,
    CONSTRAINT expenses_pkey PRIMARY KEY (id)
);

ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS member_id integer;
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS payment_method_id integer;