import {
  blockFieldReferences,
  type DefinitionPath,
  listBlocks,
  placeholderKeys,
} from "./layout";
import { roleFieldTypes } from "./roles";
import type { TemplateDefinition } from "./schema/definition";
import type { FieldDefinition } from "./schema/field";

/**
 * One problem found in a definition.
 *
 * - `error`: the definition cannot be published as it is.
 * - `warning`: allowed, but probably a mistake (a field shown nowhere).
 */
export type ValidationIssue = {
  level: "error" | "warning";
  message: string;
  /** Where the problem is, as zod reports paths: `["fields", 3, "role"]`. */
  path: DefinitionPath;
};

const error = (path: DefinitionPath, message: string): ValidationIssue => ({
  level: "error",
  message,
  path,
});

/**
 * Checks the cross-references inside a definition that its zod schema
 * cannot express.
 *
 * The schema checks each value's shape; this checks that the parts agree:
 * keys and IDs are unique, every block names fields that exist and that it
 * can show, roles are used once and on allowed field types, list settings
 * name real item fields, form sections name real fields, and `{{key}}`
 * placeholders resolve. A field that no block and no form section shows is a
 * warning. Pure; it never throws.
 *
 * @param definition - A definition that already passed
 * `TemplateDefinitionSchema`.
 * @returns Every issue found, errors and warnings, in definition order; an
 * empty array when the definition is sound.
 *
 * @example
 * const issues = validateDefinition(definition);
 * const canPublish = !issues.some((issue) => issue.level === "error");
 */
export const validateDefinition = (
  definition: TemplateDefinition,
): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  const fields = new Map<string, FieldDefinition>();
  const roleOwners = new Map<string, string>();

  definition.fields.forEach((field, index) => {
    if (fields.has(field.key)) {
      issues.push(
        error(
          ["fields", index, "key"],
          `The key "${field.key}" is used by more than one field.`,
        ),
      );
    } else {
      fields.set(field.key, field);
    }

    if (field.role) {
      if (!roleFieldTypes[field.role].includes(field.type)) {
        issues.push(
          error(
            ["fields", index, "role"],
            `The role "${field.role}" cannot be used on a ${field.type} field.`,
          ),
        );
      }

      const owner = roleOwners.get(field.role);

      if (owner) {
        issues.push(
          error(
            ["fields", index, "role"],
            `The role "${field.role}" is already used by "${owner}".`,
          ),
        );
      } else {
        roleOwners.set(field.role, field.key);
      }
    }

    if (field.type === "list") {
      const itemKeys = new Set<string>();

      field.itemFields.forEach((item, itemIndex) => {
        if (itemKeys.has(item.key)) {
          issues.push(
            error(
              ["fields", index, "itemFields", itemIndex, "key"],
              `The item key "${item.key}" is used twice.`,
            ),
          );
        }
        itemKeys.add(item.key);
      });

      if (!itemKeys.has(field.primaryKey)) {
        issues.push(
          error(
            ["fields", index, "primaryKey"],
            `"${field.primaryKey}" is not one of this list's item fields.`,
          ),
        );
      }
    }

    if (field.type === "select") {
      const values = field.options.map((option) => option.value);

      if (new Set(values).size !== values.length) {
        issues.push(
          error(
            ["fields", index, "options"],
            "Two options have the same value.",
          ),
        );
      }
    }
  });

  const shown = new Set<string>();
  const blockIds = new Set<string>();

  for (const { block, path } of listBlocks(definition.layout)) {
    if (blockIds.has(block.id)) {
      issues.push(
        error(
          [...path, "id"],
          `The block ID "${block.id}" is used more than once.`,
        ),
      );
    }
    blockIds.add(block.id);

    for (const reference of blockFieldReferences(block)) {
      const field = fields.get(reference.key);

      shown.add(reference.key);

      if (!field) {
        issues.push(
          error(
            [...path, ...reference.setting],
            `There is no field "${reference.key}".`,
          ),
        );
      } else if (!reference.accepts.includes(field.type)) {
        issues.push(
          error(
            [...path, ...reference.setting],
            `A ${block.type} block cannot show the ${field.type} field "${reference.key}".`,
          ),
        );
      }
    }

    if (block.visibleWhen) {
      const key =
        "filled" in block.visibleWhen
          ? block.visibleWhen.filled
          : block.visibleWhen.equals.field;

      if (!fields.has(key)) {
        issues.push(
          error([...path, "visibleWhen"], `There is no field "${key}".`),
        );
      }
    }

    if (block.type === "text") {
      for (const key of placeholderKeys(block.text)) {
        if (!fields.has(key)) {
          issues.push(
            error(
              [...path, "text"],
              `The placeholder {{${key}}} names no field.`,
            ),
          );
        }
        shown.add(key);
      }
    }

    if (
      block.type === "timeline" ||
      block.type === "meters" ||
      block.type === "skills"
    ) {
      const list = fields.get(block.field);
      const itemKeys =
        list?.type === "list"
          ? new Set(list.itemFields.map((item) => item.key))
          : undefined;
      const settings =
        block.type === "timeline"
          ? ([
              ["titleKey", block.titleKey],
              ["subtitleKey", block.subtitleKey],
              ["periodKey", block.periodKey],
              ["descriptionKey", block.descriptionKey],
            ] as const)
          : ([
              ["nameKey", block.nameKey],
              ["levelKey", block.levelKey],
            ] as const);

      for (const [setting, key] of settings) {
        if (itemKeys && key && !itemKeys.has(key)) {
          issues.push(
            error(
              [...path, setting],
              `"${key}" is not one of the list's item fields.`,
            ),
          );
        }
      }
    }
  }

  const sectionIds = new Set<string>();

  definition.form?.forEach((section, index) => {
    if (sectionIds.has(section.id)) {
      issues.push(
        error(
          ["form", index, "id"],
          `The section ID "${section.id}" is used more than once.`,
        ),
      );
    }
    sectionIds.add(section.id);

    section.fields.forEach((key, fieldIndex) => {
      if (!fields.has(key)) {
        issues.push(
          error(
            ["form", index, "fields", fieldIndex],
            `There is no field "${key}".`,
          ),
        );
      }
      shown.add(key);
    });
  });

  // A derived form shows every field, so only an explicit form can leave one out.
  definition.fields.forEach((field, index) => {
    if (definition.form && !shown.has(field.key)) {
      issues.push({
        level: "warning",
        message: `"${field.label}" is not shown in the layout or the form.`,
        path: ["fields", index],
      });
    }
  });

  return issues;
};
