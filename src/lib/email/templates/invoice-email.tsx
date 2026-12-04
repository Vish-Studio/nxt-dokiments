import { Column, Row, Section, Text } from "@react-email/components";

import { itemAmount, readLineItems } from "@/lib/market-place/line-items";

import { EmailLayout } from "./email-layout";

export interface InvoiceEmailProps {
  /**
   * The invoice's field values, exactly as `subscriberInvoiceValues` builds
   * them for the subscriber (the same values the admin preview renders).
   */
  values: Record<string, string>;
}

const paragraph = { margin: "0 0 16px" } as const;
const muted = { color: "#4a4a4a", fontSize: "13px", margin: "0" } as const;
const cell = {
  fontSize: "14px",
  padding: "8px 0",
  verticalAlign: "top",
} as const;
const rightCell = { ...cell, textAlign: "right" } as const;
const strong = { fontWeight: 700 } as const;
const rule = { borderTop: "1px solid #e5e5e5" } as const;

/** `2026-12-15` → `15/12/2026`, the app's day-first date. */
const formatDay = (day = "") => {
  const [year, month, date] = day.split("-");
  return year && month && date ? `${date}/${month}/${year}` : day;
};

/** Subject line for the email, kept next to the template so the two stay in step. */
export const invoiceEmailSubject = (values: Record<string, string>) =>
  `Your Dokiments invoice ${values.invoiceNumber ?? ""}`.trim();

/**
 * The invoice a monthly subscriber receives: who it is from and to, the
 * number and dates, every line item, the totals and how to pay. Built on
 * `EmailLayout`, in the body of the email rather than as a PDF, because the
 * app's PDF export runs in the browser.
 *
 * Every value is rendered as text, so React escapes it.
 *
 * @example
 * <InvoiceEmail values={subscriberInvoiceValues({ account, issueDay, run, sequence, template })} />
 */
export const InvoiceEmail = ({ values }: InvoiceEmailProps) => {
  const rows = readLineItems(values.items ?? "") ?? [];

  return (
    <EmailLayout
      heading={`Invoice ${values.invoiceNumber ?? ""}`.trim()}
      preview={`${values.fromName ?? "Dokiments"} invoice, total ${values.total ?? ""}, due ${formatDay(values.dueDate)}`}
    >
      <Text style={paragraph}>
        Hello {values.toName || "there"}, here is your invoice from{" "}
        {values.fromName || "Dokiments"}.
      </Text>

      <Section>
        <Row>
          <Column>
            <Text style={muted}>Issued</Text>
            <Text style={{ ...paragraph, ...strong }}>
              {formatDay(values.date)}
            </Text>
          </Column>
          <Column>
            <Text style={muted}>Due</Text>
            <Text style={{ ...paragraph, ...strong }}>
              {formatDay(values.dueDate)}
            </Text>
          </Column>
        </Row>
        <Row>
          <Column>
            <Text style={muted}>From</Text>
            <Text style={paragraph}>
              {[values.fromName, values.fromAddress, values.fromEmail]
                .filter(Boolean)
                .join(", ")}
            </Text>
          </Column>
          <Column>
            <Text style={muted}>To</Text>
            <Text style={paragraph}>
              {[values.toName, values.toAddress, values.toEmail]
                .filter(Boolean)
                .join(", ")}
            </Text>
          </Column>
        </Row>
      </Section>

      <Section style={rule}>
        {rows.map((row, index) => (
          <Row key={`${row.description}-${index}`}>
            <Column style={cell}>
              {row.quantity && row.quantity !== "1"
                ? `${row.description} × ${row.quantity}`
                : row.description}
            </Column>
            <Column style={rightCell}>{itemAmount(row)}</Column>
          </Row>
        ))}
      </Section>

      <Section style={rule}>
        <Row>
          <Column style={cell}>Subtotal</Column>
          <Column style={rightCell}>{values.subtotal}</Column>
        </Row>
        {values.tax ? (
          <Row>
            <Column style={cell}>Tax</Column>
            <Column style={rightCell}>{values.tax}</Column>
          </Row>
        ) : null}
        <Row>
          <Column style={{ ...cell, ...strong }}>Total</Column>
          <Column style={{ ...rightCell, ...strong }}>{values.total}</Column>
        </Row>
      </Section>

      {values.paymentInstructions ? (
        <Text style={{ ...paragraph, marginTop: "16px" }}>
          {values.paymentInstructions}
        </Text>
      ) : null}
    </EmailLayout>
  );
};
