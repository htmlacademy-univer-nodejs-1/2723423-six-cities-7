import {HydratedDocument} from 'mongoose';
import {OfferDocument} from '../offer/offer.model.js';
import {Response} from 'express';
import {inject, injectable} from 'inversify';
import {StatusCodes} from 'http-status-codes';
import {Controller, RouteRequest} from '../../http/controller.js';
import {RequireSessionMiddleware, requireSession} from '../../http/middleware/session.middleware.js';
import {HttpError} from '../../http/http-error.js';
import {DocumentExistsMiddleware} from '../../http/middleware/document-exists.middleware.js';
import {ObjectIdMiddleware} from '../../http/middleware/object-id.middleware.js';
import {OfferSummaryResponse} from '../offer/offer.response.js';
import {OfferService} from '../offer/offer-service.js';
import {FavoriteService} from './favorite-service.js';

@injectable()
export class FavoriteController extends Controller {
  private readonly existingOffer: DocumentExistsMiddleware<HydratedDocument<OfferDocument>>;
  constructor(
    @inject(FavoriteService) private readonly favorites: FavoriteService,
    @inject(OfferService) private readonly offers: OfferService,
  ) {
    super();
    const privateRoute = new RequireSessionMiddleware();
    const offerId = new ObjectIdMiddleware('offerId');
    this.existingOffer = new DocumentExistsMiddleware(this.offers, 'offerId', 'Предложение не найдено');
    this.addRoute({method: 'get', path: '/favorites', middleware: [privateRoute], handler: this.index});
    this.addRoute({method: 'put', path: '/favorites/:offerId', middleware: [privateRoute, offerId, this.existingOffer], handler: this.create});
    this.addRoute({method: 'delete', path: '/favorites/:offerId', middleware: [privateRoute, offerId, this.existingOffer], handler: this.delete});
  }

  private async index(_request: RouteRequest, response: Response): Promise<void> {
    const userId = requireSession(response).userId;
    const offers = await this.favorites.findForUser(userId);
    this.ok(response, offers.map((offer) => OfferSummaryResponse.from(offer, true)));
  }

  private async create(_request: RouteRequest, response: Response): Promise<void> {
    const offer = this.existingOffer.getDocument(response);
    const userId = requireSession(response).userId;
    if (!await this.favorites.add({userId, offerId: offer._id})) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    this.ok(response, OfferSummaryResponse.from(offer, true));
  }

  private async delete(_request: RouteRequest, response: Response): Promise<void> {
    const offer = this.existingOffer.getDocument(response);
    const userId = requireSession(response).userId;
    await this.favorites.remove(userId, offer._id);
    this.noContent(response);
  }
}
