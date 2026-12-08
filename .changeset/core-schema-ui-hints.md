---
'@dynamic-field-kit/core': minor
---

Read UI hints from the schema in `fieldsFromJsonSchema`, `fieldsFromOpenApi` and
`fieldsFromStandardSchema`: `x-ui` on a JSON Schema property, or `ui` in Zod's `.meta()`, sets
the field's `label`, `help` (description), `placeholder`, `widget` (its `type`: textarea, radio,
slider for a bounded number, switch, a date or time input, or an app-defined type), `order`
among its siblings, `hidden`, `readonly`, `enumNames` (option labels) and `className`. A hint
wins over the standard keyword for the same thing, and `overrides` win over hints. Unknown hint
keys are ignored, and hints never change validation. Three standard keywords are now read as
well: the first of `examples` becomes the placeholder, `x-enumNames` gives the labels of an
`enum`, and `writeOnly: true` on a string without a `format` makes a `password` field.
