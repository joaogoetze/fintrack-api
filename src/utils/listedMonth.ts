import { formatDateOnly } from "./dates";

const MONTH_KEY = /^\d{4}-\d{2}$/;

function monthStartFromKey(month?: string | null): string | null {
    if (!month || !MONTH_KEY.test(month)) return null;
    return `${month}-01`;
}

export function listedMonthStart(
    dueDate?: string | null,
    date?: string | null,
    month?: string | null,
    existingMonthStart?: string | Date | null,
): string | null {
    if (dueDate || date) return formatDateOnly(existingMonthStart);
    return monthStartFromKey(month) ?? formatDateOnly(existingMonthStart);
}

export function preservedMonthStart(
    dueDate?: string | Date | null,
    date?: string | Date | null,
    monthStart?: string | Date | null,
    createdAt?: string | Date | null,
): string | null {
    const existing = formatDateOnly(monthStart);
    if (existing) return existing;
    const listed = formatDateOnly(dueDate) || formatDateOnly(date) || formatDateOnly(createdAt);
    if (!listed) return null;
    return `${listed.slice(0, 7)}-01`;
}
