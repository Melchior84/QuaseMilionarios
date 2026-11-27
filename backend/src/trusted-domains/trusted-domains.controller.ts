import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { ApprovedUserGuard } from '../common/guards/approved-user.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateTrustedDomainDto } from './dto/create-trusted-domain.dto';
import { TrustedDomainsService } from './trusted-domains.service';

@Controller('trusted-domains')
@UseGuards(JwtAuthGuard, ApprovedUserGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class TrustedDomainsController {
  constructor(private readonly service: TrustedDomainsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Post()
  create(@Body() dto: CreateTrustedDomainDto) {
    return this.service.create(dto);
  }

  @Patch(':id/toggle')
  toggleActive(@Param('id') id: string) {
    return this.service.toggleActive(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
