import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';

type JsonSchema = Record<string, unknown>;

const toSchema = (schema: z.ZodType): JsonSchema =>
  z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });

/** Documents a request body in Swagger from the same Zod schema used for validation. */
export const ApiZodBody = (schema: z.ZodType) => ApiBody({ schema: toSchema(schema) });

/** Documents query parameters from a Zod object schema. */
export function ApiZodQuery(schema: z.ZodObject) {
  const json = toSchema(schema) as { properties?: Record<string, JsonSchema>; required?: string[] };
  return applyDecorators(
    ...Object.entries(json.properties ?? {}).map(([name, prop]) =>
      ApiQuery({ name, required: json.required?.includes(name) ?? false, schema: prop }),
    ),
  );
}
