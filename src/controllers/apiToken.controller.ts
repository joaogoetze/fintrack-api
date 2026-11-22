import { Request, Response } from "express";
import { ApiTokenService } from "../services/apiToken.service";
import {
    apiTokenIdParamSchema,
    apiTokenWorkspaceParamSchema,
    createApiTokenSchema,
} from "../types/ApiToken";

export class ApiTokenController {
    constructor(private apiTokenService: ApiTokenService) {}

    listMyTokens = async (req: Request, res: Response): Promise<void> => {
        if (!req.user) {
            res.status(401).json({ error: "Não autenticado" });
            return;
        }
        const parsedParam = apiTokenWorkspaceParamSchema.safeParse(req.params);
        if (!parsedParam.success) {
            res.status(400).json({ errors: parsedParam.error.flatten() });
            return;
        }
        const tokens = await this.apiTokenService.listMyTokens(parsedParam.data.workspaceId, req.user.id);
        res.json(tokens);
    };

    createToken = async (req: Request, res: Response): Promise<void> => {
        if (!req.user) {
            res.status(401).json({ error: "Não autenticado" });
            return;
        }
        const parsedParam = apiTokenWorkspaceParamSchema.safeParse(req.params);
        if (!parsedParam.success) {
            res.status(400).json({ errors: parsedParam.error.flatten() });
            return;
        }
        const parsedBody = createApiTokenSchema.safeParse(req.body);
        if (!parsedBody.success) {
            res.status(400).json({ errors: parsedBody.error.flatten() });
            return;
        }
        const created = await this.apiTokenService.createToken(
            parsedParam.data.workspaceId,
            req.user.id,
            parsedBody.data.name
        );
        res.status(201).json(created);
    };

    revokeToken = async (req: Request, res: Response): Promise<void> => {
        if (!req.user) {
            res.status(401).json({ error: "Não autenticado" });
            return;
        }
        const parsedParam = apiTokenIdParamSchema.safeParse(req.params);
        if (!parsedParam.success) {
            res.status(400).json({ errors: parsedParam.error.flatten() });
            return;
        }
        await this.apiTokenService.revokeToken(
            parsedParam.data.workspaceId,
            req.user.id,
            parsedParam.data.id
        );
        res.json({ success: true });
    };
}
