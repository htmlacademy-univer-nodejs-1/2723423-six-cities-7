import {inject, injectable} from 'inversify';
import {Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {HydratedDocument} from 'mongoose';
import {Controller} from '../../http/controller.js';
import {HttpError} from '../../http/http-error.js';
import {CityName} from '../../types/location.js';
import {FavoriteService} from '../favorite/favorite-service.js';
import {UserResponse} from '../user/user.response.js';
import {UserService} from '../user/user-service.js';
import {CreateOfferDto} from './dto/create-offer.dto.js';
import {UpdateOfferDto} from './dto/update-offer.dto.js';
import {OfferDocument} from './offer.model.js';
import {OfferDetailsResponse, OfferSummaryResponse} from './offer.response.js';
import {OfferService} from './offer-service.js';

type CreateOfferRequest = Omit<CreateOfferDto, 'publishedAt'> & {publishedAt: string};
type UpdateOfferRequest = Partial<CreateOfferRequest>;

@injectable()
export class OfferController extends Controller {
  constructor(
    @inject(OfferService) private readonly offers: OfferService,
    @inject(FavoriteService) private readonly favorites: FavoriteService,
    @inject(UserService) private readonly users: UserService,
  ) {
    super();
    this.addRoute({
      method: 'get', path: '/offers',
      handler: async (request, response) => {
        const limit = request.query.limit === undefined ? undefined : Number(request.query.limit);
        if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 1)) {
          throw new HttpError(StatusCodes.BAD_REQUEST, 'Некорректный лимит предложений');
        }
        await this.sendList(response, await this.offers.findMany(limit));
      },
    });
    this.addRoute({
      method: 'get', path: '/cities/:city/premium',
      handler: async (request, response) => {
        await this.sendList(response, await this.offers.findPremium(request.params.city as CityName));
      },
    });
    this.addRoute({
      method: 'get', path: '/offers/:offerId',
      handler: async (request, response) => {
        const offer = await this.findOffer(request.params.offerId);
        this.ok(response, await this.details(response, offer));
      },
    });
    this.addRoute<CreateOfferRequest>({
      method: 'post', path: '/offers',
      handler: async (request, response) => {
        const userId = this.requireUser(response);
        const dto = {...request.body, publishedAt: new Date(request.body.publishedAt)};
        const offer = await this.offers.create(dto, userId);
        this.created(response, await this.details(response, offer));
      },
    });
    this.addRoute<UpdateOfferRequest>({
      method: 'patch', path: '/offers/:offerId',
      handler: async (request, response) => {
        const userId = this.requireUser(response);
        const id = request.params.offerId;
        const {publishedAt, ...fields} = request.body;
        const dto: UpdateOfferDto = {...fields, publishedAt: publishedAt === undefined ? undefined : new Date(publishedAt)};
        const offer = await this.offers.updateById(id, userId, dto);
        if (!offer) {
          await this.findOffer(id);
          throw new HttpError(StatusCodes.FORBIDDEN, 'Можно изменять только свои предложения');
        }
        this.ok(response, await this.details(response, offer));
      },
    });
    this.addRoute({
      method: 'delete', path: '/offers/:offerId',
      handler: async (request, response) => {
        const userId = this.requireUser(response);
        const id = request.params.offerId;
        if (!await this.offers.deleteById(id, userId)) {
          await this.findOffer(id);
          throw new HttpError(StatusCodes.FORBIDDEN, 'Можно удалять только свои предложения');
        }
        this.noContent(response);
      },
    });
  }

  private async findOffer(id: string): Promise<HydratedDocument<OfferDocument>> {
    const offer = await this.offers.findById(id);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    return offer;
  }

  private async sendList(response: Response, offers: HydratedDocument<OfferDocument>[]): Promise<void> {
    const userId = response.locals.userId;
    const ids = userId ? await this.favorites.findOfferIds(userId) : [];
    const favoriteIds = new Set(ids.map((id) => id.toHexString()));
    this.ok(response, offers.map((offer) => OfferSummaryResponse.from(offer, favoriteIds.has(offer.id))));
  }

  private async details(response: Response, offer: HydratedDocument<OfferDocument>): Promise<OfferDetailsResponse> {
    const userId = response.locals.userId;
    const [author, isFavorite] = await Promise.all([
      this.users.findById(offer.author.toHexString()),
      userId ? this.favorites.has(userId, offer._id) : false,
    ]);
    if (!author) {
      throw new Error('Автор предложения отсутствует');
    }
    return OfferDetailsResponse.fromDetails(offer, isFavorite, UserResponse.from(author));
  }
}
