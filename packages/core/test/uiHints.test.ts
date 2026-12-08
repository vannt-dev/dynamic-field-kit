import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { fieldsFromJsonSchema, type JsonSchema } from '../src/jsonSchema';
import { fieldsFromStandardSchema } from '../src/standardSchema';
import type { FieldDescription } from '../src/types';

function field(fields: FieldDescription[], name: string): FieldDescription {
  const found = fields.find((item) => item.name === name);
  if (!found) {
    throw new Error(`no field named ${name}`);
  }
  return found;
}

/** One property, read through `fieldsFromJsonSchema`. */
function one(property: JsonSchema): FieldDescription {
  const { fields, warnings } = fieldsFromJsonSchema({
    type: 'object',
    properties: { value: property },
  });
  expect(warnings).toEqual([]);
  return field(fields, 'value');
}

/** One property, read from a Zod schema through `fieldsFromStandardSchema`. */
function oneZod(property: z.ZodType): FieldDescription {
  const { fields, warnings } = fieldsFromStandardSchema(
    z.object({ value: property }),
  );
  expect(warnings).toEqual([]);
  return field(fields, 'value');
}

describe('UI hints from a JSON Schema (`x-ui` and standard keywords)', () => {
  it('label: x-ui.label, then title, then the property name', () => {
    expect(one({ type: 'string', 'x-ui': { label: 'Full name' } }).label).toBe(
      'Full name',
    );
    expect(
      one({ type: 'string', title: 'Name', 'x-ui': { label: 'Full name' } })
        .label,
    ).toBe('Full name');
    expect(one({ type: 'string', title: 'Name' }).label).toBe('Name');
    expect(one({ type: 'string' }).label).toBe('Value');
  });

  it('help: x-ui.help, then x-ui.description, then description', () => {
    expect(
      one({ type: 'string', description: 'Schema', 'x-ui': { help: 'Help' } })
        .description,
    ).toBe('Help');
    expect(
      one({ type: 'string', 'x-ui': { description: 'From ui' } }).description,
    ).toBe('From ui');
    expect(one({ type: 'string', description: 'Schema' }).description).toBe(
      'Schema',
    );
  });

  it('placeholder: x-ui.placeholder, then the first of examples', () => {
    expect(
      one({ type: 'string', examples: ['ada'], 'x-ui': { placeholder: 'Ada' } })
        .placeholder,
    ).toBe('Ada');
    expect(one({ type: 'string', examples: ['ada', 'bob'] }).placeholder).toBe(
      'ada',
    );
    expect(one({ type: 'integer', examples: [42] }).placeholder).toBe('42');
    expect(one({ type: 'string', examples: [{}] }).placeholder).toBeUndefined();
    expect(one({ type: 'string' }).placeholder).toBeUndefined();
  });

  it('widget: picks a renderer of the same kind of value', () => {
    expect(one({ type: 'string', 'x-ui': { widget: 'textarea' } }).type).toBe(
      'textarea',
    );
    expect(one({ type: 'string', 'x-ui': { widget: 'password' } }).type).toBe(
      'password',
    );
    expect(one({ type: 'string', 'x-ui': { widget: 'date' } }).type).toBe(
      'date',
    );
    expect(one({ type: 'string', 'x-ui': { widget: 'time' } }).type).toBe(
      'time',
    );
    expect(
      one({ type: 'string', 'x-ui': { widget: 'datetime-local' } }).type,
    ).toBe('datetime-local');
    expect(one({ enum: ['a', 'b'], 'x-ui': { widget: 'radio' } }).type).toBe(
      'radio',
    );
    expect(one({ type: 'boolean', 'x-ui': { widget: 'switch' } }).type).toBe(
      'switch',
    );
    expect(
      one({
        type: 'integer',
        minimum: 0,
        maximum: 10,
        'x-ui': { widget: 'slider' },
      }).type,
    ).toBe('range');
  });

  it('widget: passes an app-defined type through', () => {
    expect(one({ type: 'string', 'x-ui': { widget: 'color' } }).type).toBe(
      'color',
    );
  });

  it('widget: ignores a built-in renderer for another kind of value', () => {
    // A radio needs options, a slider needs both bounds, text is not a number.
    expect(one({ type: 'string', 'x-ui': { widget: 'radio' } }).type).toBe(
      'text',
    );
    expect(
      one({ type: 'number', minimum: 0, 'x-ui': { widget: 'range' } }).type,
    ).toBe('number');
    expect(one({ type: 'number', 'x-ui': { widget: 'textarea' } }).type).toBe(
      'number',
    );
    expect(one({ type: 'boolean', 'x-ui': { widget: 'text' } }).type).toBe(
      'checkbox',
    );
    expect(
      one({
        type: 'array',
        items: { enum: ['a', 'b'] },
        'x-ui': { widget: 'radio' },
      }).type,
    ).toBe('select');
  });

  it('widget: wins over format', () => {
    const date = one({
      type: 'string',
      format: 'date',
      'x-ui': { widget: 'text' },
    });
    expect(date.type).toBe('text');
  });

  it('applies hints to an array of enums (a multi-select)', () => {
    const tags = (hints: Record<string, unknown>) =>
      one({
        type: 'array',
        items: { enum: ['a', 'b'] },
        'x-ui': hints,
      });
    expect(tags({ widget: 'chips' })).toMatchObject({
      type: 'chips',
      multiple: true,
    });
    expect(tags({ placeholder: 'Pick some' }).placeholder).toBe('Pick some');
    expect(tags({ enumNames: ['Alpha', 'Beta'] }).options).toEqual([
      { label: 'Alpha', value: 'a' },
      { label: 'Beta', value: 'b' },
    ]);
    expect(
      one({
        type: 'array',
        items: { enum: ['a', 'b'], 'x-enumNames': ['Alpha', 'Beta'] },
      }).options,
    ).toEqual([
      { label: 'Alpha', value: 'a' },
      { label: 'Beta', value: 'b' },
    ]);
  });

  it('readonly: x-ui.readonly wins over readOnly in both directions', () => {
    expect(
      one({ type: 'string', 'x-ui': { readonly: true } }).readOnlyCondition?.(
        {},
      ),
    ).toBe(true);
    expect(
      one({ type: 'string', readOnly: true, 'x-ui': { readonly: false } })
        .readOnlyCondition,
    ).toBeUndefined();
    expect(
      one({ type: 'string', readOnly: true }).readOnlyCondition?.({}),
    ).toBe(true);
  });

  it('hidden: the field is kept but never shown', () => {
    const hidden = one({ type: 'string', 'x-ui': { hidden: true } });
    expect(hidden.appearCondition?.({})).toBe(false);
    expect(one({ type: 'string' }).appearCondition).toBeUndefined();
  });

  it('className: passed to the field', () => {
    expect(
      one({ type: 'string', 'x-ui': { className: 'col-span-2' } }).className,
    ).toBe('col-span-2');
  });

  it('writeOnly: a plain string becomes a password field', () => {
    expect(one({ type: 'string', writeOnly: true }).type).toBe('password');
    // A format says more than writeOnly does.
    expect(one({ type: 'string', format: 'email', writeOnly: true }).type).toBe(
      'email',
    );
    expect(
      one({ type: 'string', writeOnly: true, 'x-ui': { widget: 'text' } }).type,
    ).toBe('text');
  });

  it('option labels: x-ui.enumNames, then x-enumNames, then the value', () => {
    expect(
      one({ enum: ['s', 'm', null], 'x-enumNames': ['Small', 'Medium'] })
        .options,
    ).toEqual([
      { label: 'Small', value: 's' },
      { label: 'Medium', value: 'm' },
    ]);
    // The labels line up with the values even when a null comes first.
    expect(
      one({ enum: [null, 's', 'm'], 'x-enumNames': ['None', 'Small'] }).options,
    ).toEqual([
      { label: 'Small', value: 's' },
      { label: 'm', value: 'm' },
    ]);
    expect(
      one({
        enum: ['s'],
        'x-enumNames': ['Small'],
        'x-ui': { enumNames: ['Tiny'] },
      }).options,
    ).toEqual([{ label: 'Tiny', value: 's' }]);
    expect(
      one({
        oneOf: [
          { const: 'card', title: 'Credit card' },
          { const: 'cash', title: 'Cash' },
        ],
      }).options,
    ).toEqual([
      { label: 'Credit card', value: 'card' },
      { label: 'Cash', value: 'cash' },
    ]);
  });

  it('order: sorts each level by x-ui.order, unhinted fields counting as 0', () => {
    const { fields } = fieldsFromJsonSchema({
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string', 'x-ui': { order: 2 } },
        c: { type: 'string' },
        d: { type: 'string', 'x-ui': { order: -1 } },
        e: { type: 'string', 'x-ui': { order: 2 } },
        address: {
          type: 'object',
          properties: {
            street: { type: 'string' },
            city: { type: 'string', 'x-ui': { order: -1 } },
          },
        },
      },
    });

    // Equal orders keep the order of the schema.
    expect(fields.map((item) => item.name)).toEqual([
      'd',
      'a',
      'c',
      'address',
      'b',
      'e',
    ]);
    expect(field(fields, 'address').section?.map((item) => item.name)).toEqual([
      'city',
      'street',
    ]);
  });

  it('applies the hints that fit a section or a group, not a widget', () => {
    const { fields } = fieldsFromJsonSchema({
      type: 'object',
      properties: {
        address: {
          type: 'object',
          properties: { street: { type: 'string' } },
          'x-ui': { label: 'Where', help: 'Delivery', widget: 'textarea' },
        },
      },
    });
    const address = field(fields, 'address');
    expect(address.label).toBe('Where');
    expect(address.description).toBe('Delivery');
    expect(address.type).toBe('text');
    expect(address.section).toHaveLength(1);
  });

  it('reads `ui` as well, with `x-ui` winning a key both set', () => {
    const hinted = one({
      type: 'string',
      ui: { label: 'From ui', placeholder: 'ui' },
      'x-ui': { label: 'From x-ui' },
    });
    expect(hinted.label).toBe('From x-ui');
    expect(hinted.placeholder).toBe('ui');
  });

  it('ignores unknown keys and values of the wrong type, without warnings', () => {
    const plain = one({ type: 'string', title: 'Name' });
    const hinted = one({
      type: 'string',
      title: 'Name',
      'x-ui': {
        colour: 'red',
        label: 42,
        help: '',
        placeholder: ['x'],
        widget: 7,
        order: 'first',
        hidden: 'yes',
        readonly: 1,
        className: {},
        enumNames: 'nope',
      },
    });
    expect(hinted).toEqual(plain);
    expect(one({ type: 'string', 'x-ui': 'textarea' }).type).toBe('text');
    expect(one({ type: 'string', 'x-ui': null }).type).toBe('text');
  });

  it('lets overrides win over every hint', () => {
    const { fields } = fieldsFromJsonSchema(
      {
        type: 'object',
        properties: {
          bio: {
            type: 'string',
            'x-ui': { label: 'Bio', widget: 'textarea', placeholder: 'x' },
          },
        },
      },
      { overrides: { bio: { label: 'About you', type: 'text' } } },
    );
    expect(field(fields, 'bio')).toMatchObject({
      label: 'About you',
      type: 'text',
      placeholder: 'x',
    });
  });

  it('never changes validation', () => {
    const properties = {
      email: { type: 'string', format: 'email', minLength: 3 },
      note: { type: 'string', maxLength: 5, writeOnly: true },
      level: { type: 'integer', minimum: 1, maximum: 5 },
      size: { enum: ['s', 'm'] },
      agree: { type: 'boolean' },
    };
    const hints: Record<string, Record<string, unknown>> = {
      email: { widget: 'text', readonly: true, label: 'Mail', order: 3 },
      note: { widget: 'textarea', placeholder: 'Hi' },
      level: { widget: 'slider', order: -1 },
      size: { widget: 'radio', enumNames: ['Small', 'Medium'] },
      agree: { widget: 'switch', help: 'Required' },
    };
    const schemaWith = (withHints: boolean): JsonSchema => ({
      type: 'object',
      required: ['email', 'level', 'size', 'agree'],
      properties: Object.fromEntries(
        Object.entries(properties).map(([name, property]) => [
          name,
          withHints ? { ...property, 'x-ui': hints[name] } : property,
        ]),
      ),
    });
    const plain = fieldsFromJsonSchema(schemaWith(false)).fields;
    const hinted = fieldsFromJsonSchema(schemaWith(true)).fields;
    const samples: unknown[] = [
      undefined,
      '',
      'a',
      'ab@',
      'ada@example.com',
      'too long text',
      0,
      3,
      9,
      's',
      'x',
      true,
      false,
    ];

    for (const before of plain) {
      const after = field(hinted, before.name);
      expect([after.required, after.min, after.max, after.step]).toEqual([
        before.required,
        before.min,
        before.max,
        before.step,
      ]);
      for (const value of samples) {
        expect(after.validate?.(value, {})).toEqual(
          before.validate?.(value, {}),
        );
      }
    }
  });
});

