import {Type} from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsDefined, IsEnum,
  IsIn, IsInt, IsISO8601, IsNumber, IsObject, IsString, IsUrl, Length, Matches,
  Max, Min, ValidateNested,
} from 'class-validator';
import {CITIES, CityName} from '../../../types/location.js';
import {Amenity, HousingType} from '../../../types/offer.js';

const imageUrl = {protocols: ['http', 'https'], 'require_protocol': true};

class LocationDto {
  @IsDefined()
  @IsNumber()
  @Min(-90)
  @Max(90)
  public latitude!: number;

  @IsDefined()
  @IsNumber()
  @Min(-180)
  @Max(180)
  public longitude!: number;
}

export class OfferBodyDto {
  @IsString()
  @Length(10, 100)
  @Matches(/\S/)
  public title!: string;

  @IsString()
  @Length(20, 1024)
  @Matches(/\S/)
  public description!: string;

  @IsISO8601({strict: true, strictSeparator: true})
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/)
  public publishedAt!: string;

  @IsIn(CITIES)
  public city!: CityName;

  @IsUrl(imageUrl)
  public previewImage!: string;

  @IsArray()
  @ArrayMinSize(6)
  @ArrayMaxSize(6)
  @IsUrl(imageUrl, {each: true})
  public images!: string[];

  @IsBoolean()
  public isPremium!: boolean;

  @IsEnum(HousingType)
  public housingType!: HousingType;

  @IsInt()
  @Min(1)
  @Max(8)
  public bedrooms!: number;

  @IsInt()
  @Min(1)
  @Max(10)
  public maxAdults!: number;

  @IsInt()
  @Min(100)
  @Max(100000)
  public price!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsEnum(Amenity, {each: true})
  public amenities!: Amenity[];

  @IsObject()
  @ValidateNested()
  @Type(() => LocationDto)
  public location!: LocationDto;
}
