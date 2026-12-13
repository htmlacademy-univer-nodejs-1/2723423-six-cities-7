import {ErrorRequestHandler} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import mongoose from 'mongoose';
import {LoggerService} from '../logger/logger-service.js';
import {HttpError} from './http-error.js';

@injectable()
export class ExceptionFilter {
  constructor(@inject(LoggerService) private readonly logger: LoggerService) {}

  public readonly handle: ErrorRequestHandler = (error: unknown, request, response, next) => {
    const failure = this.toHttpError(error);
    this.logger.error(`${request.method} ${request.path} ${failure.status}: ${error instanceof Error ? error.message : String(error)}`);
    if (response.headersSent) {
      next(error);
      return;
    }
    if (failure.status === StatusCodes.UNAUTHORIZED) {
      response.set('WWW-Authenticate', 'Bearer');
    }
    response.status(failure.status).json({message: failure.message});
  };

  private toHttpError(error: unknown): HttpError {
    if (error instanceof HttpError) {
      return error;
    }
    if (error instanceof mongoose.Error.CastError || error instanceof mongoose.Error.ValidationError) {
      return new HttpError(StatusCodes.BAD_REQUEST, 'Некорректные данные запроса');
    }
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      return new HttpError(StatusCodes.CONFLICT, 'Запись с такими данными уже существует');
    }
    if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number'
      && Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
      return new HttpError(error.status, 'Ошибка запроса');
    }
    return new HttpError(StatusCodes.INTERNAL_SERVER_ERROR, 'Внутренняя ошибка сервера');
  }
}
