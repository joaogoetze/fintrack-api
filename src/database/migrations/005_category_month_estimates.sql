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

INSERT INTO public.category_month_estimates (category_id, workspace_id, month, amount)
SELECT c.id, c.workspace_id, m.month, c.estimated_amount
FROM public.categories c
JOIN LATERAL (
    SELECT generate_series(
        LEAST(
            (date_trunc('month', now()) - INTERVAL '12 months')::date,
            COALESCE(
                (
                    SELECT date_trunc('month', MIN(COALESCE(e.due_date, e.date, e.created_at::date)))::date
                    FROM public.expenses e
                    WHERE e.workspace_id = c.workspace_id
                    AND e.deleted_at IS NULL
                ),
                date_trunc('month', now())::date
            )
        ),
        date_trunc('month', now())::date,
        INTERVAL '1 month'
    )::date AS month
) m ON true
WHERE c.deleted_at IS NULL
AND c.estimated_amount IS NOT NULL
ON CONFLICT (category_id, month) DO NOTHING;
