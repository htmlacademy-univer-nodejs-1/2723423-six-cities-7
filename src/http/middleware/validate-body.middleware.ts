import {ClassConstructor, plainToInstance} from 'class-transformer';
import {validate} from 'class-validator';
import {Request, Response, NextFunction} from 'express';
import {StatusCodes} from 'http-status-codes';
import {HttpError} from '../http-error.js';
import {Middleware} from './middleware.interface.js';

export class ValidateBodyMiddleware implements Middleware {
  constructor(private readonly dto: ClassConstructor<object>, private readonly partial = false) {}

  public async execute(request: Request, _response: Response, next: NextFunction): Promise<void> {
    const body: unknown = request.body;
    if (typeof body !== 'object' || body === null || Array.isArray(body) || Object.keys(body).length === 0) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Ожидается непустой JSON-объект');
    }

    const dto = plainToInstance(this.dto, body);
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
      skipUndefinedProperties: this.partial,
    });
    if (errors.length > 0) {
      throw new HttpError(StatusCodes.BAD_REQUEST, `Некорректные поля: ${errors.map((error) => error.property).join(', ')}`);
    }
    request.body = dto;
    next();
  }
}
