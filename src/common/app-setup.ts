import { BadRequestException, INestApplication, ValidationPipe } from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { HttpExceptionFilter } from './filters/http-exception.filter';

interface FieldError {
  field: string;
  errors: string[];
}

/** Flattens (nested) class-validator errors into [{ field, errors[] }]. */
function flattenValidationErrors(errors: ValidationError[], parent = ''): FieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own: FieldError[] = error.constraints ? [{ field, errors: Object.values(error.constraints) }] : [];
    return [...own, ...flattenValidationErrors(error.children ?? [], field)];
  });
}

/**
 * Global prefix, ValidationPipe, and the uniform error filter.
 * Called by main.ts AND by the e2e tests, so tests exercise the exact production configuration.
 */
export function configureGlobalApp(app: INestApplication): void {
  app.setGlobalPrefix('api');

  // Strip unknown props, reject non-whitelisted ones, transform payloads to DTO types
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors: ValidationError[]) =>
        new BadRequestException({
          message: 'Validation failed',
          details: flattenValidationErrors(errors),
        }),
    }),
  );

  // Uniform error envelope
  app.useGlobalFilters(new HttpExceptionFilter());
}
