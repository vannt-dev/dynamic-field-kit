import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'svelte/compiler';
import { describe, expect, it } from 'vitest';

// svelte-package strips TypeScript from the <script> only; what stands in the
// markup is published as written. Svelte before 5.14.3 cannot compile a type
// annotation there (a typed snippet parameter), so an app on an older Svelte 5
// could not build. Casts (`value as string`) compile on every Svelte 5.
const SRC = join(__dirname, '..', 'src');

const components = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.svelte'))
  .sort();

function annotations(node: unknown, source: string): string[] {
  if (Array.isArray(node)) {
    return node.flatMap((child) => annotations(child, source));
  }
  if (!node || typeof node !== 'object') {
    return [];
  }
  const { type, start, end } = node as Record<string, unknown>;
  if (type === 'TSTypeAnnotation') {
    return [source.slice(start as number, end as number)];
  }
  return Object.values(node).flatMap((child) => annotations(child, source));
}

describe('published markup', () => {
  it('finds the components', () => {
    expect(components.length).toBeGreaterThan(10);
  });

  it.each(components)(
    '%s has no type annotation outside its script',
    (file) => {
      const source = readFileSync(join(SRC, file), 'utf8');
      const { fragment } = parse(source, { modern: true });
      expect(annotations(fragment, source)).toEqual([]);
    },
  );
});
