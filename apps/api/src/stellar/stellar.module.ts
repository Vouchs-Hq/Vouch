import { Global, Module } from '@nestjs/common';
import { SorobanService } from './soroban.service';
import { StellarService } from './stellar.service';

@Global()
@Module({
  providers: [StellarService, SorobanService],
  exports: [StellarService, SorobanService],
})
export class StellarModule {}
