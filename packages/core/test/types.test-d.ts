import { type } from 'arktype';
import { assertType, expectTypeOf, test } from 'vitest';
import { z } from 'zod';
import type {
  FieldCondition,
  FieldDescription,
  FieldRendererProps,
  FieldTypeMap,
  Properties,
  StandardSchemaLike,
} from '../src';

// Apps augment FieldTypeMap to register field types; the augmentation must
// still resolve. This mirrors how a consuming app extends the interface.
declare module '../src' {
  interface FieldTypeMap {
    customType: { id: string };
  }
}

test('Properties is a string-keyed record of unknown', () => {
  expectTypeOf<Properties>().toEqualTypeOf<Record<string, unknown>>();
  assertType<Properties>({ a: 1, b: 'x', c: true, d: { nested: true } });
  assertType<Properties>({});
});

test('FieldRendererProps narrows value to its type parameter', () => {
  expectTypeOf<FieldRendererProps<string>['value']>().toEqualTypeOf<
    string | undefined
  >();
  expectTypeOf<FieldRendererProps<number>['value']>().toEqualTypeOf<
    number | undefined
  >();

  assertType<FieldRendererProps<string>>({
    value: 'test',
    label: 'Label',
    placeholder: 'Enter value',
    required: true,
    disabled: false,
    readOnly: false,
    error: ['bad'],
    options: [{ label: 'Option 1' }],
    className: 'c',
    description: 'help',
    onValueChange: (v) => expectTypeOf(v).toEqualTypeOf<string>(),
  });

  assertType<FieldRendererProps>({});
});

test('FieldRendererProps rejects a value of the wrong type', () => {
  // @ts-expect-error - value must be a number for FieldRendererProps<number>
  assertType<FieldRendererProps<number>>({ value: 'not a number' });

  // @ts-expect-error - onValueChange must accept a number, not a string
  const cb: FieldRendererProps<number>['onValueChange'] = (v: string) => v;
  void cb;
});

test('FieldDescription accepts a minimal and a fully-populated shape', () => {
  assertType<FieldDescription>({ name: 'username', type: 'text' });

  assertType<FieldDescription>({
    name: 'email',
    type: 'text',
    label: 'Email',
    placeholder: 'Enter email',
    required: true,
    disabled: false,
    className: 'c',
    description: 'desc',
    options: [{ label: 'o' }],
    props: { maxLength: 5 },
    appearCondition: (data) => data.x === 1,
    validate: (value) => (typeof value === 'string' ? undefined : 'bad'),
    disabledCondition: (data) => data.locked === true,
    readOnlyCondition: (data, rootData) => (rootData ?? data).frozen === true,
    computeValue: (data) => data.a,
    fields: [{ name: 'child', type: 'text' }],
    defaultItem: {},
    keyField: 'id',
    minItems: 0,
    maxItems: 3,
    addLabel: 'Add',
    removeLabel: 'Remove',
  });
});

test('FieldDescription requires name and type of the right types', () => {
  // @ts-expect-error - missing required 'type'
  assertType<FieldDescription>({ name: 'x' });

  // @ts-expect-error - missing required 'name'
  assertType<FieldDescription>({ type: 'text' });

  // @ts-expect-error - name must be a string
  assertType<FieldDescription>({ name: 123, type: 'text' });
});

test('validate must return string | string[] | undefined', () => {
  // @ts-expect-error - validate may not return a number
  const bad: FieldDescription['validate'] = () => 42;
  void bad;

  const ok: FieldDescription['validate'] = () => ['e1', 'e2'];
  void ok;
});

test('condition hooks return booleans', () => {
  expectTypeOf<
    NonNullable<FieldDescription['appearCondition']>
  >().returns.toEqualTypeOf<boolean>();
  expectTypeOf<
    NonNullable<FieldDescription['disabledCondition']>
  >().returns.toEqualTypeOf<boolean>();
});

