import {Response} from 'express';
import {inject, injectable} from 'inversify';
import {StatusCodes} from 'http-status-codes';
import {Controller, RouteRequest} from '../../http/controller.js';
import {HttpError} from '../../http/http-error.js';
import {ObjectIdMiddleware} from '../../http/middleware/object-id.middleware.js';
import {OfferSummaryResponse} from '../offer/offer.response.js';
import {OfferService} from '../offer/offer-service.js';
import {GUEST_EMAIL, UserService} from '../user/user-service.js';
import {FavoriteService} from './favorite-service.js';

@injectable()
export class FavoriteController extends Controller {
  constructor(
    @inject(FavoriteService) private readonly favorites: FavoriteService,
    @inject(OfferService) private readonly offers: OfferService,
    @inject(UserService) private readonly users: UserService,
  ) {
    super();
    const offerId = new ObjectIdMiddleware('offerId');
    this.addRoute({method: 'get', path: '/favorites', handler: this.index});
    this.addRoute({method: 'put', path: '/favorites/:offerId', middleware: [offerId], handler: this.create});
    this.addRoute({method: 'delete', path: '/favorites/:offerId', middleware: [offerId], handler: this.delete});
  }

  private async index(_request: RouteRequest, response: Response): Promise<void> {
    const userId = response.locals.userId ?? (await this.users.findByEmail(GUEST_EMAIL))?._id;
    const offers = userId ? await this.favorites.findForUser(userId) : [];
    this.ok(response, offers.map((offer) => OfferSummaryResponse.from(offer, true)));
  }

  private async create(request: RouteRequest, response: Response): Promise<void> {
    const offer = await this.offers.findById(request.params.offerId);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    const userId = response.locals.userId ?? (await this.users.getGuest())._id;
    if (!await this.favorites.add({userId, offerId: offer._id})) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    this.ok(response, OfferSummaryResponse.from(offer, true));
  }

  private async delete(request: RouteRequest, response: Response): Promise<void> {
    const offer = await this.offers.findById(request.params.offerId);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    const userId = response.locals.userId ?? (await this.users.findByEmail(GUEST_EMAIL))?._id;
    if (userId) {
      await this.favorites.remove(userId, offer._id);
    }
    this.noContent(response);
  }
}
