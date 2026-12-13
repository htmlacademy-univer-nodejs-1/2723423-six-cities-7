import express from 'express';
import {fileURLToPath} from 'node:url';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {ConfigService} from '../config/config-service.js';
import {DatabaseService} from '../database/database-service.js';
import {ExceptionFilter} from '../http/exception-filter.js';
import {HttpError} from '../http/http-error.js';
import {LoggerService} from '../logger/logger-service.js';
import {AuthController} from '../modules/auth/auth.controller.js';
import {AuthService} from '../modules/auth/auth-service.js';
import {CommentController} from '../modules/comment/comment.controller.js';
import {FavoriteController} from '../modules/favorite/favorite.controller.js';
import {OfferController} from '../modules/offer/offer.controller.js';
import {UserController} from '../modules/user/user.controller.js';

@injectable()
export class Application {
  private readonly app = express();

  constructor(
    @inject(LoggerService) private readonly logger: LoggerService,
    @inject(ConfigService) private readonly config: ConfigService,
    @inject(DatabaseService) private readonly database: DatabaseService,
    @inject(ExceptionFilter) private readonly exceptionFilter: ExceptionFilter,
    @inject(AuthService) private readonly auth: AuthService,
    @inject(AuthController) private readonly authController: AuthController,
    @inject(UserController) private readonly userController: UserController,
    @inject(OfferController) private readonly offerController: OfferController,
    @inject(CommentController) private readonly commentController: CommentController,
    @inject(FavoriteController) private readonly favoriteController: FavoriteController,
  ) {}

  public async init(): Promise<void> {
    this.registerMiddleware();
    this.app.use('/api', this.authController.router, this.userController.router, this.offerController.router, this.commentController.router, this.favoriteController.router);
    this.app.use((_request, _response, next) => {
      next(new HttpError(StatusCodes.NOT_FOUND, 'Маршрут не найден'));
    });
    this.app.use(this.exceptionFilter.handle);

    try {
      await this.database.connect(this.config.getDatabaseUri());
      await new Promise<void>((resolve, reject) => {
        const server = this.app.listen(this.config.getPort(), () => {
          server.off('error', reject);
          const address = server.address();
          const port = typeof address === 'object' && address ? address.port : this.config.getPort();
          this.logger.info(`HTTP-сервер запущен на порту ${port}`);
          resolve();
        });
        server.once('error', reject);
      });
    } catch (error) {
      await this.database.disconnect();
      throw error;
    }
  }

  private registerMiddleware(): void {
    this.app.use('/uploads', express.static(this.config.getAvatarDirectory(), {
      index: false,
      redirect: false,
      setHeaders: (response) => response.setHeader('X-Content-Type-Options', 'nosniff'),
    }));
    this.app.get('/assets/default-avatar.svg', (_request, response) => {
      response.sendFile(fileURLToPath(new URL('../../markup/img/avatar.svg', import.meta.url)));
    });
    this.app.use(express.json());
    this.app.use('/api', (request, response, next) => {
      const header = request.get('Authorization');
      if (header !== undefined) {
        const token = /^Bearer (\S+)$/i.exec(header)?.[1];
        const session = token && this.auth.read(token);
        if (!session) {
          next(new HttpError(StatusCodes.UNAUTHORIZED, 'Недействительный токен'));
          return;
        }
        response.locals.userId = session.userId;
        response.locals.sessionId = session.id;
      }
      next();
    });
  }
}