test('every built-in default renderer key is a usable field type', () => {
  // These are the keys the react/vue `defaultRenderersMap` registers. A type
  // that has a shipped renderer but no FieldTypeMap entry cannot be used from
  // TypeScript at all.
  assertType<FieldDescription>({ name: 'a', type: 'text' });
  assertType<FieldDescription>({ name: 'b', type: 'number' });
  assertType<FieldDescription>({ name: 'c', type: 'password' });
  assertType<FieldDescription>({ name: 'd', type: 'email' });
  assertType<FieldDescription>({ name: 'e', type: 'textarea' });
  assertType<FieldDescription>({ name: 'f', type: 'checkbox' });
  assertType<FieldDescription>({ name: 'g', type: 'select' });
  assertType<FieldDescription>({ name: 'h', type: 'radio' });
  assertType<FieldDescription>({ name: 'i', type: 'range' });
  assertType<FieldDescription>({ name: 'j', type: 'file' });
  assertType<FieldDescription>({ name: 'k', type: 'date' });
  assertType<FieldDescription>({ name: 'l', type: 'time' });
  assertType<FieldDescription>({ name: 'm', type: 'datetime-local' });
  assertType<FieldDescription>({ name: 'n', type: 'switch' });
});

test('FieldTypeMap augmentation resolves', () => {
  expectTypeOf<FieldTypeMap['customType']>().toEqualTypeOf<{ id: string }>();
  assertType<FieldDescription>({ name: 'c', type: 'customType' });
});

test('FieldCondition takes exactly one comparison per field test', () => {
  assertType<FieldCondition>({ field: 'country', equals: 'US' });
  assertType<FieldCondition>({
    field: 'plan',
    in: ['pro', 'team'],
    root: true,
  });
  assertType<FieldCondition>({ field: 'seats', empty: false });
  assertType<FieldCondition>({
    any: [
      { field: 'a', truthy: true },
      { not: { all: [{ field: 'b', notEquals: 1 }] } },
    ],
  });
  assertType<FieldCondition>({ field: 'country', notIn: ['US', 'CA'] });
  assertType<FieldCondition>({ field: 'age', gt: 17 });
  assertType<FieldCondition>({ field: 'age', gte: '18', root: true });
  assertType<FieldCondition>({ field: 'age', lt: 65 });
  assertType<FieldCondition>({ field: 'age', lte: 64 });
  assertType<FieldCondition>({ field: 'tags', contains: 'urgent' });
  assertType<FieldCondition>({ field: 'title', notContains: 'draft' });
  // @ts-expect-error two comparisons in one test
  assertType<FieldCondition>({ field: 'country', equals: 'US', in: ['CA'] });
  // @ts-expect-error two comparisons in one test
  assertType<FieldCondition>({ field: 'age', gt: 1, lt: 9 });
  // @ts-expect-error `notIn` takes a list
  assertType<FieldCondition>({ field: 'country', notIn: 'US' });
  // @ts-expect-error `gt` takes a number or a numeric string
  assertType<FieldCondition>({ field: 'age', gt: true });
  // @ts-expect-error `lte` takes a number or a numeric string
  assertType<FieldCondition>({ field: 'age', lte: [5] });
  // @ts-expect-error a comparison without a field
  assertType<FieldCondition>({ equals: 'US' });
  // @ts-expect-error `in` takes a list
  assertType<FieldCondition>({ field: 'country', in: 'US' });
  // @ts-expect-error `truthy` takes a boolean
  assertType<FieldCondition>({ field: 'country', truthy: 'yes' });
});

test('FieldDescription accepts appearWhen and requiredWhen', () => {
  assertType<FieldDescription>({
    name: 'state',
    type: 'text',
    appearWhen: { field: 'country', in: ['US', 'CA'] },
    requiredWhen: { field: 'country', equals: 'US' },
  });
});

test('real Zod 4 and ArkType schemas are a StandardSchemaLike', () => {
  assertType<StandardSchemaLike>(z.object({ name: z.string() }));
  assertType<StandardSchemaLike>(type({ name: 'string' }));
  // @ts-expect-error a plain object has no `~standard`
  assertType<StandardSchemaLike>({ type: 'object' });
});
