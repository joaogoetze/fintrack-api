CREATE TABLE IF NOT EXISTS public.payment_methods
(
    id serial NOT NULL,
    name character varying COLLATE pg_catalog."default" NOT NULL,
    wallet_id integer NOT NULL,
    workspace_id integer NOT NULL,
    kind character varying COLLATE pg_catalog."default" DEFAULT 'immediate',
    closing_day integer,
    due_day integer,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT payment_methods_pkey PRIMARY KEY (id)
);
