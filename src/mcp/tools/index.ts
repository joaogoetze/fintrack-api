import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerMonthTools } from "./month";
import { registerExpenseTools } from "./expenses";
import { registerIncomeTools } from "./incomes";
import { registerWalletTools } from "./wallets";
import { registerCategoryTools } from "./categories";
import { registerRecurringTools } from "./recurring";
import { registerPaymentMethodTools } from "./paymentMethods";
import { registerTransferTools } from "./transfers";

export function registerAllTools(server: McpServer): void {
    registerMonthTools(server);
    registerExpenseTools(server);
    registerIncomeTools(server);
    registerWalletTools(server);
    registerPaymentMethodTools(server);
    registerCategoryTools(server);
    registerRecurringTools(server);
    registerTransferTools(server);
}
