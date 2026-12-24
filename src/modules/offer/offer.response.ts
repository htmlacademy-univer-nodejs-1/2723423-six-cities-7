import {Expose, plainToInstance, Type} from 'class-transformer';
import {HydratedDocument} from 'mongoose';
import {CityName, Location} from '../../types/location.js';
import {Amenity, HousingType} from '../../types/offer.js';
import {UserResponse} from '../user/user.response.js';
import {OfferDocument} from './offer.model.js';

export class OfferSummaryResponse {
  @Expose() public id!: string;
  @Expose() public price!: number;
  @Expose() public title!: string;
  @Expose() public housingType!: HousingType;
  @Expose() public isFavorite!: boolean;
  @Expose() public publishedAt!: Date;
  @Expose() public city!: CityName;
  @Expose() public previewImage!: string;
  @Expose() public isPremium!: boolean;
  @Expose() public rating!: number;
  @Expose() public commentCount!: number;

  public static from(offer: HydratedDocument<OfferDocument>, isFavorite: boolean): OfferSummaryResponse {
    return plainToInstance(OfferSummaryResponse, {...offer.toObject(), id: offer.id, rating: offer.rating || 1, isFavorite}, {excludeExtraneousValues: true});
  }
}

export class OfferDetailsResponse extends OfferSummaryResponse {
  @Expose() public description!: string;
  @Expose() public images!: string[];
  @Expose() public bedrooms!: number;
  @Expose() public maxAdults!: number;
  @Expose() public amenities!: Amenity[];
  @Expose() @Type(() => UserResponse) public author!: UserResponse;
  @Expose() public location!: Location;

  public static fromDetails(offer: HydratedDocument<OfferDocument>, isFavorite: boolean, author: UserResponse): OfferDetailsResponse {
    return plainToInstance(OfferDetailsResponse, {...offer.toObject(), id: offer.id, rating: offer.rating || 1, isFavorite, author}, {excludeExtraneousValues: true});
  }
}
