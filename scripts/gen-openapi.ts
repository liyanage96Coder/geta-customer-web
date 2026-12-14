/**
 * `pnpm api:spec` — writes openapi/geta.json from the Zod contract (the single source).
 * `pnpm api:gen` then runs openapi-typescript on it, and `pnpm api:check` fails CI when either
 * generated file is out of date.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { z } from 'zod';
import { routes, problemCodes, type RouteDef } from '../src/contract/routes';
import * as S from '../src/contract/schemas';

const toJson = (schema: z.ZodType, io: 'input' | 'output' = 'output') =>
  z.toJSONSchema(schema, {
    io,
    target: 'openapi-3.0',
    unrepresentable: 'any',
    override: (ctx) => {
      const def = (ctx.zodSchema as unknown as { _zod: { def: { type: string } } })._zod.def;
      if (def.type === 'bigint') {
        Object.assign(ctx.jsonSchema, { type: 'integer', format: 'int64' });
      }
    },
  });

const paths: Record<string, Record<string, unknown>> = {};
for (const r of Object.values(routes) as RouteDef[]) {
  const params = [...r.path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: 'path', required: true, schema: { type: 'string' } }));
  const query = r.query
    ? Object.entries(r.query.shape).map(([name, s]) => {
        const zs = s as z.ZodType;
        return { name, in: 'query', required: !zs.safeParse(undefined).success, schema: toJson(zs, 'input') };
      })
    : [];
  const headers = r.idempotent ? [{ name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string', format: 'uuid' } }] : [];
  const op: Record<string, unknown> = {
    operationId: r.id,
    tags: [r.tag],
    summary: r.summary,
    ...(r.gap ? { description: `**Contract gap:** ${r.gap}`, 'x-geta-gap': true } : {}),
    ...(r.auth !== 'public' ? { security: [{ bearer: [] }] } : { security: [] }),
    parameters: [...params, ...query, ...headers],
    ...(r.body ? { requestBody: { required: true, content: { 'application/json': { schema: toJson(r.body, 'input') } } } } : {}),
    responses: {
      [String(r.status ?? 200)]: r.response
        ? { description: 'OK', content: { 'application/json': { schema: toJson(r.response) } } }
        : { description: 'No content' },
      default: { description: 'Problem', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/Problem' } } } },
    },
  };
  (paths[r.path] ??= {})[r.method.toLowerCase()] = op;
}

const doc = {
  openapi: '3.0.3',
  info: {
    title: 'Geta customer API (client contract)',
    version: '1.0.0',
    description:
      'Generated from src/contract. Money fields ending in `Minor` are int64 minor units (LKR cents). Operations marked x-geta-gap are not in the backend yet.',
  },
  servers: [{ url: '/api/v1' }],
  paths,
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
    schemas: { Problem: toJson(S.Problem) },
  },
  'x-geta-problem-codes': problemCodes,
};

mkdirSync(new URL('../openapi/', import.meta.url), { recursive: true });
writeFileSync(new URL('../openapi/geta.json', import.meta.url), JSON.stringify(doc, null, 2) + '\n');
console.log(`openapi/geta.json: ${Object.keys(paths).length} paths`);
