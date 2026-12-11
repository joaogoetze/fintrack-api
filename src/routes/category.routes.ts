import { Router } from "express";
import { CategoryRepository } from "../repository/category.repository";
import { DeleteImpactRepository } from "../repository/deleteImpact.repository";
import { CategoryService } from "../services/category.service";
import { CategoryController } from "../controllers/category.controller";

export const categoryRoutes = Router();

const categoryRepository = new CategoryRepository();
const categoryService = new CategoryService(categoryRepository, new DeleteImpactRepository());
const categoryController = new CategoryController(categoryService);

categoryRoutes.get("/", categoryController.getCategories);
categoryRoutes.get("/estimates/:month", categoryController.listMonthEstimates);
categoryRoutes.post("/", categoryController.createCategory);
categoryRoutes.put("/:id/estimate", categoryController.setMonthEstimate);
categoryRoutes.get("/:id/impact", categoryController.getDeleteImpact);
categoryRoutes.put("/:id", categoryController.updateCategory);
categoryRoutes.delete("/:id", categoryController.deleteCategory);
categoryRoutes.post("/:id/restore", categoryController.restoreCategory);
