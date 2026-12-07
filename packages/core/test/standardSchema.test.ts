import { type } from 'arktype';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { fieldsFromStandardSchema } from '../src/standardSchema';
import type { FieldDescription } from '../src/types';

function field(fields: FieldDescription[], name: string): FieldDescription {
  const found = fields.find((item) => item.name === name);
  if (!found) {
    throw new Error(`no field named ${name}`);
  }
  return found;
}

const shape = (fields: FieldDescription[]) =>
  fields.map((item) => [item.name, item.type, item.required ?? false]);

describe('fieldsFromStandardSchema with a real Zod 4 schema', () => {
  const signup = z.object({
    name: z.string().min(2),
    email: z.email(),
    age: z.int().min(18).optional(),
    role: z.enum(['admin', 'user']).default('user'),
    agree: z.boolean(),
  });

  it('builds the fields, defaults and validators from its JSON Schema', () => {
    const { fields, defaults, warnings } = fieldsFromStandardSchema(signup);

    expect(warnings).toEqual([]);
    // The input side: a field with a default may be left out, so it is not required.
    expect(shape(fields)).toEqual([
      ['name', 'text', true],
      ['email', 'email', true],
      ['age', 'number', false],
      ['role', 'select', false],
      ['agree', 'checkbox', true],
    ]);
    expect(defaults).toEqual({ role: 'user' });
    expect(field(fields, 'role').options).toEqual([
      { label: 'admin', value: 'admin' },
      { label: 'user', value: 'user' },
    ]);
    expect(field(fields, 'name').validate?.('a', {})).toEqual([
      'Minimum length is 2',
    ]);
    expect(field(fields, 'age').validate?.(17, {})).toEqual([
      'Minimum value is 18',
    ]);
  });

  it('reads the output side when asked', () => {
    const { fields } = fieldsFromStandardSchema(signup, { io: 'output' });

    expect(field(fields, 'role').required).toBe(true);
  });

  it('merges overrides over the generated fields', () => {
    const { fields } = fieldsFromStandardSchema(signup, {
      overrides: { name: { label: 'Full name' } },
    });

    expect(field(fields, 'name').label).toBe('Full name');
  });

  it('passes libraryOptions to the converter', () => {
    const withDate = z.object({ name: z.string(), at: z.date() });

    const { fields, warnings } = fieldsFromStandardSchema(withDate, {
      libraryOptions: { unrepresentable: 'any' },
    });

    expect(fields.map((item) => item.name)).toEqual(['name']);
    expect(warnings.map((warning) => warning.path)).toEqual(['at']);
  });

  it('wraps the error of a schema the library cannot convert', () => {
    const withDate = z.object({ at: z.date() });

    let thrown: unknown;
    try {
      fieldsFromStandardSchema(withDate);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toMatch(
      /^fieldsFromStandardSchema: the zod schema could not be converted to JSON Schema: .*Date cannot be represented/,
    );
    expect((thrown as { cause?: unknown }).cause).toBeInstanceOf(Error);
  });

  it('throws when the schema is not an object with properties', () => {
    expect(() => fieldsFromStandardSchema(z.string())).toThrow(
      'fieldsFromStandardSchema: the zod schema is not an object with "properties", so it has no fields',
    );
  });
});

describe('fieldsFromStandardSchema with a real ArkType schema', () => {
  it('builds the fields, defaults and validators from its JSON Schema', () => {
    const contact = type({
      name: 'string >= 2',
      'email?': 'string.email',
      role: ["'admin' | 'user'", '=', 'user'],
      contacts: type({ phone: 'string' }).array(),
    });

    const { fields, defaults, warnings } = fieldsFromStandardSchema(contact);

    expect(warnings).toEqual([]);
    // ArkType lists the required keys first, in alphabetical order.
    expect(shape(fields)).toEqual([
      ['contacts', 'text', true],
      ['name', 'text', true],
      ['email', 'email', false],
      ['role', 'select', false],
    ]);
    expect(defaults).toEqual({ role: 'user' });
    expect(field(fields, 'contacts').fields?.map((item) => item.name)).toEqual([
      'phone',
    ]);
    expect(field(fields, 'name').validate?.('a', {})).toEqual([
      'Minimum length is 2',
    ]);
  });
});

describe('fieldsFromStandardSchema errors', () => {
  it('rejects a value that is not a Standard Schema', () => {
    expect(() => fieldsFromStandardSchema({ type: 'object' } as never)).toThrow(
      'fieldsFromStandardSchema expects a Standard Schema (an object with a "~standard" property)',
    );
    expect(() => fieldsFromStandardSchema(null as never)).toThrow(TypeError);
  });

  it('names the library when its schema only validates', () => {
    const validateOnly = {
      '~standard': {
        version: 1,
        vendor: 'yup',
        validate: (value: unknown) => ({ value }),
      },
    };

    expect(() => fieldsFromStandardSchema(validateOnly)).toThrow(
      /^fieldsFromStandardSchema: the yup schema does not implement Standard JSON Schema/,
    );
  });

  it('rejects a converter that does not return a schema object', () => {
    const broken = {
      '~standard': {
        version: 1,
        vendor: 'acme',
        validate: (value: unknown) => ({ value }),
        jsonSchema: {
          input: () => 'nope' as never,
          output: () => 'nope' as never,
        },
      },
    };

    expect(() => fieldsFromStandardSchema(broken)).toThrow(
      'fieldsFromStandardSchema: the acme schema returned no JSON Schema object',
    );
  });
});
