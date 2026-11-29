/**
 * The closed vocabulary of field roles.
 *
 * A role says what a field means (the client's name, the document total), so
 * behaviour such as prefill, party columns, grouping by company or the
 * headline amount reads roles instead of guessing from field keys. Each role
 * may appear on at most one field of a definition. Adding a role is a code
 * change: a new entry here and in {@link roleFieldTypes}.
 */
export const roles = [
  "client.address",
  "client.brn",
  "client.email",
  "client.name",
  "client.phone",
  "document.date",
  "document.dueDate",
  "document.number",
  "document.reference",
  "document.title",
  "document.validUntil",
  "items.lines",
  "money.extra",
  "money.fee",
  "money.paid",
  "money.subtotal",
  "money.tax",
  "money.total",
  "person.about",
  "person.email",
  "person.jobTitle",
  "person.location",
  "person.name",
  "person.phone",
  "person.website",
  "sender.address",
  "sender.brn",
  "sender.email",
  "sender.name",
  "sender.phone",
  "signature.recipient",
  "signature.sender",
] as const;

/** One of the {@link roles}. */
export type Role = (typeof roles)[number];

/** The field types a definition can declare. */
export const fieldTypes = [
  "date",
  "email",
  "lineItems",
  "list",
  "money",
  "multiline",
  "number",
  "phone",
  "select",
  "signature",
  "text",
] as const;

/** One of the {@link fieldTypes}. */
export type FieldType = (typeof fieldTypes)[number];

/**
 * The field types each role may be put on.
 *
 * Contact roles also accept `text`, because documents converted from the old
 * catalog store emails and phone numbers in text fields.
 */
export const roleFieldTypes: Record<Role, readonly FieldType[]> = {
  "client.address": ["text", "multiline"],
  "client.brn": ["text"],
  "client.email": ["email", "text"],
  "client.name": ["text"],
  "client.phone": ["phone", "text"],
  "document.date": ["date"],
  "document.dueDate": ["date"],
  "document.number": ["text"],
  "document.reference": ["text"],
  "document.title": ["text"],
  "document.validUntil": ["date"],
  "items.lines": ["lineItems"],
  "money.extra": ["money"],
  "money.fee": ["money"],
  "money.paid": ["money"],
  "money.subtotal": ["money"],
  "money.tax": ["money"],
  "money.total": ["money"],
  "person.about": ["multiline"],
  "person.email": ["email", "text"],
  "person.jobTitle": ["text"],
  "person.location": ["text"],
  "person.name": ["text"],
  "person.phone": ["phone", "text"],
  "person.website": ["text"],
  "sender.address": ["text", "multiline"],
  "sender.brn": ["text"],
  "sender.email": ["email", "text"],
  "sender.name": ["text"],
  "sender.phone": ["phone", "text"],
  "signature.recipient": ["signature", "text"],
  "signature.sender": ["signature", "text"],
};

/** The family a role belongs to, the part before the dot. */
export type RoleFamily = Role extends `${infer Family}.${string}`
  ? Family
  : never;

/**
 * The family of a role.
 *
 * @example
 * roleFamily("client.brn"); // "client"
 */
export const roleFamily = (role: Role): RoleFamily =>
  role.slice(0, role.indexOf(".")) as RoleFamily;
