import express from "express";
import cors from "cors";
import { routes } from "./routes";
import { errorHandler } from "./middlewares/error.middleware";
import { mcpHttpHandler, mcpMethodNotAllowed } from "./mcp/httpHandler";

export const app = express();

app.use(express.json());
app.use(cors());
app.use(routes);
app.post("/mcp", mcpHttpHandler);
app.get("/mcp", mcpMethodNotAllowed);
app.delete("/mcp", mcpMethodNotAllowed);
app.use(errorHandler);
