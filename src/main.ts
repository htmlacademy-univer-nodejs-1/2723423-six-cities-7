import 'reflect-metadata';
import {Application} from './app/application.js';
import {container} from './container.js';
import {LoggerService} from './logger/logger-service.js';

async function bootstrap(): Promise<void> {
  await container.get(Application).init();
}

bootstrap().catch((error: unknown) => {
  container.get(LoggerService).error(`Ошибка запуска: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
