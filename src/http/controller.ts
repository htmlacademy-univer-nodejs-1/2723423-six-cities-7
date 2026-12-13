import {Router, Request, Response} from 'express';
import asyncHandler from 'express-async-handler';
import {StatusCodes} from 'http-status-codes';
import {Types} from 'mongoose';
import {HttpError} from './http-error.js';

export interface Route<Body = unknown> {
  method: 'get' | 'post' | 'patch' | 'put' | 'delete';
  path: string;
  handler: (request: Request<Record<string, string>, unknown, Body>, response: Response) => Promise<void>;
}

export interface ControllerInterface {
  readonly router: Router;
}

export abstract class Controller implements ControllerInterface {
  public readonly router = Router();

  protected addRoute<Body>(route: Route<Body>): void {
    this.router[route.method](route.path, asyncHandler(route.handler.bind(this)));
  }

  protected ok(response: Response, body: unknown): void {
    response.status(StatusCodes.OK).json(body);
  }

  protected created(response: Response, body: unknown): void {
    response.status(StatusCodes.CREATED).json(body);
  }

  protected noContent(response: Response): void {
    response.status(StatusCodes.NO_CONTENT).end();
  }

  protected requireUser(response: Response): Types.ObjectId {
    const userId = response.locals.userId as Types.ObjectId | undefined;
    if (!userId) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Требуется авторизация');
    }
    return userId;
  }
}
