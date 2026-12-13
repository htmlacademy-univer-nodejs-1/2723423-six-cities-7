import {Response} from 'express';
import {inject, injectable} from 'inversify';
import {StatusCodes} from 'http-status-codes';
import {Controller, RouteRequest} from '../../http/controller.js';
import {RequireSessionMiddleware, requireSession} from '../../http/middleware/session.middleware.js';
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
    const privateRoute = new RequireSessionMiddleware();
    this.addRoute({method: 'post', path: '/auth/login', middleware: [new ValidateBodyMiddleware(LoginUserDto)], handler: this.login});
    this.addRoute({method: 'get', path: '/auth/status', middleware: [privateRoute], handler: this.show});
    this.addRoute({method: 'delete', path: '/auth/logout', middleware: [privateRoute], handler: this.delete});
  }

  private async login(request: RouteRequest<LoginUserDto>, response: Response): Promise<void> {
    const user = await this.users.authenticate(request.body);
    if (!user) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Неверный email или пароль');
    }
    response.set('Cache-Control', 'no-store');
    this.ok(response, {token: this.auth.start(user._id)});
  }

  private async show(_request: RouteRequest, response: Response): Promise<void> {
    const {userId} = requireSession(response);
    const user = await this.users.findById(userId.toHexString());
    if (!user) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Пользователь не найден');
    }
    this.ok(response, UserResponse.from(user));
  }

  private async delete(_request: RouteRequest, response: Response): Promise<void> {
    this.auth.end(requireSession(response).token);
    this.noContent(response);
  }
}
