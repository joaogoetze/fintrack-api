import { endOfMonth, parse } from "date-fns";

/** Dia pedido no mês; se o mês for mais curto, usa o último dia (como a recorrente). */
export function clampDayInMonth(month: string, day: number): string {
    const target = parse(month, "yyyy-MM", new Date());
    const lastDay = endOfMonth(target).getDate();
    const clamped = Math.min(day, lastDay);
    return `${month}-${String(clamped).padStart(2, "0")}`;
}

/**
 * Vencimento da fatura a partir da data da compra (yyyy-MM-dd).
 * Compra no dia do fechamento ou antes entra no ciclo corrente;
 * depois do fechamento, no próximo. Parcela k usa cycleOffset = k - 1.
 */
export function invoiceDueDate(
    purchasedAt: string,
    closingDay: number,
    dueDay: number,
    cycleOffset = 0,
): string {
    const [yearStr, monthStr, dayStr] = purchasedAt.slice(0, 10).split("-");
    let year = Number(yearStr);
    let month = Number(monthStr);
    const day = Number(dayStr);

    if (day > closingDay) {
        month += 1;
    }
    if (dueDay < closingDay) {
        month += 1;
    }
    month += cycleOffset;

    while (month > 12) {
        month -= 12;
        year += 1;
    }

    const mm = String(month).padStart(2, "0");
    return clampDayInMonth(`${year}-${mm}`, dueDay);
}

export function installmentBaseName(name: string): string {
    return name.replace(/\s*\(\d+\/\d+\)$/, "").trim();
}

export function installmentLabel(base: string, index: number, count: number): string {
    if (count <= 1) return base;
    return `${base} (${index}/${count})`;
}
