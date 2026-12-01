CREATE TABLE IF NOT EXISTS public.category_month_estimates
(
    id serial NOT NULL,
    category_id integer NOT NULL,
    workspace_id integer NOT NULL,
    month date NOT NULL,
    amount numeric(12,2),
    CONSTRAINT category_month_estimates_pkey PRIMARY KEY (id),
    CONSTRAINT category_month_estimates_category_month_key UNIQUE (category_id, month)
);
