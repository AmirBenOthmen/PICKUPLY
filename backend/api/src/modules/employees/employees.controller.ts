import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  inviteEmployeeSchema,
  type InviteEmployeeInput,
  updateEmployeeSchema,
  type UpdateEmployeeInput,
} from '@pickuply/validation';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/decorators.js';
import { ApiZodBody } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { EmployeesService } from './employees.service.js';

@ApiTags('manage: employees')
@ApiBearerAuth()
@Controller('manage')
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get('restaurants/:rid/employees')
  list(@CurrentUser() user: AuthUser, @Param('rid', uuid()) rid: string) {
    return this.employees.list(user, rid);
  }

  @Post('restaurants/:rid/employees')
  @ApiZodBody(inviteEmployeeSchema)
  invite(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @Body(new ZodPipe(inviteEmployeeSchema)) body: InviteEmployeeInput,
  ) {
    return this.employees.invite(user, rid, body);
  }

  @Patch('employees/:mid')
  @ApiZodBody(updateEmployeeSchema)
  update(
    @CurrentUser() user: AuthUser,
    @Param('mid', uuid()) mid: string,
    @Body(new ZodPipe(updateEmployeeSchema)) body: UpdateEmployeeInput,
  ) {
    return this.employees.update(user, mid, body);
  }
}