describe('UI hints from a Zod schema (`.meta({ ui })`)', () => {
  it('reads label, help, placeholder and className from ui', () => {
    const value = oneZod(
      z.string().meta({
        title: 'Name',
        description: 'From the schema',
        ui: {
          label: 'Full name',
          help: 'As on your passport',
          placeholder: 'Ada Lovelace',
          className: 'wide',
        },
      }),
    );
    expect(value).toMatchObject({
      label: 'Full name',
      description: 'As on your passport',
      placeholder: 'Ada Lovelace',
      className: 'wide',
    });
  });

  it('reads the standard keywords Zod writes from meta and describe', () => {
    expect(
      oneZod(z.string().meta({ title: 'Name', examples: ['Ada'] })),
    ).toMatchObject({ label: 'Name', placeholder: 'Ada' });
    expect(oneZod(z.string().describe('Shown below')).description).toBe(
      'Shown below',
    );
    expect(
      oneZod(z.string().meta({ readOnly: true })).readOnlyCondition?.({}),
    ).toBe(true);
    expect(oneZod(z.string().meta({ writeOnly: true })).type).toBe('password');
  });

  it('reads widget, hidden and readonly from ui', () => {
    expect(oneZod(z.string().meta({ ui: { widget: 'textarea' } })).type).toBe(
      'textarea',
    );
    expect(
      oneZod(z.enum(['s', 'm']).meta({ ui: { widget: 'radio' } })).type,
    ).toBe('radio');
    expect(
      oneZod(
        z
          .int()
          .min(1)
          .max(5)
          .meta({ ui: { widget: 'slider' } }),
      ).type,
    ).toBe('range');
    expect(oneZod(z.boolean().meta({ ui: { widget: 'switch' } })).type).toBe(
      'switch',
    );
    expect(
      oneZod(z.string().meta({ ui: { hidden: true } })).appearCondition?.({}),
    ).toBe(false);
    expect(
      oneZod(z.string().meta({ ui: { readonly: true } })).readOnlyCondition?.(
        {},
      ),
    ).toBe(true);
  });

  it('reads option labels from ui.enumNames', () => {
    expect(
      oneZod(
        z.enum(['s', 'm']).meta({ ui: { enumNames: ['Small', 'Medium'] } }),
      ).options,
    ).toEqual([
      { label: 'Small', value: 's' },
      { label: 'Medium', value: 'm' },
    ]);
  });

  it('reads hints set through z.globalRegistry, on optional and nullable fields', () => {
    const nickname = z.string();
    z.globalRegistry.add(nickname, { ui: { placeholder: 'Ace' } });

    const { fields, warnings } = fieldsFromStandardSchema(
      z.object({
        nickname,
        bio: z
          .string()
          .optional()
          .meta({ ui: { widget: 'textarea' } }),
        level: z
          .number()
          .min(0)
          .max(10)
          .nullable()
          .meta({ ui: { widget: 'slider', order: -1 } }),
      }),
    );

    expect(warnings).toEqual([]);
    expect(fields.map((item) => [item.name, item.type])).toEqual([
      ['level', 'range'],
      ['nickname', 'text'],
      ['bio', 'textarea'],
    ]);
    expect(field(fields, 'nickname').placeholder).toBe('Ace');
  });

  it('ignores unknown ui keys', () => {
    expect(
      oneZod(z.string().meta({ ui: { tooltip: 'x', widget: 'textarea' } }))
        .type,
    ).toBe('textarea');
  });
});
