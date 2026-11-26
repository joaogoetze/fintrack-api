CREATE TABLE IF NOT EXISTS public.wallets
(
    id serial NOT NULL,
    name character varying COLLATE pg_catalog."default",
    balance numeric(12,2),
    deleted_at timestamp with time zone,
    workspace_id integer,
    member_id integer,
    CONSTRAINT wallets_pkey PRIMARY KEY (id)
);

ALTER TABLE public.wallets ADD COLUMN IF NOT EXISTS member_id integer;