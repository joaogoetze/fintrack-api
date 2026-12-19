import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

type ZodShape = Record<string, z.ZodTypeAny>;

function jsonResult(data: unknown) {
    return {
        content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    };
}

function errorResult(err: unknown) {
    const message = err instanceof Error ? err.message : "Erro interno";
    return {
        content: [{ type: "text" as const, text: message }],
        isError: true as const,
    };
}

export function registerTool<TShape extends ZodShape>(
    server: McpServer,
    name: string,
    description: string,
    inputSchema: TShape,
    handler: (args: z.infer<z.ZodObject<TShape>>) => Promise<unknown>
): void {
    if (!description.trim()) {
        throw new Error(`Tool ${name} precisa de description`);
    }
    server.tool(
        name,
        description,
        inputSchema,
        (async (args: z.infer<z.ZodObject<TShape>>) => {
            try {
                return jsonResult(await handler(args));
            } catch (err) {
                return errorResult(err);
            }
        }) as never
    );
}

export function registerToolNoArgs(
    server: McpServer,
    name: string,
    description: string,
    handler: () => Promise<unknown>
): void {
    if (!description.trim()) {
        throw new Error(`Tool ${name} precisa de description`);
    }
    server.tool(name, description, async () => {
        try {
            return jsonResult(await handler());
        } catch (err) {
            return errorResult(err);
        }
    });
}

export const monthField = z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Mês inválido, use yyyy-MM")
    .describe("Mês no formato yyyy-MM, ex. 2026-11");

export const dateField = z
    .string()
    .date()
    .describe("Data no formato yyyy-MM-dd, ex. 2026-11-20");

export const memberIdFilterField = z
    .number()
    .int()
    .positive()
    .optional()
    .describe("Filiação no espaço (Membro). Se omitido, lista o espaço todo. Com filtro, lançamento ou carteira sem membro some.");
