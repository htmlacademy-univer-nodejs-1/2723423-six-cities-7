import {Router, Request, Response} from 'express';
import asyncHandler from 'express-async-handler';
import {StatusCodes} from 'http-status-codes';
import {Middleware} from './middleware/middleware.interface.js';

export type RouteRequest<Body = unknown> = Request<Record<string, string>, unknown, Body>;

export interface Route<Body = unknown> {
  method: 'get' | 'post' | 'patch' | 'put' | 'delete';
  path: string;
  middleware?: Middleware[];
  handler: (request: RouteRequest<Body>, response: Response) => Promise<void>;
}

export interface ControllerInterface {
  readonly router: Router;
}

export abstract class Controller implements ControllerInterface {
  public readonly router = Router();

  protected addRoute<Body>(route: Route<Body>): void {
    const middleware = (route.middleware ?? []).map((item) => asyncHandler(async (request, response, next) => {
      await item.execute(request, response, next);
    }));
    this.router[route.method](route.path, ...middleware, asyncHandler(route.handler.bind(this)));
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
}
