import { Public } from '@/common/decorators/app.decorator';
import { Doc } from '@/common/doc/doc.decorator';
import { DefaultMessageResponseDto } from '@/common/dtos/default-message-response.dto';
import { CreateToolDto } from '@/modules/tools/dto/create-tool.dto';
import { Tool } from '@/modules/tools/entities/tools.entity';
import { ToolsService } from '@/modules/tools/tools.service';
import { Body, Controller, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Admin } from './admin.decorator';
import { AdminService } from './admin.service';
import { CreateFirstAdminDto } from './dto/admin.dto';

/**
 * System administration endpoints.
 * Every route requires the ADMIN role unless marked @Public(); all of them,
 * `POST /admin/init` included, go through AdminGuard.
 */
@ApiTags('Admin')
@Controller('admin')
@Admin()
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly toolsService: ToolsService,
  ) {}

  @Public()
  @Doc({
    summary: 'Creates the first admin user in the system.',
    description:
      'Creates the first admin user in the system. Refused once an admin exists.',
    response: {
      serialization: DefaultMessageResponseDto,
    },
  })
  @Post('init')
  createFirstAdmin(
    @Body() dto: CreateFirstAdminDto,
  ): Promise<DefaultMessageResponseDto> {
    return this.adminService.createFirstAdmin(dto);
  }

  @Doc({
    summary: 'Create a new tool',
    description:
      'Registers a new security assessment tool in the system with specified configuration and capabilities.',
    response: {
      serialization: Tool,
    },
  })
  @Post('tools')
  createTool(@Body() dto: CreateToolDto) {
    return this.toolsService.createTool(dto);
  }

  @Doc({
    summary: 'Global install a tool for all workspaces',
    description:
      'Marks a tool as globally installed — it will appear as installed in every workspace.',
  })
  @Post('tools/:toolId/global-install')
  globalInstallTool(@Param('toolId') toolId: string) {
    return this.toolsService.globalInstallTool(toolId);
  }

  @Doc({
    summary: 'Remove global install from a tool',
    description:
      'Removes the global install flag. Per-workspace installs are not affected.',
  })
  @Post('tools/:toolId/global-uninstall')
  globalUninstallTool(@Param('toolId') toolId: string) {
    return this.toolsService.globalUninstallTool(toolId);
  }
}
