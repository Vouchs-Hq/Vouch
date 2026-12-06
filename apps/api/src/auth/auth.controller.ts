import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentAccount } from '../common/decorators/current-account.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { ChallengeDto, VerifyDto } from './dto/auth.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get('config')
  @ApiOperation({ summary: 'Network, passphrase and server key the wallet needs to build a challenge' })
  config() {
    return this.auth.getConfig();
  }

  @Public()
  @Post('challenge')
  @ApiOperation({ summary: 'Issue a SEP-10 challenge transaction for a Stellar account' })
  challenge(@Body() dto: ChallengeDto) {
    return this.auth.challenge(dto);
  }

  @Public()
  @Post('verify')
  @ApiOperation({ summary: 'Verify the signed challenge and issue a session token' })
  verify(@Body() dto: VerifyDto) {
    return this.auth.verify(dto);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'The account behind the current session token' })
  me(@CurrentAccount() account: string) {
    return this.auth.me(account);
  }
}
