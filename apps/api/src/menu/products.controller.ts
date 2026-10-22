import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import {
  type CreateProduct,
  type UpdateProduct,
  createProductSchema,
  updateProductSchema,
} from "./menu.schemas.js";
import { ProductsService } from "./products.service.js";

@Controller("locals/:localId/products")
@UseGuards(LocalAccessGuard)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Param("localId") localId: string, @Query("categoryId") categoryId?: string) {
    return this.products.list(localId, categoryId);
  }

  @Get(":id")
  get(@Param("localId") localId: string, @Param("id") id: string) {
    return this.products.get(localId, id);
  }

  @Post()
  create(
    @Param("localId") localId: string,
    @Body(new ZodValidationPipe(createProductSchema)) body: CreateProduct,
  ) {
    return this.products.create(localId, body);
  }

  @Patch(":id")
  update(
    @Param("localId") localId: string,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateProductSchema)) body: UpdateProduct,
  ) {
    return this.products.update(localId, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Param("localId") localId: string, @Param("id") id: string) {
    return this.products.remove(localId, id);
  }
}
