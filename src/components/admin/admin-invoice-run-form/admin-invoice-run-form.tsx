"use client";

import { PaperPlaneTiltIcon, ReceiptIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminChoiceGroup } from "@/components/admin/admin-choice-group/admin-choice-group";
import { AdminFormSection } from "@/components/admin/admin-form-section/admin-form-section";
import { AdminLockedField } from "@/components/admin/admin-locked-field/admin-locked-field";
import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { Button } from "@/components/commons/button/button";
import { ConfirmDialog } from "@/components/commons/confirm-dialog/confirm-dialog";
import { Input } from "@/components/commons/input/input";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { Select } from "@/components/commons/select/select";
import { TemplateDocument } from "@/components/commons/template-document/template-document";
import { TemplateForm } from "@/components/commons/template-form/template-form";
import {
  type InvoiceRunInput,
  useSaveInvoiceRunMutation,
  useSendInvoiceRunMutation,
} from "@/hooks/queries/use-admin-invoices";
import { formatDate, pluralise } from "@/lib/admin/format";
import {
  describeInvoiceSchedule,
  getInvoiceRunStatus,
  type InvoiceAudience,
  invoiceAudienceLabels,
  invoiceAudiences,
  type InvoiceRun,
  type InvoiceRunErrors,
  invoiceRunStatusLabels,
  type InvoiceScheduleKind,
  invoiceScheduleKinds,
  invoiceTemplateLabel,
  invoiceTemplates,
  listInvoiceRecipients,
  nextSendDays,
  perSubscriberKeys,
  subscriberInvoiceValues,
  validateInvoiceRun,
} from "@/lib/admin/invoices/subscriber-invoice";
import {
  formatDayKey,
  scheduleStatusTones,
  toDayKey,
} from "@/lib/admin/schedule";
import { iconSize } from "@/lib/icons";
import { tierLabels } from "@/lib/market-place";
import type { AdminUserAccount } from "@/types/admin";
import { useToastStore } from "@/stores/toast-store";

export interface AdminInvoiceRunFormProps {
  /** The paying accounts, from `/api/admin/billing-accounts`; the form picks the subscribers. */
  accounts: readonly AdminUserAccount[];
  /** The run as stored, or a blank draft (`id: ""`) for a new one. */
  initial: InvoiceRun;
}

const LIST_HREF = "/admin/invoices";

const scheduleLabels: Record<InvoiceScheduleKind, string> = {
  monthly: "Every month",
  now: "Send now",
  once: "On a date",
};

/** The editable part of a run, as the API takes it. */
const toInput = (run: InvoiceRun): InvoiceRunInput => ({
  audience: run.audience,
  dayOfMonth: run.dayOfMonth,
  dueInDays: run.dueInDays,
  name: run.name.trim(),
  numberPrefix: run.numberPrefix,
  schedule: run.schedule,
  startsOn: run.startsOn,
  state: run.state,
  templateId: run.templateId,
  values: Object.fromEntries(
    Object.entries(run.values).filter(
      ([key]) => !(perSubscriberKeys as readonly string[]).includes(key),
    ),
  ),
});

/**
 * The invoice run editor's form and live preview.
 *
 * Three sections (Who, When, Invoice) beside the real `TemplateDocument`
 * filled for one subscriber. The Invoice section is the app's own
 * `TemplateForm`, so a superadmin fills the invoice exactly as a user fills a
 * document on their editor page; fields that differ per subscriber
 * (`perSubscriberKeys`) show as locked. "Preview for" steps through every
 * recipient.
 *
 * Schedule saves the run as published for the daily send. A send-now run is
 * saved, then sent at once from the signed-in session, after confirming.
 */
