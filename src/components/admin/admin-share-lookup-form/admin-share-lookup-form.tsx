"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/commons/button/button";
import { Input } from "@/components/commons/input/input";
import {
  shareLookupLimits,
  shareLookupSchema,
  type ShareLookupValues,
} from "@/lib/admin/sharing/share-privacy";
import { iconSize } from "@/lib/icons";

export interface AdminShareLookupFormProps {
  /** Locks the share ID field to this value, when the page already knows the share. */
  fixedShareId?: string;
  /** Called with trimmed, valid values. The caller records the lookup and moves on. */
  onSubmit: (values: ShareLookupValues) => void;
  /** Button text. Defaults to "Look up share". */
  submitLabel?: string;
}

/**
 * Asks for a share ID and the support request it answers, before an admin may
 * see one share's status. Both are required: the reason is what makes the
 * lookup lawful and goes into the audit log with it.
 */
export const AdminShareLookupForm = ({
  fixedShareId,
  onSubmit,
  submitLabel = "Look up share",
}: AdminShareLookupFormProps) => {
  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<ShareLookupValues>({
    defaultValues: { reason: "", shareId: fixedShareId ?? "" },
  });

  const fieldError = (field: keyof ShareLookupValues) => (value: string) => {
    const result = shareLookupSchema.shape[field].safeParse(value);
    return result.success || result.error.issues[0]?.message;
  };

  return (
    <form
      className="admin-share-lookup-form grid gap-3"
      noValidate
      onSubmit={handleSubmit((values) =>
        onSubmit(shareLookupSchema.parse(values)),
      )}
    >
      <Input
        autoComplete="off"
        error={errors.shareId?.message}
        id="share-lookup-id"
        label="Share ID"
        placeholder="sh_…"
        readOnly={Boolean(fixedShareId)}
        spellCheck={false}
        {...register("shareId", { validate: fieldError("shareId") })}
      />
      <Input
        autoComplete="off"
        error={errors.reason?.message}
        id="share-lookup-reason"
        label="Support request"
        maxLength={shareLookupLimits.reasonMax}
        placeholder="Feedback or email from the owner, with its date"
        {...register("reason", { validate: fieldError("reason") })}
      />
      <Button
        className="justify-self-start"
        icon={
          <MagnifyingGlassIcon
            aria-hidden
            size={iconSize.control}
            weight="bold"
          />
        }
        size="sm"
        type="submit"
        variant="accent"
      >
        {submitLabel}
      </Button>
    </form>
  );
};

export default AdminShareLookupForm;
