import "server-only";
import { getTranslations } from "next-intl/server";
import { getBoardEmail, getEmailSender, emailLog } from "@/adapters/email";
import type { EmailLocale } from "@/adapters/email/types";
import type { PublicMessage } from "@/domain/messages/publicMessage";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/services/email/sendEmail";

const logError = (message: string, error: unknown) =>
  console.error(message, error instanceof Error ? error.message : error);

// Saves a contact message or mentoring request for the board (card #119).
// Visitors have no right on the table: the server writes it with the secret key.
export async function savePublicMessage(message: PublicMessage, locale: EmailLocale): Promise<void> {
  const { error } = await createAdminClient()
    .from("messages")
    .insert({
      kind: message.kind,
      sender_name: message.name,
      sender_email: message.email,
      topic: message.kind === "contact" ? message.topic : null,
      arrival_date: message.kind === "mentoring" && message.arrivalDate ? message.arrivalDate : null,
      subject: message.kind === "contact" ? message.topic : "mentoring",
      body: message.message,
      locale,
    });
  if (error) throw new Error(`message not saved: ${error.code} ${error.message}`);
}

// E-mail contact-received to the board, in German, with the sender as
// Reply-To. Never throws: the message is saved and the board sees it anyway.
export async function notifyBoard(message: PublicMessage): Promise<void> {
  try {
    const to = await getBoardEmail();
    if (!to) {
      console.info("[email] site.contact_email is not set: board not told of a new message");
      return;
    }
    const t = await getTranslations({ locale: "de", namespace: "PublicMessages" });
    await sendEmail(
      {
        template: "contact-received",
        to,
        locale: "de",
        replyTo: message.email,
        data: {
          kind: message.kind,
          name: message.name,
          email: message.email,
          topic: message.kind === "contact" ? t(`topics.${message.topic}`) : undefined,
          arrivalDate: message.kind === "mentoring" ? message.arrivalDate : undefined,
          message: message.message,
        },
      },
      { sender: getEmailSender(), log: emailLog, logError },
    );
  } catch (error) {
    logError("board not told of a new message", error);
  }
}
