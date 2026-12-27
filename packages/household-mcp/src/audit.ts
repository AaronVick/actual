import { appendFileSync } from 'node:fs';

export function audit(path: string, entry: Record<string, unknown>): void {
  appendFileSync(
    path,
    `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`,
  );
}
