import "server-only";
import { emailLog, getEmailSender } from "@/adapters/email";
import type { EmailLocale } from "@/adapters/email/types";
import { guestAnswers, type GuestAnswer, type GuestRegistration } from "@/domain/events/guestRegistration";
import { getPublicActivity } from "@/lib/content";
import { requestOrigin } from "@/lib/forms/guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/services/email/sendEmail";

// Guest sign-up for a public event (card #72). Visitors have no right on the
// table registrations: the server calls the database function with the secret
// key, after Turnstile and the limit per IP (lib/forms/guard.ts).

const logError = (message: string, error: unknown) =>
  console.error(message, error instanceof Error ? error.message : error);

export async function registerGuest(guest: GuestRegistration): Promise<GuestAnswer> {
  const { data, error } = await createAdminClient().rpc("register_guest_for_event", {
    p_event_id: guest.eventId,
    p_name: guest.name,
    p_email: guest.email,
  });
  if (error) throw new Error(`register_guest_for_event failed: ${error.code} ${error.message}`);
  if (!(guestAnswers as readonly string[]).includes(data)) {
    throw new Error("register_guest_for_event gave an unknown answer");
  }
  return data as GuestAnswer;
}

// E-mail event-registration to the guest, in the language of the form. Never
// throws: the sign-up is saved and the board sees it anyway.
export async function sendGuestConfirmation(guest: GuestRegistration, locale: EmailLocale): Promise<void> {
  try {
    const activity = await getPublicActivity(guest.eventId);
    if (!activity) return;
    const origin = await requestOrigin();
    await sendEmail(
      {
        template: "event-registration",
        to: guest.email,
        locale,
        data: {
          name: guest.name,
          title: activity.title[locale],
          startsAt: activity.startsAt,
          place: activity.place[locale],
          eventUrl: `${origin}/${locale}/aktivitaeten/${activity.id}`,
          contactUrl: `${origin}/${locale}/kontakt`,
        },
      },
      { sender: getEmailSender(), log: emailLog, logError },
    );
  } catch (error) {
    logError("guest confirmation not sent", error);
  }
}
