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
import { scrypt } from 'node:crypto';
import { IsString } from 'class-validator';
import { Account } from '@/modules/auth/entities/account.entity';
import { RedisService } from '@/services/redis/redis.service';
import { SystemConfigsService } from './system-configs.service';
import { ProtegoSettingsDto } from './dto/system-configs.dto';

/** Max failed attempts per user within the window */
const MAX_ATTEMPTS = 5;
/** Rate-limit window in seconds */
const WINDOW_SECONDS = 60;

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
  constructor(
    private readonly systemConfigsService: SystemConfigsService,
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
    private readonly redisService: RedisService,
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

    if (!dto?.password) {
      throw new UnauthorizedException('Password is required');
    }

    // Rate limit: max 5 attempts per minute per user
    const rateLimitKey = `protego:attempts:${userId}`;
    const attempts = await this.redisService.incr(rateLimitKey);
    if (attempts === 1) {
      await this.redisService.expire(rateLimitKey, WINDOW_SECONDS);
    }
    if (attempts > MAX_ATTEMPTS) {
      throw new UnauthorizedException(
        'Too many attempts. Please wait a moment before trying again.',
      );
    }

    const account = await this.accountRepository.findOne({
      where: { user: { id: userId }, providerId: 'credential' },
    });

    if (!account?.password) {
      throw new UnauthorizedException('No credential account found');
    }

    const isValid = await verifyScryptPassword(account.password, dto.password);
    if (!isValid) {
      throw new UnauthorizedException('Invalid password');
    }

    // Clear rate limit on success
    await this.redisService.del(rateLimitKey);

    return { verified: true };
  }
}
