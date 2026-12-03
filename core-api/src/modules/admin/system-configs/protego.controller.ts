import {
  Body,
  Controller,
  Get,
  HttpCode,
  Logger,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { scrypt } from 'node:crypto';
import { IsString } from 'class-validator';
import { Account } from '@/modules/auth/entities/account.entity';
import { SystemConfigsService } from './system-configs.service';
import { ProtegoSettingsDto } from './dto/system-configs.dto';

class ProtegoVerifyDto {
  @IsString()
  password: string;
}

/** Verify a scrypt password hash (same format as better-auth: salt:key) */
function verifyScryptPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const [salt, key] = hash.split(':');
    if (!salt || !key) {
      resolve(false);
      return;
    }
    scrypt(
      password.normalize('NFKC'),
      salt,
      64,
      { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey.toString('hex') === key);
      },
    );
  });
}

@ApiTags('Protego')
@Controller('protego')
export class ProtegoController {
  private readonly logger = new Logger(ProtegoController.name);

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
    const bodyKeys = dto ? Object.keys(dto) : [];
    const hasPassword = !!(dto && dto.password);
    const userId = req.user?.id ?? null;
    this.logger.log(
      'Verify called — body keys: ' +
        JSON.stringify(bodyKeys) +
        ', password present: ' +
        hasPassword +
        ', userId: ' +
        userId,
    );

    if (!userId) throw new UnauthorizedException('Not authenticated');

    if (!dto || !dto.password) {
      throw new UnauthorizedException('Password is required');
    }

    const account = await this.accountRepository.findOne({
      where: { user: { id: userId }, providerId: 'credential' },
    });

    const hasHash = !!(account && account.password);
    const prefix = hasHash ? account!.password!.substring(0, 20) : 'N/A';
    this.logger.log(
      'Account found: ' + !!account + ', has password hash: ' + hasHash + ', prefix: ' + prefix,
    );

    if (!account?.password) {
      throw new UnauthorizedException('No credential account found');
    }

    const isValid = await verifyScryptPassword(account.password, dto.password);
    this.logger.log('Password verification result: ' + isValid);

    if (!isValid) {
      throw new UnauthorizedException('Invalid password');
    }

    return { verified: true };
  }
}
