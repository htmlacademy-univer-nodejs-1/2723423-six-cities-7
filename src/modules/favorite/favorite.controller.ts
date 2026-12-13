import {inject, injectable} from 'inversify';
import {StatusCodes} from 'http-status-codes';
import {Controller} from '../../http/controller.js';
import {HttpError} from '../../http/http-error.js';
import {OfferSummaryResponse} from '../offer/offer.response.js';
import {OfferService} from '../offer/offer-service.js';
import {FavoriteService} from './favorite-service.js';

@injectable()
export class FavoriteController extends Controller {
  constructor(@inject(FavoriteService) favorites: FavoriteService, @inject(OfferService) offers: OfferService) {
    super();
    this.addRoute({
      method: 'get', path: '/favorites',
      handler: async (_request, response) => {
        const items = await favorites.findForUser(this.requireUser(response));
        this.ok(response, items.map((offer) => OfferSummaryResponse.from(offer, true)));
      },
    });
    this.addRoute({
      method: 'put', path: '/favorites/:offerId',
      handler: async (request, response) => {
        const userId = this.requireUser(response);
        const offer = await offers.findById(request.params.offerId);
        if (!offer || !await favorites.add({userId, offerId: offer._id})) {
          throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
        }
        this.ok(response, OfferSummaryResponse.from(offer, true));
      },
    });
    this.addRoute({
      method: 'delete', path: '/favorites/:offerId',
      handler: async (request, response) => {
        const userId = this.requireUser(response);
        const offer = await offers.findById(request.params.offerId);
        if (!offer) {
          throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
        }
        await favorites.remove(userId, offer._id);
        this.noContent(response);
      },
    });
  }
}
