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
import {
  type CreateOption,
  type CreateOptionGroup,
  type UpdateOption,
  type UpdateOptionGroup,
  createOptionGroupSchema,
  createOptionSchema,
  updateOptionGroupSchema,
  updateOptionSchema,
} from "./menu.schemas.js";
import { OptionGroupsService } from "./option-groups.service.js";

@Controller("locals/:localId/option-groups")
@UseGuards(LocalAccessGuard)
export class OptionGroupsController {
  constructor(private readonly optionGroups: OptionGroupsService) {}

  @Get()
  list(@Param("localId") localId: string) {
    return this.optionGroups.list(localId);
  }

  @Post()
  create(
    @Param("localId") localId: string,
    @Body(new ZodValidationPipe(createOptionGroupSchema)) body: CreateOptionGroup,
  ) {
    return this.optionGroups.create(localId, body);
  }

  @Patch(":groupId")
  update(
    @Param("localId") localId: string,
    @Param("groupId") groupId: string,
    @Body(new ZodValidationPipe(updateOptionGroupSchema)) body: UpdateOptionGroup,
  ) {
    return this.optionGroups.update(localId, groupId, body);
  }

  @Delete(":groupId")
  @HttpCode(204)
  remove(@Param("localId") localId: string, @Param("groupId") groupId: string) {
    return this.optionGroups.remove(localId, groupId);
  }

  @Post(":groupId/options")
  addOption(
    @Param("localId") localId: string,
    @Param("groupId") groupId: string,
    @Body(new ZodValidationPipe(createOptionSchema)) body: CreateOption,
  ) {
    return this.optionGroups.addOption(localId, groupId, body);
  }

  @Patch(":groupId/options/:optionId")
  updateOption(
    @Param("localId") localId: string,
    @Param("groupId") groupId: string,
    @Param("optionId") optionId: string,
    @Body(new ZodValidationPipe(updateOptionSchema)) body: UpdateOption,
  ) {
    return this.optionGroups.updateOption(localId, groupId, optionId, body);
  }

  @Delete(":groupId/options/:optionId")
  @HttpCode(204)
  removeOption(
    @Param("localId") localId: string,
    @Param("groupId") groupId: string,
    @Param("optionId") optionId: string,
  ) {
    return this.optionGroups.removeOption(localId, groupId, optionId);
  }
}
