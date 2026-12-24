-- Imediato e Fatura são flags da carteira (um de cada, ativos).
-- Investimento é único por espaço e não tem carteira.
-- Nome interno gerado (tipo · carteira); unique só em kind ativo.

UPDATE public.payment_methods AS pm
SET deleted_at = now()
WHERE pm.deleted_at IS NULL
AND pm.kind IN ('immediate', 'invoice')
AND pm.wallet_id IS NOT NULL
AND pm.id NOT IN (
    SELECT DISTINCT ON (workspace_id, wallet_id, kind) id
    FROM public.payment_methods
    WHERE deleted_at IS NULL
    AND kind IN ('immediate', 'invoice')
    AND wallet_id IS NOT NULL
    ORDER BY workspace_id, wallet_id, kind, id
);

UPDATE public.payment_methods AS pm
SET deleted_at = now()
WHERE pm.deleted_at IS NULL
AND pm.kind = 'investment'
AND pm.id NOT IN (
    SELECT DISTINCT ON (workspace_id) id
    FROM public.payment_methods
    WHERE deleted_at IS NULL
    AND kind = 'investment'
    ORDER BY workspace_id, id
);

UPDATE public.payment_methods
SET deleted_at = NULL
WHERE kind = 'investment'
AND deleted_at IS NOT NULL
AND workspace_id IN (
    SELECT w.id
    FROM public.workspaces w
    WHERE NOT EXISTS (
        SELECT 1
        FROM public.payment_methods pm
        WHERE pm.workspace_id = w.id
        AND pm.kind = 'investment'
        AND pm.deleted_at IS NULL
    )
)
AND id IN (
    SELECT DISTINCT ON (workspace_id) id
    FROM public.payment_methods
    WHERE kind = 'investment'
    AND deleted_at IS NOT NULL
    ORDER BY workspace_id, deleted_at DESC, id
);

INSERT INTO public.payment_methods (name, wallet_id, workspace_id, kind)
SELECT 'Investimento', NULL, w.id, 'investment'
FROM public.workspaces w
WHERE NOT EXISTS (
    SELECT 1
    FROM public.payment_methods pm
    WHERE pm.workspace_id = w.id
    AND pm.kind = 'investment'
    AND pm.deleted_at IS NULL
);

UPDATE public.payment_methods
SET name = 'Investimento'
WHERE kind = 'investment';

UPDATE public.payment_methods AS pm
SET name = CASE
    WHEN pm.kind = 'invoice' THEN left('Fatura · ' || COALESCE(w.name, 'Carteira'), 80)
    ELSE left('Imediato · ' || COALESCE(w.name, 'Carteira'), 80)
END
FROM public.wallets w
WHERE w.id = pm.wallet_id
AND pm.kind IN ('immediate', 'invoice');

CREATE UNIQUE INDEX IF NOT EXISTS payment_methods_wallet_kind_active
ON public.payment_methods (workspace_id, wallet_id, kind)
WHERE deleted_at IS NULL
AND kind IN ('immediate', 'invoice')
AND wallet_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS payment_methods_investment_active
ON public.payment_methods (workspace_id)
WHERE deleted_at IS NULL
AND kind = 'investment';
