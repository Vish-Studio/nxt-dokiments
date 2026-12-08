import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ setInvoicePayment: vi.fn() }));

vi.mock("@/lib/firebase/server-invoice-runs", () => ({
  setInvoicePayment: mocks.setInvoicePayment,
}));

// The superadmin check has its own tests; here every caller is one.
vi.mock("@/lib/api/with-superadmin", async () => {
  const { handleApiError } = await import("@/lib/api/errors");

  return {
    withSuperadmin:
      (
        handler: (
          request: Request,
          context: unknown,
          session: unknown,
        ) => Promise<Response>,
      ) =>
      async (request: Request, context: unknown) => {
        try {
          return await handler(request, context, {
            idToken: "t",
            user: { uid: "u_admin" },
          });
        } catch (error) {
          return handleApiError(error);
        }
      },
  };
});

const { PUT } =
  await import("@/app/api/admin/invoices/[id]/sends/[sendId]/payment/route");

const call = (body: unknown, sendId = "2026-12-01_u_1", id = "run_1") =>
  PUT(
    new Request(
      `http://localhost/api/admin/invoices/${id}/sends/${sendId}/payment`,
      {
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      },
    ),
    { params: Promise.resolve({ id, sendId }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.setInvoicePayment.mockResolvedValue({
    invoice: { paidBy: "u_admin" },
    kind: "updated",
  });
});

describe("PUT /api/admin/invoices/{id}/sends/{sendId}/payment", () => {
  it("marks the invoice paid as the caller, with a trimmed note", async () => {
    const response = await call({ note: "  MCB ref 4471 ", paid: true });

    expect(response.status).toBe(200);
    expect(mocks.setInvoicePayment).toHaveBeenCalledWith(
      "run_1",
      "2026-12-01_u_1",
      { note: "MCB ref 4471" },
      "u_admin",
      "t",
    );
  });

  it("marks it unpaid again", async () => {
    await call({ paid: false });

    expect(mocks.setInvoicePayment.mock.calls[0][2]).toBeNull();
  });

  it("refuses malformed IDs and bodies before touching Firestore", async () => {
    expect((await call({ paid: true }, "not-a-send")).status).toBe(404);
    expect((await call({ paid: true }, undefined, "../x")).status).toBe(404);
    expect((await call({ paid: "yes" })).status).toBe(400);
    expect((await call({ note: "x".repeat(201), paid: true })).status).toBe(
      400,
    );
    expect(mocks.setInvoicePayment).not.toHaveBeenCalled();
  });

  it("answers 404 for no such invoice and 409 for one that never went out", async () => {
    mocks.setInvoicePayment.mockResolvedValueOnce({ kind: "not-found" });
    expect((await call({ paid: true })).status).toBe(404);

    mocks.setInvoicePayment.mockResolvedValueOnce({ kind: "not-sent" });
    expect((await call({ paid: true })).status).toBe(409);
  });
});
