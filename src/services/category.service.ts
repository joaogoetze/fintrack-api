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
        const name = data.name.trim();
        await this.assertUniqueName(name, data.workspaceId);
        return await this.categoryRepository.createCategory({ ...data, name });
    }

    async updateCategory(data: UpdateCategoryRequest, workspaceId: number): Promise<Category> {
        const name = data.name.trim();
        await this.assertUniqueName(name, workspaceId, data.id);
        return await this.categoryRepository.updateCategory({ ...data, name }, workspaceId);
    }

    private async assertUniqueName(name: string, workspaceId: number, ignoreId?: number): Promise<void> {
        const existing = await this.categoryRepository.findActiveByName(name, workspaceId);
        if (existing && existing.id !== ignoreId) {
            throw new AppError(409, "Já existe uma categoria com esse nome");
        }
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
        const deleted = await this.categoryRepository.deleteCategory(id, workspaceId);
        if (!deleted) {
            throw new AppError(404, "Categoria não encontrada");
        }
        return deleted;
    }

    async restoreCategory(id: number, workspaceId: number): Promise<Category> {
        const deleted = await this.categoryRepository.getDeletedCategory(id, workspaceId);
        if (!deleted) {
            throw new AppError(404, "Categoria não encontrada");
        }
        await this.assertUniqueName(deleted.name, workspaceId, id);
        const restored = await this.categoryRepository.restoreCategory(id, workspaceId);
        if (!restored) {
            throw new AppError(404, "Categoria não encontrada");
        }
        return restored;
    }
}
