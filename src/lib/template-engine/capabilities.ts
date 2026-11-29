import { type Role, roleFamily } from "./roles";
import type { TemplateDefinition } from "./schema/definition";
import type { DocumentTypeRecord } from "./schema/document-type";
import type { FieldDefinition } from "./schema/field";

/**
 * What a definition can do, derived from its roles and its type.
 *
 * Behaviour reads these instead of field keys or type IDs, so a new document
 * type gets the right behaviour from the roles its author picked.
 */
export type Capabilities = {
  /** Has line items and a subtotal or total: totals can be computed. */
  billing: boolean;
  /** A client can be picked to fill in the `client.*` fields. */
  clientPrefill: boolean;
  /** Documents group under the company in `client.name`. */
  companyGrouping: boolean;
  /** A money role exists, so lists can show a headline amount. */
  headlineAmount: boolean;
  /** A personal profile document, listed with CVs. */
  isCv: boolean;
  /** The author's details can fill in the `sender.*` fields. */
  senderPrefill: boolean;
  /** Has a recipient signature, so it can be shared for signing. */
  signable: boolean;
};

/**
 * The field that carries a role, if any.
 *
 * @example
 * fieldWithRole(definition, "client.name")?.key; // "toName"
 */
export const fieldWithRole = (
  definition: Pick<TemplateDefinition, "fields">,
  role: Role,
): FieldDefinition | undefined =>
  definition.fields.find((field) => field.role === role);

/**
 * Works out a definition's capabilities.
 *
 * @param type - The document type it belongs to; only its category is read.
 *
 * @example
 * if (capabilities(definition, type).clientPrefill) showClientPicker();
 */
export const capabilities = (
  definition: Pick<TemplateDefinition, "fields">,
  type: Pick<DocumentTypeRecord, "category">,
): Capabilities => {
  const present = new Set(
    definition.fields.flatMap((field) => (field.role ? [field.role] : [])),
  );
  const hasFamily = (family: string) =>
    [...present].some((role) => roleFamily(role) === family);

  return {
    billing:
      present.has("items.lines") &&
      (present.has("money.subtotal") || present.has("money.total")),
    clientPrefill: hasFamily("client"),
    companyGrouping: present.has("client.name"),
    headlineAmount:
      present.has("money.total") ||
      present.has("money.paid") ||
      present.has("money.fee") ||
      present.has("money.extra") ||
      present.has("items.lines"),
    isCv: type.category === "personal" && present.has("person.name"),
    senderPrefill: hasFamily("sender"),
    signable: present.has("signature.recipient"),
  };
};
