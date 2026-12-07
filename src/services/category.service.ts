import { CategoryRepository } from "../repository/category.repository";
import { DeleteImpactRepository } from "../repository/deleteImpact.repository";
import { CreateCategoryRequest, UpdateCategoryRequest, Category, CategoriesResponse, MonthEstimateRow } from "../types/Category";
import { CategoryDeleteImpact } from "../types/DeleteImpact";
import { AppError } from "../utils/errors";

export class CategoryService {
    constructor(
        private categoryRepository: CategoryRepository,
        private deleteImpactRepository: DeleteImpactRepository,
    ) {}

    async getCategories(workspaceId: number): Promise<CategoriesResponse> {
        const categories = await this.categoryRepository.getCategories(workspaceId);
        return { categories, total: categories.length };
    }

    async createCategory(data: CreateCategoryRequest): Promise<Category> {
        return await this.categoryRepository.createCategory(data);
    }

    async updateCategory(data: UpdateCategoryRequest, workspaceId: number): Promise<Category> {
        return await this.categoryRepository.updateCategory(data, workspaceId);
    }

    async listMonthEstimates(month: string, workspaceId: number): Promise<MonthEstimateRow[]> {
        return this.categoryRepository.listMonthEstimates(month, workspaceId);
    }

    async setMonthEstimate(
        categoryId: number,
        workspaceId: number,
        month: string,
        amount: number | null | undefined,
    ): Promise<MonthEstimateRow> {
        const saved = await this.categoryRepository.upsertMonthEstimate(
            categoryId,
            workspaceId,
            month,
            amount ?? null,
        );
        if (!saved) {
            throw new AppError(404, "Categoria não encontrada");
        }
        return saved;
    }

    async getDeleteImpact(id: number, workspaceId: number): Promise<CategoryDeleteImpact> {
        const category = await this.categoryRepository.getCategoryById(id, workspaceId);
        if (!category) {
            throw new AppError(404, "Categoria não encontrada");
        }
        return this.deleteImpactRepository.getCategoryImpact(id, workspaceId);
    }

    async deleteCategory(id: number, workspaceId: number): Promise<Category> {
        return await this.categoryRepository.deleteCategory(id, workspaceId);
    }
}