export const AdminInvoiceRunForm = ({
  accounts,
  initial,
}: AdminInvoiceRunFormProps) => {
  const router = useRouter();
  const showToast = useToastStore((state) => state.showToast);
  const saveRun = useSaveInvoiceRunMutation();
  const sendRun = useSendInvoiceRunMutation();

  const [today] = useState(toDayKey);
  const [draft, setDraft] = useState<InvoiceRun>(initial);
  const [previewUid, setPreviewUid] = useState("");
  const [errors, setErrors] = useState<InvoiceRunErrors>({});
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const isNew = !initial.id;
  const isBusy = saveRun.isPending || sendRun.isPending;
  const isSentOnce =
    Boolean(initial.lastIssueDay) && initial.schedule !== "monthly";
  const recipients = listInvoiceRecipients(accounts, draft.audience);
  const previewIndex = Math.max(
    0,
    recipients.findIndex((account) => account.uid === previewUid),
  );
  const previewAccount = recipients[previewIndex];
  const template =
    invoiceTemplates.find((item) => item.id === draft.templateId) ??
    invoiceTemplates[0];
  const upcoming =
    draft.schedule === "now" ? [] : nextSendDays(draft, today, 3);
  const issueDay = upcoming[0] ?? today;
  const previewValues = previewAccount
    ? subscriberInvoiceValues({
        account: previewAccount,
        issueDay,
        run: draft,
        template,
      })
    : draft.values;
  const savedStatus = isNew ? "draft" : getInvoiceRunStatus(initial, today);

  const lockedSlots = Object.fromEntries(
    perSubscriberKeys.map((key) => [
      key,
      <AdminLockedField
        key={key}
        label={template.fields.find((field) => field.key === key)?.label ?? key}
        reason={
          key === "subtotal" || key === "total"
            ? "Worked out for each subscriber"
            : "Filled for each subscriber"
        }
      />,
    ]),
  );

  const update = (changes: Partial<InvoiceRun>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setErrors({});
  };

  const save = async (state: InvoiceRun["state"]) =>
    saveRun.mutateAsync({
      id: initial.id || undefined,
      input: toInput({ ...draft, state }),
    });

  const requestSend = () => {
    const found = validateInvoiceRun(draft, recipients.length);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      showToast({
        message: "Fix the highlighted fields first.",
        tone: "error",
      });
      return;
    }

    setIsConfirmOpen(true);
  };

  const confirm = async () => {
    try {
      const saved = await save("published");

      if (draft.schedule === "now") {
        const summary = await sendRun.mutateAsync(saved.id);
        const notes = [
          summary.remaining > 0
            ? `${summary.remaining} still to send: send again`
            : "",
          summary.failed > 0
            ? `${summary.failed} failed: send again to retry`
            : "",
          summary.undeliverable > 0
            ? `${summary.undeliverable} undeliverable address(es)`
            : "",
          summary.needsReview > 0
            ? `${summary.needsReview} to check by hand`
            : "",
        ].filter(Boolean);
        showToast({
          message: `${pluralise(summary.sent, "invoice")} sent.${notes.length ? ` ${notes.join("; ")}.` : ""}`,
          tone: notes.length ? "error" : "success",
        });
      } else {
        showToast({
          message: `Run scheduled. First send ${formatDayKey(upcoming[0] ?? draft.startsOn)}.`,
          tone: "success",
        });
      }

      setIsConfirmOpen(false);
      router.push(LIST_HREF);
    } catch (error) {
      setIsConfirmOpen(false);
      showToast({
        message:
          error instanceof Error ? error.message : "Something went wrong.",
        tone: "error",
      });
    }
  };

  const saveAsDraft = async () => {
    if (!draft.name.trim()) {
      setErrors({ name: "Add a name so you can find it later." });
      return;
    }

    try {
      await save("draft");
      showToast({
        message: initial.state === "published" ? "Run paused." : "Draft saved.",
        tone: "success",
      });
      router.push(LIST_HREF);
    } catch (error) {
      showToast({
        message:
          error instanceof Error ? error.message : "Something went wrong.",
        tone: "error",
      });
    }
  };

  return (
    <div className="admin-invoice-run-form grid gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-nox-noir/70">
        <AdminStatusPill
          label={isNew ? "New draft" : invoiceRunStatusLabels[savedStatus]}
          tone={isNew ? "neutral" : scheduleStatusTones[savedStatus]}
        />
        <span>
          {isNew
            ? "Not saved yet"
            : `Last edited ${formatDate(initial.updatedAt)} · ${pluralise(initial.sentCount, "invoice")} sent`}
        </span>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <form
          className="flex flex-col overflow-hidden rounded-box border border-steel-mist bg-base-100"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            requestSend();
          }}
        >
          <div className="grid gap-8 p-5 sm:p-6">
            <AdminFormSection
              number={1}
              title="Who"
            >
              <Input
                error={errors.name}
                id="invoice-run-name"
                label="Run name"
                maxLength={60}
                onChange={(event) => update({ name: event.target.value })}
                placeholder="Monthly subscriptions"
                value={draft.name}
              />
              <AdminChoiceGroup<InvoiceAudience>
                label="Send to"
                onChange={(audience) => {
                  update({ audience });
                  setPreviewUid("");
                }}
                options={invoiceAudiences.map((audience) => ({
                  label: `${invoiceAudienceLabels[audience]} (${listInvoiceRecipients(accounts, audience).length})`,
                  value: audience,
                }))}
                value={draft.audience}
                variant="chip"
              />
              {errors.recipients ? (
                <p className="text-sm text-error">{errors.recipients}</p>
              ) : null}
              <p className="text-xs text-nox-noir/60">
                Monthly subscribers are accounts on Silver ($12) or Gold ($29).
                Each gets their own invoice by email.
              </p>
            </AdminFormSection>

            <AdminFormSection
              number={2}
              title="When"
            >
              <AdminChoiceGroup<InvoiceScheduleKind>
                label="Send"
                onChange={(schedule) => update({ schedule })}
                options={invoiceScheduleKinds.map((schedule) => ({
                  label: scheduleLabels[schedule],
                  value: schedule,
                }))}
                value={draft.schedule}
                variant="chip"
              />
              {draft.schedule === "now" ? null : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    error={errors.startsOn}
                    id="invoice-run-starts"
                    label={
                      draft.schedule === "monthly" ? "First month" : "Send on"
                    }
                    min={today}
                    onChange={(event) =>
                      update({ startsOn: event.target.value })
                    }
                    type="date"
                    value={draft.startsOn}
                  />
                  {draft.schedule === "monthly" ? (
                    <div className="grid gap-1">
                      <Select
                        label="Day of the month"
                        onChange={(event) =>
                          update({ dayOfMonth: Number(event.target.value) })
                        }
                        options={Array.from({ length: 28 }, (_, index) => ({
                          label: String(index + 1),
                          value: String(index + 1),
                        }))}
                        value={String(draft.dayOfMonth)}
                      />
                      {errors.dayOfMonth ? (
                        <span className="text-sm text-error">
                          {errors.dayOfMonth}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}
              <p className="text-xs text-nox-noir/60">
                {describeInvoiceSchedule(draft)}
                {upcoming.length
                  ? `. Next: ${upcoming.map(formatDayKey).join(", ")}`
                  : ""}
                . Scheduled runs go out with the daily send at 06:00 UTC.
              </p>
            </AdminFormSection>

            <AdminFormSection
              number={3}
              title="Invoice"
            >
              <AdminChoiceGroup<string>
                label="Design"
                onChange={(templateId) => update({ templateId })}
                options={invoiceTemplates.map((item) => ({
                  label: `${invoiceTemplateLabel(item)} · ${tierLabels[item.tier]}`,
                  value: item.id,
                }))}
                value={draft.templateId}
                variant="chip"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  className="font-mono"
                  error={errors.numberPrefix}
                  id="invoice-run-prefix"
                  label="Number starts with"
                  maxLength={10}
                  onChange={(event) =>
                    update({ numberPrefix: event.target.value })
                  }
                  value={draft.numberPrefix}
                />
                <Select
                  label="Due"
                  onChange={(event) =>
                    update({ dueInDays: Number(event.target.value) })
                  }
                  options={[0, 7, 14, 30].map((days) => ({
                    label: days === 0 ? "On receipt" : `In ${days} days`,
                    value: String(days),
                  }))}
                  value={String(draft.dueInDays)}
                />
              </div>
              <p className="text-xs text-nox-noir/60">
                Fill the invoice as you would a document. Line items you add go
                under each subscriber&apos;s plan line; recipient, number, dates
                and totals are filled for each subscriber.
              </p>
              {errors.fromName ? (
                <p className="text-sm text-error">{errors.fromName}</p>
              ) : null}
              <TemplateForm
                fieldSlots={lockedSlots}
                fields={template.fields}
                onChange={(key, value) =>
                  setDraft((current) => ({
                    ...current,
                    values: { ...current.values, [key]: value },
                  }))
                }
                values={draft.values}
              />
            </AdminFormSection>
          </div>

          <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-steel-mist/70 bg-base-100 px-5 py-4 sm:px-6">
            <LinkButton
              href={LIST_HREF}
              size="sm"
              variant="outline"
            >
              Cancel
            </LinkButton>
            <span className="flex-1" />
            <Button
              disabled={isBusy}
              icon={null}
              onClick={() => void saveAsDraft()}
              size="sm"
              type="button"
              variant="secondary"
            >
              {initial.state === "published" ? "Pause run" : "Save draft"}
            </Button>
            <Button
              disabled={isBusy || isSentOnce}
              icon={
                <PaperPlaneTiltIcon
                  aria-hidden
                  size={iconSize.control}
                  weight="bold"
                />
              }
              iconPosition="left"
              size="sm"
              type="submit"
              variant="primary"
            >
              {isSentOnce
                ? "Sent"
                : draft.schedule === "now"
                  ? `Send ${recipients.length}`
                  : "Schedule"}
            </Button>
          </div>
        </form>

        <section
          aria-label="Invoice preview"
          className="grid gap-3 xl:sticky xl:top-28"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-title text-xs font-bold uppercase text-nox-noir/60">
                Preview
              </p>
              <h2 className="font-title text-xl font-bold text-nox-noir">
                {previewAccount
                  ? `Invoice ${previewIndex + 1} of ${recipients.length}`
                  : "No recipients"}
              </h2>
            </div>
            {recipients.length > 0 ? (
              <div className="w-full sm:w-64">
                <Select
                  label="Preview for"
                  onChange={(event) => setPreviewUid(event.target.value)}
                  options={recipients.map((account) => ({
                    label: account.displayName,
                    value: account.uid,
                  }))}
                  value={previewAccount?.uid ?? ""}
                />
              </div>
            ) : null}
          </div>
          <div className="max-h-168 overflow-y-auto rounded-box bg-base-200 p-3 sm:p-5">
            {previewAccount ? (
              <TemplateDocument
                density="compact"
                template={template}
                values={previewValues}
              />
            ) : (
              <p className="p-6 text-center text-sm text-nox-noir/60">
                Nobody is on this plan yet, so there is nothing to preview.
              </p>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        confirmLabel={
          draft.schedule === "now"
            ? `Send ${pluralise(recipients.length, "invoice")}`
            : "Schedule run"
        }
        confirmLoading={isBusy}
        confirmVariant="primary"
        description={
          draft.schedule === "now"
            ? `Each account in "${invoiceAudienceLabels[draft.audience]}" gets their own ${invoiceTemplateLabel(template).toLowerCase()} by email, now. This can't be undone.`
            : `${describeInvoiceSchedule(draft)}. Each send emails everyone on the plan that day (${pluralise(recipients.length, "account")} today).`
        }
        icon={ReceiptIcon}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => void confirm()}
        open={isConfirmOpen}
        title={
          draft.schedule === "now"
            ? `Send ${pluralise(recipients.length, "invoice")} now?`
            : "Schedule this invoice run?"
        }
        tone="brand"
      />
    </div>
  );
};

export default AdminInvoiceRunForm;
