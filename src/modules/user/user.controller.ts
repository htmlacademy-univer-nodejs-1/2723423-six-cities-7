import {Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {Controller, RouteRequest} from '../../http/controller.js';
import {HttpError} from '../../http/http-error.js';
import {ValidateBodyMiddleware} from '../../http/middleware/validate-body.middleware.js';
import {CreateUserDto} from './dto/create-user.dto.js';
import {UserResponse} from './user.response.js';
import {GUEST_EMAIL, UserService} from './user-service.js';

@injectable()
export class UserController extends Controller {
  constructor(@inject(UserService) private readonly users: UserService) {
    super();
    this.addRoute({method: 'post', path: '/users', middleware: [new ValidateBodyMiddleware(CreateUserDto)], handler: this.create});
  }

  private async create(request: RouteRequest<CreateUserDto>, response: Response): Promise<void> {
    if (request.body.email.toLowerCase() === GUEST_EMAIL) {
      throw new HttpError(StatusCodes.CONFLICT, 'Этот email зарезервирован');
    }
    this.created(response, UserResponse.from(await this.users.create(request.body)));
  }
}
