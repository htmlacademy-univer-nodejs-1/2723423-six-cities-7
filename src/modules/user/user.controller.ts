import {inject, injectable} from 'inversify';
import {StatusCodes} from 'http-status-codes';
import {Controller} from '../../http/controller.js';
import {HttpError} from '../../http/http-error.js';
import {CreateUserDto} from './dto/create-user.dto.js';
import {UserResponse} from './user.response.js';
import {UserService} from './user-service.js';

@injectable()
export class UserController extends Controller {
  constructor(@inject(UserService) users: UserService) {
    super();
    this.addRoute<CreateUserDto>({
      method: 'post', path: '/users',
      handler: async (request, response) => {
        if (response.locals.userId) {
          throw new HttpError(StatusCodes.FORBIDDEN, 'Регистрация доступна анонимным клиентам');
        }
        this.created(response, UserResponse.from(await users.create(request.body)));
      },
    });
  }
}
