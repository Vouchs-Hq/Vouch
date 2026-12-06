import { ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { AuthChallenge } from '../database/entities';
import { StellarService } from '../stellar/stellar.service';
import type { AuthConfigDto, ChallengeDto, SessionDto, VerifyDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly stellar: StellarService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(AuthChallenge) private readonly challenges: Repository<AuthChallenge>,
  ) {}

  getConfig(): AuthConfigDto {
    return {
      network: this.stellar.network,
      networkPassphrase: this.stellar.passphrase,
      serverAccount: this.stellar.serverAccount,
      homeDomain: this.stellar.homeDomain,
      walletLoginEnabled: this.stellar.enabled,
    };
  }

  challenge(dto: ChallengeDto) {
    return this.stellar.buildChallenge(dto.account);
  }

  async verify(dto: VerifyDto): Promise<SessionDto> {
    const verified = this.stellar.verifyChallenge(dto.transaction, dto.account);

    try {
      await this.challenges.insert({
        account: verified.account,
        txHash: verified.txHash,
        expiresAt: new Date(verified.maxTime * 1000),
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException('This challenge has already been used');
      }
      throw error;
    }

    // Opportunistically drop challenges that can no longer be replayed.
    await this.challenges.delete({ expiresAt: LessThan(new Date(Date.now() - 60 * 60 * 1000)) }).catch(() => undefined);

    const token = await this.jwt.signAsync({ sub: verified.account, jti: verified.txHash });
    this.logger.log(`Wallet login: ${verified.account}`);

    return {
      token,
      account: verified.account,
      expiresIn: this.config.get<string>('auth.jwtExpiresIn') ?? '7d',
    };
  }

  async me(account: string): Promise<{ account: string }> {
    if (!account) {
      throw new UnauthorizedException();
    }
    return { account };
  }
}
