export type PaymentMethodKind = "immediate" | "invoice" | "investment";

export function paymentMethodKindLabel(kind: PaymentMethodKind | null | undefined): string {
    if (kind === "invoice") return "Fatura";
    if (kind === "investment") return "Investimento";
    return "Imediato";
}

export function derivedPaymentMethodName(
    kind: PaymentMethodKind,
    walletName?: string | null,
): string {
    if (kind === "investment") return "Investimento";
    const type = paymentMethodKindLabel(kind);
    const prefix = `${type} · `;
    const wallet = (walletName?.trim() || "").slice(0, Math.max(0, 80 - prefix.length));
    return wallet ? `${prefix}${wallet}` : type;
}
