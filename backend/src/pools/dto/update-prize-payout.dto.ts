import { Type } from 'class-transformer';
import { IsBoolean } from 'class-validator';

export class UpdatePrizePayoutDto {
  @Type(() => Boolean)
  @IsBoolean({ message: 'Informe se o prêmio foi pago (true ou false).' })
  paid!: boolean;
}
