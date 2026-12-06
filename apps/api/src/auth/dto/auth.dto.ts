import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ChallengeDto {
  @ApiProperty({ example: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', description: 'Stellar account (G...) to authenticate' })
  @IsString()
  @Matches(/^G[A-Z2-7]{55}$/, { message: 'account must be a Stellar ed25519 public key' })
  account!: string;
}

export class VerifyDto {
  @ApiProperty({ description: 'Base64 XDR of the SEP-10 challenge signed by the wallet' })
  @IsString()
  @MinLength(1)
  @MaxLength(20_000)
  transaction!: string;

  @ApiProperty({ required: false, description: 'Account the client expects to sign in as' })
  @IsOptional()
  @IsString()
  @Matches(/^G[A-Z2-7]{55}$/, { message: 'account must be a Stellar ed25519 public key' })
  account?: string;
}

export class AuthConfigDto {
  network!: string;
  networkPassphrase!: string;
  serverAccount!: string | null;
  homeDomain!: string;
  walletLoginEnabled!: boolean;
}

export class SessionDto {
  token!: string;
  account!: string;
  expiresIn!: string;
}
