import { WorkspaceAccess } from '@/common/decorators/workspace-access.decorator';
import { WorkspaceId } from '@/common/decorators/workspace-id.decorator';
import { Doc } from '@/common/doc/doc.decorator';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CreateCtiTargetDto, CreateCtiTargetsBulkDto } from './dto/create-cti-target.dto';
import { GetCtiTargetsDto } from './dto/get-cti-targets.dto';
import { UpdateCtiTargetDto } from './dto/update-cti-target.dto';
import { CtiTargetsService } from './cti-targets.service';

@ApiTags('CTI Targets')
@Controller('cti-targets')
export class CtiTargetsController {
  constructor(private readonly service: CtiTargetsService) {}

  @Doc({
    summary: 'Get CTI dashboard stats',
    description: 'Aggregated statistics for the CTI dashboard.',
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.read')
  @Get('dashboard')
  async getDashboard(@WorkspaceId() workspaceId: string) {
    return this.service.getDashboardStats(workspaceId);
  }

  @Doc({
    summary: 'Get scheduler stats',
    description: 'Scan scheduler health: schedule distribution, success rates, upcoming scans, failed targets.',
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.read')
  @Get('scheduler')
  async getSchedulerStats(@WorkspaceId() workspaceId: string) {
    return this.service.getSchedulerStats(workspaceId);
  }

  @Doc({
    summary: 'List CTI targets',
    description: 'Get a paginated list of CTI intelligence targets.',
    response: { isArray: true },
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.read')
  @Get()
  async getTargets(
    @Query() query: GetCtiTargetsDto,
    @WorkspaceId() workspaceId: string,
  ) {
    return this.service.findAll(query, workspaceId);
  }

  @Doc({
    summary: 'Get CTI target details with stats',
    description: 'Get a single CTI target with asset counts, finding counts, and investigation counts.',
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.read')
  @Get(':id')
  async getTarget(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    return this.service.findOneWithStats(id, workspaceId);
  }

  @Doc({
    summary: 'Get findings for a CTI target',
    description: 'Get paginated vulnerability findings associated with this target.',
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.read')
  @Get(':id/findings')
  async getTargetFindings(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
    @WorkspaceId() workspaceId: string,
  ) {
    return this.service.getTargetFindings(id, workspaceId, page, pageSize);
  }

  @Doc({
    summary: 'Create a CTI target',
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.write')
  @Post()
  async createTarget(
    @Body() dto: CreateCtiTargetDto,
    @WorkspaceId() workspaceId: string,
  ) {
    return this.service.create(dto, workspaceId);
  }

  @Doc({
    summary: 'Bulk create CTI targets and start discovery',
    description: 'Create multiple CTI targets and trigger scans for each.',
    response: { isArray: true },
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.write')
  @Post('discover')
  async discover(
    @Body() dto: CreateCtiTargetsBulkDto,
    @WorkspaceId() workspaceId: string,
  ) {
    return this.service.discover(dto, workspaceId);
  }

  @Doc({
    summary: 'Update a CTI target',
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.write')
  @Patch(':id')
  async updateTarget(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCtiTargetDto,
    @WorkspaceId() workspaceId: string,
  ) {
    return this.service.update(id, dto, workspaceId);
  }

  @Doc({
    summary: 'Delete a CTI target',
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.write')
  @Delete(':id')
  async deleteTarget(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    await this.service.remove(id, workspaceId);
    return { message: 'CTI target deleted' };
  }

  @Doc({
    summary: 'Trigger a re-scan for a CTI target',
    request: { getWorkspaceId: true },
  })
  @WorkspaceAccess('vulnerability.write')
  @Post(':id/scan')
  async rescan(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    return this.service.rescan(id, workspaceId);
  }
}
