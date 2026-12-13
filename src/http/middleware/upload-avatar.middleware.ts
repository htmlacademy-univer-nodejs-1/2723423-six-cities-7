import {mkdir, writeFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {extension} from 'mime-types';
import multer from 'multer';
import {nanoid} from 'nanoid';
import {HttpError} from '../http-error.js';
import {Middleware} from './middleware.interface.js';

const signatures = new Map([
  ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff])],
  ['image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
]);

export class UploadAvatarMiddleware implements Middleware {
  private readonly receive = multer({
    storage: multer.memoryStorage(),
    limits: {fileSize: 5 * 1024 * 1024, files: 1, fields: 0},
  }).single('avatar');

  constructor(private readonly directory: string) {}

  public async execute(request: Request, response: Response, next: NextFunction): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.receive(request, response, (error?: unknown) => {
        if (!error) {
          resolve();
        } else if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
          reject(new HttpError(StatusCodes.REQUEST_TOO_LONG, 'Размер аватара не должен превышать 5 МБ'));
        } else {
          reject(new HttpError(StatusCodes.BAD_REQUEST, 'Ожидается один файл в поле avatar'));
        }
      });
    });

    const file = request.file;
    const signature = file && signatures.get(file.mimetype);
    if (!file || !signature || !file.buffer.subarray(0, signature.length).equals(signature)) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Загрузите JPG или PNG в поле avatar');
    }
    next();
  }

  public async save(file: Express.Multer.File): Promise<string> {
    const fileName = `${nanoid()}.${extension(file.mimetype)}`;
    await mkdir(this.directory, {recursive: true});
    await writeFile(join(this.directory, fileName), file.buffer, {flag: 'wx'});
    return fileName;
  }

  public async remove(fileName: string): Promise<void> {
    await rm(join(this.directory, fileName), {force: true});
  }
}
