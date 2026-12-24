CREATE TABLE IF NOT EXISTS public.payment_methods
(
    id serial NOT NULL,
    name character varying COLLATE pg_catalog."default" NOT NULL,
    wallet_id integer,
    workspace_id integer NOT NULL,
    kind character varying COLLATE pg_catalog."default" DEFAULT 'immediate',
    closing_day integer,
    due_day integer,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT payment_methods_pkey PRIMARY KEY (id)
);

CREATE UNIQUE INDEX IF NOT EXISTS payment_methods_wallet_kind_active
ON public.payment_methods (workspace_id, wallet_id, kind)
WHERE deleted_at IS NULL
AND kind IN ('immediate', 'invoice')
AND wallet_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS payment_methods_investment_active
ON public.payment_methods (workspace_id)
WHERE deleted_at IS NULL
AND kind = 'investment';

