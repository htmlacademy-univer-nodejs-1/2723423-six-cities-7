import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {AuthService, Session} from '../../modules/auth/auth-service.js';
import {HttpError} from '../http-error.js';
import {Middleware} from './middleware.interface.js';

export function getSession(response: Response): Session | undefined {
  return response.locals.session as Session | undefined;
}

export function requireSession(response: Response): Session {
  const session = getSession(response);
  if (!session) {
    throw new HttpError(StatusCodes.UNAUTHORIZED, 'Требуется авторизация');
  }
  return session;
}

@injectable()
export class SessionMiddleware implements Middleware {
  constructor(@inject(AuthService) private readonly auth: AuthService) {}

  public execute(request: Request, response: Response, next: NextFunction): void {
    response.vary('Authorization');
    const header = request.get('Authorization');
    if (header !== undefined) {
      const token = /^Bearer (\S+)$/i.exec(header)?.[1];
      const session = token && this.auth.read(token);
      if (!session) {
        throw new HttpError(StatusCodes.UNAUTHORIZED, 'Недействительный токен');
      }
      response.set('Cache-Control', 'no-store');
      response.locals.session = session;
    }
    next();
  }
}

export class RequireSessionMiddleware implements Middleware {
  public execute(_request: Request, response: Response, next: NextFunction): void {
    requireSession(response);
    next();
  }
}
