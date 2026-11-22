import { createHash, randomBytes } from "crypto";

const TOKEN_PREFIX = "ftk_";
export const TOKEN_DISPLAY_PREFIX_LENGTH = 12;

export function generateApiToken(): string {
    return TOKEN_PREFIX + randomBytes(32).toString("base64url");
}

export function hashApiToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

export function apiTokenDisplayPrefix(token: string): string {
    return token.slice(0, TOKEN_DISPLAY_PREFIX_LENGTH);
}
