import {Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {Types} from 'mongoose';
import {Controller, RouteRequest} from '../../http/controller.js';
import {HttpError} from '../../http/http-error.js';
import {ObjectIdMiddleware} from '../../http/middleware/object-id.middleware.js';
import {ValidateBodyMiddleware} from '../../http/middleware/validate-body.middleware.js';
import {OfferService} from '../offer/offer-service.js';
import {UserResponse} from '../user/user.response.js';
import {UserService} from '../user/user-service.js';
import {CreateCommentDto} from './dto/create-comment.dto.js';
import {CommentResponse} from './comment.response.js';
import {CommentService} from './comment-service.js';

@injectable()
export class CommentController extends Controller {
  constructor(
    @inject(CommentService) private readonly comments: CommentService,
    @inject(OfferService) private readonly offers: OfferService,
    @inject(UserService) private readonly users: UserService,
  ) {
    super();
    const path = '/offers/:offerId/comments';
    const offerId = new ObjectIdMiddleware('offerId');
    this.addRoute({method: 'get', path, middleware: [offerId], handler: this.index});
    this.addRoute({method: 'post', path, middleware: [offerId, new ValidateBodyMiddleware(CreateCommentDto)], handler: this.create});
  }

  private async index(request: RouteRequest, response: Response): Promise<void> {
    const offer = await this.offers.findById(request.params.offerId);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    const comments = await this.comments.findLatest(offer._id);
    const authorIds = [...new Set(comments.map((comment) => comment.author.toHexString()))];
    const authors = new Map(await Promise.all(authorIds.map(async (id) => [id, await this.findAuthor(id)] as const)));
    this.ok(response, comments.map((comment) => {
      const author = authors.get(comment.author.toHexString());
      if (!author) {
        throw new Error('Автор комментария отсутствует');
      }
      return CommentResponse.from(comment, author);
    }));
  }

  private async create(request: RouteRequest<CreateCommentDto>, response: Response): Promise<void> {
    const offer = await this.offers.findById(request.params.offerId);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    const userId = response.locals.userId as Types.ObjectId | undefined;
    const author = userId ? await this.findAuthor(userId.toHexString()) : UserResponse.from(await this.users.getGuest());
    const comment = await this.comments.create(offer._id, new Types.ObjectId(author.id), request.body);
    if (!comment) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    this.created(response, CommentResponse.from(comment, author));
  }

  private async findAuthor(id: string): Promise<UserResponse> {
    const author = await this.users.findById(id);
    if (!author) {
      throw new Error('Автор комментария отсутствует');
    }
    return UserResponse.from(author);
  }
}
