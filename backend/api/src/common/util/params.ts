import { HttpStatus, ParseUUIDPipe } from '@nestjs/common';

/** Validates `:id` style route parameters as UUIDs (400 instead of a database error). */
export const uuid = () => new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.BAD_REQUEST });
