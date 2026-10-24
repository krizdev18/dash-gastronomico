import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { CustomersService } from "./customers.service.js";

@Controller("locals/:localId/customers")
@UseGuards(LocalAccessGuard)
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  /** GET /locals/:localId/customers?q=1155 */
  @Get()
  search(@Param("localId") localId: string, @Query("q") query = "") {
    return this.customers.search(localId, String(query).slice(0, 80));
  }
}
