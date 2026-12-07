---
'@dynamic-field-kit/core': minor
---

Add `fieldsFromStandardSchema(schema, options?)`: builds the field list, defaults and warnings
from any validator that implements Standard JSON Schema (`~standard.jsonSchema`): Zod 4.2+,
ArkType 2.2+, or Valibot through `toStandardJsonSchema` from `@valibot/to-json-schema`. The
library's JSON Schema is read by `fieldsFromJsonSchema`, so `overrides` works the same. The form
uses the input side of the schema (`io: 'output'` for the parsed side), and `libraryOptions` is
passed to the library's converter. A schema without `~standard.jsonSchema`, or one the library
cannot convert, throws with a clear message. No schema library is added as a dependency.
