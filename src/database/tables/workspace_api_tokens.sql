CREATE TABLE IF NOT EXISTS public.workspace_api_tokens
(
    id serial NOT NULL,
    workspace_id integer NOT NULL,
    user_id integer NOT NULL,
    name character varying COLLATE pg_catalog."default" NOT NULL,
    token_prefix character varying COLLATE pg_catalog."default" NOT NULL,
    token_hash character varying COLLATE pg_catalog."default" NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    last_used_at timestamp with time zone,
    revoked_at timestamp with time zone,
    CONSTRAINT workspace_api_tokens_pkey PRIMARY KEY (id)
);

CREATE UNIQUE INDEX IF NOT EXISTS workspace_api_tokens_hash_key
    ON public.workspace_api_tokens (token_hash);
