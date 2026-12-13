import {Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {ConfigService} from '../../config/config-service.js';
import {Controller, RouteRequest} from '../../http/controller.js';
import {getSession, RequireSessionMiddleware, requireSession} from '../../http/middleware/session.middleware.js';
import {HttpError} from '../../http/http-error.js';
import {UploadAvatarMiddleware} from '../../http/middleware/upload-avatar.middleware.js';
import {ValidateBodyMiddleware} from '../../http/middleware/validate-body.middleware.js';
import {CreateUserDto} from './dto/create-user.dto.js';
import {UserResponse} from './user.response.js';
import {GUEST_EMAIL, UserService} from './user-service.js';

@injectable()
export class UserController extends Controller {
  private readonly avatarUpload: UploadAvatarMiddleware;

  constructor(
    @inject(UserService) private readonly users: UserService,
    @inject(ConfigService) config: ConfigService,
  ) {
    super();
    const privateRoute = new RequireSessionMiddleware();
    this.avatarUpload = new UploadAvatarMiddleware(config.getAvatarDirectory());
    this.addRoute({method: 'post', path: '/users', middleware: [new ValidateBodyMiddleware(CreateUserDto)], handler: this.create});
    this.addRoute({
      method: 'post',
      path: '/users/me/avatar',
      middleware: [privateRoute, this.avatarUpload],
      handler: this.uploadAvatar,
    });
  }

  private async create(request: RouteRequest<CreateUserDto>, response: Response): Promise<void> {
    if (getSession(response)) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Регистрация доступна только анонимным клиентам');
    }
    if (request.body.email.toLowerCase() === GUEST_EMAIL) {
      throw new HttpError(StatusCodes.CONFLICT, 'Этот email зарезервирован');
    }
    this.created(response, UserResponse.from(await this.users.create(request.body)));
  }

  private async uploadAvatar(request: RouteRequest, response: Response): Promise<void> {
    if (!request.file) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Загрузите файл в поле avatar');
    }

    const fileName = await this.avatarUpload.save(request.file);
    const user = await this.users.updateAvatar(requireSession(response).userId.toHexString(), `/uploads/${fileName}`).catch(async (error: unknown) => {
      await this.avatarUpload.remove(fileName);
      throw error;
    });
    if (!user) {
      await this.avatarUpload.remove(fileName);
      throw new HttpError(StatusCodes.NOT_FOUND, 'Пользователь не найден');
    }
    this.ok(response, UserResponse.from(user));
  }
}
