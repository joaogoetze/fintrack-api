import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { monthField, registerTool, registerToolNoArgs } from "../registerTool";
import { categoryService } from "../services";

const estimatedAmountField = z
    .number()
    .nullable()
    .optional()
    .describe("Estimativa mensal: padrão da categoria. Vale só para meses que ainda não têm linha. Não é despesa e não mexe em carteira. null tira o padrão. Não altera mês já gravado.");

export function registerCategoryTools(server: McpServer): void {
    registerToolNoArgs(
        server,
        "list_categories",
        "Lista categorias do espaço (classificam despesa) e o padrão estimatedAmount (Estimativa mensal). O teto de um mês específico é list_month_estimates. Gasto do mês vs teto está em get_month_summary (categoryEstimates).",
        async () => {
            const { workspaceId } = getMcpContext();
            return categoryService.getCategories(workspaceId);
        }
    );

    registerTool(
        server,
        "create_category",
        "Cria uma categoria. estimatedAmount é o padrão (Estimativa mensal), não o teto de um mês já aberto e não uma despesa. O padrão entra na primeira abertura de mês corrente ou futuro que ainda não tem linha. Nunca use create_expense para planejar teto.",
        {
            name: z.string().trim().min(1).max(80).describe("Nome da categoria, ex. Alimentação. No máximo 80 caracteres"),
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
        "Altera nome e/ou o padrão da categoria (Estimativa mensal). Mudar o padrão não altera mês já gravado e não cria lançamento. O teto de um mês é set_month_estimate. Para lançar gasto use create_expense com categoryId.",
        {
            id: z.number().int().positive().describe("ID da categoria"),
            name: z.string().trim().min(1).max(80).describe("Nome. No máximo 80 caracteres"),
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

    registerTool(
        server,
        "list_month_estimates",
        "Lista o teto de cada categoria no mês (Estimativa deste mês). estimatedAmount no resumo do mês é esse teto, não o padrão da categoria. Mês sem linha ainda não foi aberto.",
        { month: monthField },
        async ({ month }) => {
            const { workspaceId } = getMcpContext();
            return categoryService.listMonthEstimates(month, workspaceId);
        }
    );

    registerTool(
        server,
        "set_month_estimate",
        "Grava o teto da categoria neste mês (Estimativa deste mês). Não é despesa e não mexe em carteira. Não altera o padrão da categoria. amount vazio ou null grava o mês sem teto; a abertura não recria a linha. Restante no mês = max(0, teto − gasto), pago ou não, com instância de recorrente classificada.",
        {
            categoryId: z.number().int().positive().describe("ID da categoria"),
            month: monthField,
            amount: z.number().nullable().optional().describe("Teto deste mês. null ou omitido grava o mês sem teto"),
        },
        async ({ categoryId, month, amount }) => {
            const { workspaceId } = getMcpContext();
            return categoryService.setMonthEstimate(categoryId, workspaceId, month, amount);
        }
    );
}
