import {
  fieldsFromSchemaIn,
  type FieldsFromJsonSchemaOptions,
  type FieldsFromJsonSchemaResult,
} from './jsonSchema';

/**
 * The part of a Standard Schema (`~standard`) this module reads. Declared here
 * rather than imported so core keeps no dependency on any schema library.
 * `jsonSchema` is the Standard JSON Schema converter; a library that only
 * validates leaves it out.
 */
export interface StandardSchemaLike {
  readonly '~standard': {
    readonly vendor: string;
    readonly jsonSchema?: {
      readonly input: (options: StandardJsonSchemaOptions) => unknown;
      readonly output: (options: StandardJsonSchemaOptions) => unknown;
    };
  };
}

/** What `~standard.jsonSchema.input` / `.output` are called with. */
export interface StandardJsonSchemaOptions {
  readonly target: string;
  readonly libraryOptions?: Record<string, unknown>;
}

export interface FieldsFromStandardSchemaOptions extends FieldsFromJsonSchemaOptions {
  /**
   * Which side of the schema becomes the form. `input` (the default) is what
   * the user enters, so a field with a default value is not required; `output`
   * is the parsed value, after defaults and transforms.
   */
  io?: 'input' | 'output';
  /**
   * Passed to the library's converter as is, for example
   * `{ unrepresentable: 'any' }` so Zod emits `{}` for a type JSON Schema
   * cannot express instead of throwing.
   */
  libraryOptions?: Record<string, unknown>;
}

const TARGET = 'draft-2020-12';

/**
 * Builds a field list from a validator that implements Standard JSON Schema
 * (`~standard.jsonSchema`): Zod 4.2+, ArkType 2.2+, or Valibot through
 * `toStandardJsonSchema` from `@valibot/to-json-schema`. The library converts
 * the schema to a draft 2020-12 JSON Schema, which is then read by
 * `fieldsFromJsonSchema`, so the result has the same `fields`, `defaults` and
 * `warnings`.
 *
 * The form is built from the input side of the schema by default; pass
 * `io: 'output'` for the parsed side.
 *
 * Throws when the value is not a Standard Schema, when its library does not
 * implement Standard JSON Schema, when the library cannot convert the schema
 * (a `Date` in Zod, say; its error is kept as `cause`), and when the schema is
 * not an object with properties.
 */
export function fieldsFromStandardSchema(
  schema: StandardSchemaLike,
  options: FieldsFromStandardSchemaOptions = {},
): FieldsFromJsonSchemaResult {
  // ArkType types are functions, so a function is accepted as well.
  const std =
    (typeof schema === 'object' || typeof schema === 'function') &&
    schema !== null
      ? schema['~standard']
      : undefined;
  if (typeof std !== 'object' || std === null) {
    throw new TypeError(
      'fieldsFromStandardSchema expects a Standard Schema (an object with a "~standard" property)',
    );
  }

  const library =
    typeof std.vendor === 'string' && std.vendor ? std.vendor : 'given';
  const io = options.io ?? 'input';
  const convert = std.jsonSchema?.[io];
  if (typeof convert !== 'function') {
    throw new TypeError(
      `fieldsFromStandardSchema: the ${library} schema does not implement Standard JSON Schema ` +
        '(`~standard.jsonSchema`). Zod 4.2+ and ArkType 2.2+ do; wrap a Valibot schema in ' +
        '`toStandardJsonSchema` from @valibot/to-json-schema. For another library, convert ' +
        'the schema to JSON Schema with its own tool and call fieldsFromJsonSchema.',
    );
  }

  let jsonSchema: unknown;
  try {
    jsonSchema = convert({
      target: TARGET,
      ...(options.libraryOptions
        ? { libraryOptions: options.libraryOptions }
        : {}),
    });
  } catch (error) {
    // Set by hand: the `Error(message, { cause })` overload is ES2022 and core targets ES2020.
    throw Object.assign(
      new Error(
        `fieldsFromStandardSchema: the ${library} schema could not be converted to JSON Schema: ` +
          (error instanceof Error ? error.message : String(error)),
      ),
      { cause: error },
    );
  }
  if (
    typeof jsonSchema !== 'object' ||
    jsonSchema === null ||
    Array.isArray(jsonSchema)
  ) {
    throw new TypeError(
      `fieldsFromStandardSchema: the ${library} schema returned no JSON Schema object`,
    );
  }

  const root = jsonSchema as { [keyword: string]: unknown };
  return fieldsFromSchemaIn(root, root, {
    overrides: options.overrides,
    notAnObject:
      `fieldsFromStandardSchema: the ${library} schema is not an object with "properties", ` +
      'so it has no fields',
  });
}
