import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { registerTool, registerToolNoArgs } from "../registerTool";
import { categoryService } from "../services";

const estimatedAmountField = z
    .number()
    .nullable()
    .optional()
    .describe("Estimativa mensal (teto) desta categoria. Não lança despesa e não mexe em carteira. null remove a estimativa.");

export function registerCategoryTools(server: McpServer): void {
    registerToolNoArgs(
        server,
        "list_categories",
        "Lista categorias do espaço (classificam despesa) e a estimativa mensal opcional (estimatedAmount = teto). Gasto do mês vs teto está em get_month_summary (categoryEstimates).",
        async () => {
            const { workspaceId } = getMcpContext();
            return categoryService.getCategories(workspaceId);
        }
    );

    registerTool(
        server,
        "create_category",
        "Cria uma categoria. estimatedAmount é a estimativa mensal (teto), não uma despesa. Nunca use create_expense para 'reservar' ou planejar teto. Sem margem: teto = estimativa.",
        {
            name: z.string().min(1).describe("Nome da categoria, ex. Alimentação"),
            estimatedAmount: estimatedAmountField,
        },
        async ({ name, estimatedAmount }) => {
            const { workspaceId } = getMcpContext();
            return categoryService.createCategory({ name, workspaceId, estimatedAmount });
        }
    );

    registerTool(
        server,
        "update_category",
        "Altera nome e/ou estimativa mensal da categoria. Mudar o teto não cria nem altera lançamentos. Para lançar gasto use create_expense com categoryId.",
        {
            id: z.number().int().positive().describe("ID da categoria"),
            name: z.string().min(1).describe("Nome"),
            estimatedAmount: estimatedAmountField,
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            return categoryService.updateCategory(args, workspaceId);
        }
    );

    registerTool(
        server,
        "delete_category",
        "Remove uma categoria (soft-delete). Não apaga as despesas já lançadas nela.",
        {
            id: z.number().int().positive().describe("ID da categoria"),
        },
        async ({ id }) => {
            const { workspaceId } = getMcpContext();
            return categoryService.deleteCategory(id, workspaceId);
        }
    );
}
