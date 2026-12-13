import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {HttpError} from '../http-error.js';
import {Middleware} from './middleware.interface.js';

export interface DocumentLookup<Document> {
  findById(id: string): Promise<Document | null>;
}

export class DocumentExistsMiddleware<Document> implements Middleware {
  constructor(
    private readonly service: DocumentLookup<Document>,
    private readonly parameter: string,
    private readonly notFoundMessage: string,
  ) {}

  public async execute(request: Request, response: Response, next: NextFunction): Promise<void> {
    const document = await this.service.findById(request.params[this.parameter]);
    if (document === null) {
      throw new HttpError(StatusCodes.NOT_FOUND, this.notFoundMessage);
    }
    response.locals[this.parameter] = document;
    next();
  }

  public getDocument(response: Response): Document {
    return response.locals[this.parameter] as Document;
  }
}
