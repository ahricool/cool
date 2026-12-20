import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import {
  IsDefined,
  IsInt,
  IsObject,
  Min,
  Max,
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Exclude, Type } from 'class-transformer';
import { Database } from './database';
import { AuthGuard } from './auth';
import { IsAssetPath } from './validators';
import { LocaleDto } from './dto';
class SiteTranslationDto extends LocaleDto {
  @ApiProperty() @IsString() @Length(1, 80) @Matches(/\S/) title!: string;
  @ApiProperty() @IsString() @MaxLength(300) description!: string;
  @ApiProperty() @IsString() @MaxLength(500) authorBio!: string;
}
class UryAppearanceDto {
  @ApiPropertyOptional({ minimum: 80, maximum: 150 })
  @ValidateIf((_o, value) => value !== undefined)
  @IsInt()
  @Min(80)
  @Max(150)
  fontSize?: number;
  @ApiPropertyOptional({ enum: ['comfortable', 'wide'] })
  @ValidateIf((_o, value) => value !== undefined)
  @IsIn(['comfortable', 'wide'])
  readingWidth?: 'comfortable' | 'wide';
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @IsBoolean()
  showAvatar?: boolean;
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @IsBoolean()
  showCovers?: boolean;
}
class AppearanceDto {
  // A tab opened before the upgrade can still submit its old font choice.
  @Exclude({ toClassOnly: true })
  declare font?: never;
  @ApiPropertyOptional({ type: UryAppearanceDto })
  @ValidateIf((_o, value) => value !== undefined)
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => UryAppearanceDto)
  ury?: UryAppearanceDto;
  // Theme availability belongs to the frontend registry, not the database.
  @ApiPropertyOptional({ default: 'default', maxLength: 48 })
  @ValidateIf((_o, value) => value !== undefined)
  @IsString()
  @Matches(/^[a-z][a-z0-9-]{0,47}$/)
  themeId?: string;
  @ApiPropertyOptional({ minimum: 80, maximum: 150, default: 100 })
  @ValidateIf((_o, value) => value !== undefined)
  @IsInt()
  @Min(80)
  @Max(150)
  fontSize?: number;
  @ApiProperty({ enum: ['heart', 'star', 'dot'] })
  @IsIn(['heart', 'star', 'dot'])
  avatar!: 'heart' | 'star' | 'dot';
  @ApiProperty({ enum: ['heart', 'star', 'dot'] })
  @IsIn(['heart', 'star', 'dot'])
  cover!: 'heart' | 'star' | 'dot';
  @ApiProperty({ enum: ['heart', 'star', 'dot', 'none'] })
  @IsIn(['heart', 'star', 'dot', 'none'])
  background!: 'heart' | 'star' | 'dot' | 'none';
}
class SiteDto {
  @ApiProperty() @IsBoolean() commentsEnabled!: boolean;
  @ApiPropertyOptional({ type: AppearanceDto })
  @ValidateIf((_o, value) => value !== undefined)
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => AppearanceDto)
  appearance?: AppearanceDto;
  @ApiProperty({ type: [SiteTranslationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ArrayUnique((item: LocaleDto) => item?.locale)
  @ValidateNested({ each: true })
  @Type(() => SiteTranslationDto)
  translations!: SiteTranslationDto[];
}
class HomepageTranslationDto extends LocaleDto {
  @ApiProperty() @IsString() @Length(1, 80) @Matches(/\S/) greeting!: string;
  @ApiProperty() @IsString() @MaxLength(200) description!: string;
  @ApiProperty() @IsString() @MaxLength(300) notice!: string;
}
class HomepageDto {
  @ApiProperty() @IsAssetPath() coverUrl!: string;
  @ApiProperty() @IsIn(['avatar', 'glitch-text']) focusMode!:
    'avatar' | 'glitch-text';
  @ApiProperty() @IsBoolean() wave!: boolean;
  @ApiProperty({ type: [HomepageTranslationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ArrayUnique((item: LocaleDto) => item?.locale)
  @ValidateNested({ each: true })
  @Type(() => HomepageTranslationDto)
  translations!: HomepageTranslationDto[];
}
class SettingsDto {
  @ApiProperty({ type: SiteDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => SiteDto)
  site!: SiteDto;
  @ApiProperty({ type: HomepageDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => HomepageDto)
  homepage!: HomepageDto;
}
export const defaultSettings = {
  site: {
    appearance: {
      themeId: 'default',
      fontSize: 100,
      avatar: 'heart' as const,
      cover: 'dot' as const,
      background: 'dot' as const,
    },
    commentsEnabled: true,
    translations: [
      {
        locale: 'zh' as const,
        title: '梦桜',
        description: '记录生活，也记录每一次灵感。',
        authorBio: '在这里，收藏日常的微光。',
      },
      {
        locale: 'en' as const,
        title: '梦桜',
        description: 'A journal of everyday life and inspiration.',
        authorBio: 'Collecting the little sparks of everyday life.',
      },
    ],
  },
  homepage: {
    coverUrl: '/sakura/images/default/hd.webp',
    focusMode: 'glitch-text',
    wave: true,
    translations: [
      {
        locale: 'zh' as const,
        greeting: 'Hi, 梦桜!',
        description: '放下过去，继续向前。',
        notice: '欢迎来到我的小小世界。',
      },
      {
        locale: 'en' as const,
        greeting: 'Hi, 梦桜!',
        description:
          'You got to put the past behind you before you can move on.',
        notice: 'Welcome to my little corner of the world.',
      },
    ],
  },
};
export async function readSettings(db: Database) {
  const rows = await db.siteSetting.findMany({
    where: { key: { in: ['site', 'homepage'] } },
  });
  const saved = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  // Ignore retired site identity fields without rewriting existing JSON.
  const savedSite = (saved.site ?? defaultSettings.site) as unknown as SiteDto;
  const site = {
    commentsEnabled: savedSite.commentsEnabled,
    appearance: Object.fromEntries(
      Object.entries(savedSite.appearance ?? {}).filter(
        ([key]) => key !== 'font',
      ),
    ) as AppearanceDto,
    translations: savedSite.translations,
  };
  const fontSize = site.appearance?.fontSize;
  // Ury's retired palette and font choices stay in old JSON; never echo them back.
  const ury = site.appearance?.ury;
  const uryAppearance =
    ury &&
    (Object.fromEntries(
      Object.entries(ury).filter(
        ([key]) => key !== 'palette' && key !== 'font',
      ),
    ) as UryAppearanceDto);
  return {
    site: {
      ...site,
      appearance: {
        ...defaultSettings.site.appearance,
        ...site.appearance,
        ...(ury ? { ury: uryAppearance } : {}),
        fontSize:
          typeof fontSize === 'number' &&
          Number.isInteger(fontSize) &&
          fontSize >= 80 &&
          fontSize <= 150
            ? fontSize
            : 100,
      },
    },
    homepage: (saved.homepage ??
      defaultSettings.homepage) as unknown as HomepageDto,
  };
}
@ApiTags('Settings')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('admin/settings')
export class SettingsController {
  constructor(private readonly db: Database) {}
  @Get() get() {
    return readSettings(this.db);
  }
  @Put() async save(@Body() d: SettingsDto) {
    const currentAppearance = (await readSettings(this.db)).site.appearance;
    // Native DTO fields are enumerable even when the client omitted them.
    const suppliedAppearance = Object.fromEntries(
      Object.entries(d.site.appearance ?? {}).filter(
        ([, value]) => value !== undefined,
      ),
    );
    d.site.appearance = { ...currentAppearance, ...suppliedAppearance };
    if (suppliedAppearance.ury) {
      const suppliedUry = Object.fromEntries(
        Object.entries(suppliedAppearance.ury).filter(
          ([, value]) => value !== undefined,
        ),
      );
      d.site.appearance.ury = { ...currentAppearance.ury, ...suppliedUry };
    }
    await this.db.$transaction(
      Object.entries(d).map(([key, value]) =>
        this.db.siteSetting.upsert({
          where: { key },
          create: { key, value: JSON.parse(JSON.stringify(value)) },
          update: { value: JSON.parse(JSON.stringify(value)) },
        }),
      ),
    );
    return d;
  }
}
