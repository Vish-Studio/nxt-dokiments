import { createElement } from "react";

import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";

import { writeLineItems } from "@/lib/market-place/line-items";

import { InvoiceEmail, invoiceEmailSubject } from "./invoice-email";

const values = {
  date: "2026-12-01",
  dueDate: "2026-12-15",
  fromEmail: "billing@dokiments.com",
  fromName: "Dokiments",
  invoiceNumber: "DOK-202612-0007",
  items: writeLineItems([
    {
      description: "Dokiments Silver plan, December 2026",
      price: "12.00",
      quantity: "1",
    },
    { description: "Extra seat", price: "5", quantity: "2" },
  ]),
  paymentInstructions: "Paid automatically from the card on your account.",
  subtotal: "$22.00",
  tax: "15%",
  toEmail: "maya@laurent.test",
  toName: "Laurent Studio",
  total: "$25.30",
};

describe("InvoiceEmail", () => {
  it("shows the number, dates, parties, lines, totals and payment note", async () => {
    const html = await render(createElement(InvoiceEmail, { values }));

    expect(html).toContain("Invoice DOK-202612-0007");
    expect(html).toContain("01/12/2026");
    expect(html).toContain("15/12/2026");
    expect(html).toContain("Laurent Studio");
    expect(html).toContain("Dokiments Silver plan, December 2026");
    expect(html).toContain("Extra seat × 2");
    expect(html).toContain("10.00");
    expect(html).toContain("$25.30");
    expect(html).toContain("Paid automatically from the card on your account.");
  });

  it("escapes markup in filled-in values", async () => {
    const html = await render(
      createElement(InvoiceEmail, {
        values: {
          ...values,
          paymentInstructions: "<script>x</script>",
          toName: "<b>Pwned</b>",
        },
      }),
    );

    expect(html).not.toContain("<script>x</script>");
    expect(html).not.toContain("<b>Pwned</b>");
  });
});

describe("invoiceEmailSubject", () => {
  it("names the invoice number", () => {
    expect(invoiceEmailSubject(values)).toBe(
      "Your Dokiments invoice DOK-202612-0007",
    );
  });
});
