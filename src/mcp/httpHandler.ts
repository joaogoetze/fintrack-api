import { NextFunction, Request, Response } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createFintrackMcpServer } from "./createServer";
import { resolveMcpAuth } from "./auth";
import { runWithMcpContext } from "./context";
import { apiTokenService } from "./services";
import { AppError } from "../utils/errors";

export async function mcpHttpHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
        const context = await resolveMcpAuth(req);
        apiTokenService.touchLastUsed(context.tokenId);

        await runWithMcpContext(context, async () => {
            const server = createFintrackMcpServer();
            const transport = new StreamableHTTPServerTransport({
                sessionIdGenerator: undefined,
            });
            await server.connect(transport);
            await transport.handleRequest(req, res, req.body);
        });
    } catch (err) {
        if (res.headersSent) {
            return;
        }
        if (err instanceof AppError) {
            res.status(err.status).json({ error: err.message });
            return;
        }
        next(err);
    }
}

export function mcpMethodNotAllowed(_req: Request, res: Response): void {
    res.status(405).json({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Method not allowed." },
        id: null,
    });
}
