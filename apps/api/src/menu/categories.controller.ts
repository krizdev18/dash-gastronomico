import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { CategoriesService } from "./categories.service.js";
import {
  type CreateCategory,
  type UpdateCategory,
  createCategorySchema,
  updateCategorySchema,
} from "./menu.schemas.js";

@Controller("locals/:localId/categories")
@UseGuards(LocalAccessGuard)
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  list(@Param("localId") localId: string) {
    return this.categories.list(localId);
  }

  @Post()
  create(
    @Param("localId") localId: string,
    @Body(new ZodValidationPipe(createCategorySchema)) body: CreateCategory,
  ) {
    return this.categories.create(localId, body);
  }

  @Patch(":id")
  update(
    @Param("localId") localId: string,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateCategorySchema)) body: UpdateCategory,
  ) {
    return this.categories.update(localId, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Param("localId") localId: string, @Param("id") id: string) {
    return this.categories.remove(localId, id);
  }
}
