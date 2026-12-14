/**
 * `pnpm docs:contract` — writes docs/CLIENT_CONTRACT.md from src/contract: every endpoint, the
 * STOMP destinations, problem codes, and the gaps the backend still has to close. Hand this to the
 * backend team and the Flutter app; it is regenerated, never edited by hand.
 */
import { writeFileSync } from 'node:fs';
import { z } from 'zod';
import { destinations, problemCodes, routes, type RouteDef } from '../src/contract/routes';
import { GAP } from '../src/contract/schemas';

const rs = Object.values(routes) as RouteDef[];
const tags = [...new Set(rs.map((r) => r.tag))];

function fieldGaps(schema: z.ZodType | undefined, prefix = ''): string[] {
  if (!schema) return [];
  const out: string[] = [];
  const json = z.toJSONSchema(schema, { unrepresentable: 'any', io: 'output' }) as {
    properties?: Record<string, { description?: string }>;
    items?: { properties?: Record<string, { description?: string }> };
  };
  const props = json.properties ?? json.items?.properties ?? {};
  for (const [k, v] of Object.entries(props)) if (v.description?.startsWith(GAP)) out.push(`\`${prefix}${k}\`: ${v.description.slice(GAP.length)}`);
  return out;
}

let md = `# Geta client contract

Generated from \`src/contract\` by \`pnpm docs:contract\`. Do not edit by hand.

Base path \`/api/v1\`. JSON, camelCase. Money fields end in \`Minor\` and are integer minor units
(LKR cents), int64 on the wire. Errors are \`application/problem+json\` with a lowercase \`code\`
and a \`requestId\`. Lists page with \`limit\`/\`offset\` and \`hasMore\`. Mutations marked
**idempotent** require an \`Idempotency-Key\` header; the same key and body replay the first answer
(\`idempotent-replay: true\`), a different body is \`409 idempotency_mismatch\`.
Clients send \`X-Geta-Channel: web | ios | android\`.

Rows marked **gap** are not in the backend yet.

`;

for (const t of tags) {
  md += `## ${t}\n\n| | Method | Path | Auth | What |\n| --- | --- | --- | --- | --- |\n`;
  for (const r of rs.filter((x) => x.tag === t))
    md += `| ${r.gap ? '**gap**' : ''} | ${r.method} | \`${r.path}\` | ${r.auth}${r.idempotent ? ', idempotent' : ''} | ${r.summary}${r.gap ? `. _${r.gap}_` : ''} |\n`;
  md += '\n';
}

md += `## Realtime (STOMP over WebSocket)\n\nConnect to \`/ws\` with \`Authorization: Bearer <access token>\` in the CONNECT frame. Every message is \`{ topic, data }\`; \`data.version\` lets clients drop stale events. After any reconnect, refetch over REST: never assume every event arrived.\n\n| | Destination | Who | Carries |\n| --- | --- | --- | --- |\n`;
for (const d of destinations)
  md += `| ${'gap' in d && d.gap ? '**gap**' : ''} | \`${d.destination}\` | ${d.who} | ${d.carries}${'gap' in d && d.gap ? `. _${d.gap}_` : ''} |\n`;

md += `\n## Problem codes\n\n| Code | Status | Meaning |\n| --- | --- | --- |\n`;
for (const [k, v] of Object.entries(problemCodes)) md += `| \`${k}\` | ${v.status} | ${v.meaning} |\n`;

md += `\n## Field gaps\n\nFields the clients read that the backend does not return yet.\n\n`;
for (const r of rs) {
  const g = [...fieldGaps(r.response), ...fieldGaps(r.body, 'body.')];
  if (g.length) md += `**${r.method} ${r.path}**\n${g.map((x) => `- ${x}`).join('\n')}\n\n`;
}

writeFileSync(new URL('../docs/CLIENT_CONTRACT.md', import.meta.url), md);
console.log(`docs/CLIENT_CONTRACT.md: ${rs.length} endpoints, ${destinations.length} destinations`);
