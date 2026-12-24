import {inject, injectable} from 'inversify';
import {Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {HydratedDocument} from 'mongoose';
import {Controller, RouteRequest} from '../../http/controller.js';
import {getSession, RequireSessionMiddleware, requireSession} from '../../http/middleware/session.middleware.js';
import {HttpError} from '../../http/http-error.js';
import {CITIES, CityName} from '../../types/location.js';
import {FavoriteService} from '../favorite/favorite-service.js';
import {UserResponse} from '../user/user.response.js';
import {UserService} from '../user/user-service.js';
import {DocumentExistsMiddleware} from '../../http/middleware/document-exists.middleware.js';
import {ObjectIdMiddleware} from '../../http/middleware/object-id.middleware.js';
import {ValidateBodyMiddleware} from '../../http/middleware/validate-body.middleware.js';
import {OfferBodyDto} from './dto/offer-body.dto.js';
import {UpdateOfferDto} from './dto/update-offer.dto.js';
import {OfferDocument} from './offer.model.js';
import {OfferDetailsResponse, OfferSummaryResponse} from './offer.response.js';
import {OfferService} from './offer-service.js';

const MAX_OFFER_LIMIT = 2147483647;

@injectable()
export class OfferController extends Controller {
  private readonly existingOffer: DocumentExistsMiddleware<HydratedDocument<OfferDocument>>;
  constructor(
    @inject(OfferService) private readonly offers: OfferService,
    @inject(FavoriteService) private readonly favorites: FavoriteService,
    @inject(UserService) private readonly users: UserService,
  ) {
    super();
    const privateRoute = new RequireSessionMiddleware();
    const offerId = new ObjectIdMiddleware('offerId');
    this.existingOffer = new DocumentExistsMiddleware(this.offers, 'offerId', 'Предложение не найдено');
    this.addRoute({method: 'get', path: '/offers', handler: this.index});
    this.addRoute({method: 'get', path: '/cities/:city/premium', handler: this.indexPremium});
    this.addRoute({method: 'get', path: '/offers/:offerId', middleware: [offerId, this.existingOffer], handler: this.show});
    this.addRoute({method: 'post', path: '/offers', middleware: [privateRoute, new ValidateBodyMiddleware(OfferBodyDto)], handler: this.create});
    this.addRoute({method: 'patch', path: '/offers/:offerId', middleware: [privateRoute, offerId, new ValidateBodyMiddleware(OfferBodyDto, true), this.existingOffer], handler: this.update});
    this.addRoute({method: 'delete', path: '/offers/:offerId', middleware: [privateRoute, offerId, this.existingOffer], handler: this.delete});
  }

  private async index(request: RouteRequest, response: Response): Promise<void> {
    const value = request.query.limit;
    const limit = value === undefined ? undefined : Number(value);
    if (limit !== undefined && (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(limit) || limit < 1 || limit > MAX_OFFER_LIMIT)) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Некорректный лимит предложений');
    }
    await this.sendList(response, await this.offers.findMany(limit));
  }

  private async indexPremium(request: RouteRequest, response: Response): Promise<void> {
    const city = request.params.city as CityName;
    if (!CITIES.includes(city)) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Неизвестный город');
    }
    await this.sendList(response, await this.offers.findPremium(city));
  }

  private async show(_request: RouteRequest, response: Response): Promise<void> {
    const offer = this.existingOffer.getDocument(response);
    this.ok(response, await this.details(response, offer));
  }

  private async create(request: RouteRequest<OfferBodyDto>, response: Response): Promise<void> {
    const userId = requireSession(response).userId;
    const dto = {...request.body, publishedAt: new Date(request.body.publishedAt)};
    const offer = await this.offers.create(dto, userId);
    this.created(response, await this.details(response, offer));
  }

  private async update(request: RouteRequest<Partial<OfferBodyDto>>, response: Response): Promise<void> {
    const userId = this.requireOwner(response);
    const {publishedAt, ...fields} = request.body;
    const dto: UpdateOfferDto = {...fields, publishedAt: publishedAt === undefined ? undefined : new Date(publishedAt)};
    const offer = await this.offers.updateById(request.params.offerId, userId, dto);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    this.ok(response, await this.details(response, offer));
  }

  private async delete(request: RouteRequest, response: Response): Promise<void> {
    const userId = this.requireOwner(response);
    if (!await this.offers.deleteById(request.params.offerId, userId)) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    this.noContent(response);
  }

  private requireOwner(response: Response) {
    const {userId} = requireSession(response);
    if (!this.existingOffer.getDocument(response).author.equals(userId)) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Можно изменять и удалять только свои предложения');
    }
    return userId;
  }

  private async sendList(response: Response, offers: HydratedDocument<OfferDocument>[]): Promise<void> {
    const userId = getSession(response)?.userId;
    const ids = userId ? await this.favorites.findOfferIds(userId) : [];
    const favoriteIds = new Set(ids.map((id) => id.toHexString()));
    this.ok(response, offers.map((offer) => OfferSummaryResponse.from(offer, favoriteIds.has(offer.id))));
  }

  private async details(response: Response, offer: HydratedDocument<OfferDocument>): Promise<OfferDetailsResponse> {
    const userId = getSession(response)?.userId;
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
