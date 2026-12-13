import {inject, injectable} from 'inversify';
import {StatusCodes} from 'http-status-codes';
import {Controller} from '../../http/controller.js';
import {HttpError} from '../../http/http-error.js';
import {LoginUserDto} from '../user/dto/login-user.dto.js';
import {UserResponse} from '../user/user.response.js';
import {UserService} from '../user/user-service.js';
import {AuthService} from './auth-service.js';

type LoginResponse = {token: string};

@injectable()
export class AuthController extends Controller {
  constructor(@inject(AuthService) auth: AuthService, @inject(UserService) users: UserService) {
    super();
    this.addRoute<LoginUserDto>({
      method: 'post', path: '/auth/login',
      handler: async (request, response) => {
        const user = await users.authenticate(request.body);
        if (!user) {
          throw new HttpError(StatusCodes.UNAUTHORIZED, 'Неверный email или пароль');
        }
        const body: LoginResponse = {token: auth.start(user._id)};
        this.ok(response, body);
      },
    });
    this.addRoute({
      method: 'get', path: '/auth/status',
      handler: async (_request, response) => {
        const user = await users.findById(this.requireUser(response).toHexString());
        if (!user) {
          throw new HttpError(StatusCodes.UNAUTHORIZED, 'Пользователь не найден');
        }
        this.ok(response, UserResponse.from(user));
      },
    });
    this.addRoute({
      method: 'delete', path: '/auth/logout',
      handler: async (_request, response) => {
        this.requireUser(response);
        auth.end(response.locals.sessionId);
        this.noContent(response);
      },
    });
  }
}
