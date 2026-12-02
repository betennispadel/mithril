import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { verifyPassword } from 'better-auth/crypto';
import { Account } from '@/modules/auth/entities/account.entity';
import { SystemConfigsService } from './system-configs.service';
import { ProtegoSettingsDto } from './dto/system-configs.dto';

class ProtegoVerifyDto {
  password: string;
}

/**
 * Public Protego endpoints available to every authenticated user.
 * - GET  /protego/settings  — read screen-lock configuration
 * - POST /protego/verify    — verify password for unlock
 *
 * No @Admin() guard: the global AuthGuard is enough.
 */
@ApiTags('Protego')
@Controller('protego')
export class ProtegoController {
  constructor(
    private readonly systemConfigsService: SystemConfigsService,
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
  ) {}

  @Get('settings')
  @ApiOperation({ summary: 'Get Protego screen-lock settings' })
  async getSettings(): Promise<ProtegoSettingsDto> {
    return this.systemConfigsService.getProtegoSettings();
  }

  @Post('verify')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify user password for screen unlock' })
  async verify(
    @Body() dto: ProtegoVerifyDto,
    @Req() req: any,
  ): Promise<{ verified: boolean }> {
    const userId = req.user?.id;
    if (!userId) throw new UnauthorizedException('Not authenticated');

    const account = await this.accountRepository.findOne({
      where: { user: { id: userId }, providerId: 'credential' },
    });

    if (!account?.password) {
      throw new UnauthorizedException('No credential account found');
    }

    const isValid = await verifyPassword({
      hash: account.password,
      password: dto.password,
    });
    if (!isValid) {
      throw new UnauthorizedException('Invalid password');
    }

    return { verified: true };
  }
}
