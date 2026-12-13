import {Response} from 'express';
import {inject, injectable} from 'inversify';
import {StatusCodes} from 'http-status-codes';
import {Controller, RouteRequest} from '../../http/controller.js';
import {HttpError} from '../../http/http-error.js';
import {ValidateBodyMiddleware} from '../../http/middleware/validate-body.middleware.js';
import {LoginUserDto} from '../user/dto/login-user.dto.js';
import {UserResponse} from '../user/user.response.js';
import {UserService} from '../user/user-service.js';
import {AuthService} from './auth-service.js';

@injectable()
export class AuthController extends Controller {
  constructor(
    @inject(AuthService) private readonly auth: AuthService,
    @inject(UserService) private readonly users: UserService,
  ) {
    super();
    this.addRoute({method: 'post', path: '/auth/login', middleware: [new ValidateBodyMiddleware(LoginUserDto)], handler: this.login});
    this.addRoute({method: 'get', path: '/auth/status', handler: this.show});
    this.addRoute({method: 'delete', path: '/auth/logout', handler: this.delete});
  }

  private async login(request: RouteRequest<LoginUserDto>, response: Response): Promise<void> {
    const user = await this.users.authenticate(request.body);
    if (!user) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Неверный email или пароль');
    }
    this.ok(response, {token: this.auth.start(user._id)});
  }

  private async show(_request: RouteRequest, response: Response): Promise<void> {
    const userId = response.locals.userId;
    const user = userId ? await this.users.findById(userId.toHexString()) : await this.users.getGuest();
    if (!user) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Пользователь не найден');
    }
    this.ok(response, UserResponse.from(user));
  }

  private async delete(_request: RouteRequest, response: Response): Promise<void> {
    if (response.locals.sessionId) {
      this.auth.end(response.locals.sessionId);
    }
    this.noContent(response);
  }
}
