"use client";

import { useActionState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { decideFeePayment, type DecideState } from "./actions";

// Already formatted on the server (language, currency, date).
export type OpenPaymentRow = {
  id: string;
  memberName: string;
  year: string;
  method: string;
  amount: string;
  expectedAmount: string | null;
  paidOn: string;
  reference: string | null;
};

const initialState: DecideState = { status: "idle" };

// Declared payments, each with "confirm" and "reject" (card #87). One state for
// the whole list: the message stays when the decided payment leaves the list.
export function OpenPayments({ payments }: { payments: OpenPaymentRow[] }) {
  const t = useTranslations("BoardFees");
  const [state, formAction, pending] = useActionState(decideFeePayment, initialState);

  // A decision is final: ask once more before sending it.
  function askFirst(event: FormEvent<HTMLFormElement>, payment: OpenPaymentRow) {
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const question = button?.value === "rejected" ? "askReject" : "askConfirm";
    if (!window.confirm(t(question, { name: payment.memberName, amount: payment.amount }))) event.preventDefault();
  }

  return (
    <div className="flex flex-col gap-4">
      {state.status !== "idle" && (
        <Alert
          tone={
            state.status === "error" ? "error" : state.emailFailed ? "warning" : state.status === "confirmed" ? "success" : "info"
          }
        >
          {t(`result.${state.status}`)}
          {state.emailFailed !== undefined && ` ${t(state.emailFailed ? "emailFailed" : "emailSent")}`}
        </Alert>
      )}

      {payments.length === 0 && <p className="text-muted">{t("openEmpty")}</p>}

      {payments.map((payment) => (
        <Card key={payment.id}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg">{payment.memberName}</h3>
            <p className="text-xl font-bold text-brand-900">{payment.amount}</p>
          </div>
          <p className="mt-1 text-muted">
            {t("paymentLine", { year: payment.year, method: payment.method, date: payment.paidOn })}
          </p>
          {payment.reference && <p className="mt-1 font-mono text-[14px] break-words">{payment.reference}</p>}
          {payment.expectedAmount && (
            <Badge tone="yellow" className="mt-2">
              {t("amountDiffers", { amount: payment.expectedAmount })}
            </Badge>
          )}
          <form action={formAction} onSubmit={(event) => askFirst(event, payment)} className="mt-4 flex flex-wrap gap-3">
            <input type="hidden" name="paymentId" value={payment.id} />
            <Button type="submit" name="decision" value="confirmed" size="sm" disabled={pending}>
              {t("confirm")}
            </Button>
            <Button type="submit" name="decision" value="rejected" size="sm" variant="secondary" disabled={pending}>
              {t("reject")}
            </Button>
          </form>
        </Card>
      ))}
    </div>
  );
}
