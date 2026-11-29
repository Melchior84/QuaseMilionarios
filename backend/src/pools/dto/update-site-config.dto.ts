import { IsIn } from 'class-validator';

export const HOME_PAGE_VARIANTS = [
  'CLASSIC',
  'YEAR_END',
  'SAO_JOAO',
  'INDEPENDENCE',
  'EASTER',
] as const;
export type HomePageVariant = (typeof HOME_PAGE_VARIANTS)[number];

export class UpdateSiteConfigDto {
  @IsIn(HOME_PAGE_VARIANTS, {
    message:
      'Modelo de página inicial inválido. Escolha CLASSIC, YEAR_END, SAO_JOAO, INDEPENDENCE ou EASTER.',
  })
  homePageVariant!: HomePageVariant;
}
