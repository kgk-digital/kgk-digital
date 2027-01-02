import type { Metadata } from "next";
import { LegalPage, LegalSection, Missing } from "@/components/legal/LegalPage";
import { getLegalInfo, isLegalInfoComplete } from "@/lib/content";

export const metadata: Metadata = { title: "Datenschutzerklärung" };

// Privacy notice (card #93, PRD V6 and § "Données personnelles"). It describes
// what the platform really does: keep it in step with the code (new service,
// new cookie, new form = update this page). Draft until checked by the board.
export default async function PrivacyPage() {
  const legal = await getLegalInfo();
  const contact = legal.email ? <a href={`mailto:${legal.email}`}>{legal.email}</a> : <Missing what="E-Mail-Adresse" />;
  const secretary = legal.representatives.find((person) => person.role === "Generalsekretär");

  return (
    <LegalPage eyebrow="Rechtliches" title="Datenschutzerklärung" draft={!isLegalInfoComplete(legal)}>
      <LegalSection title="1. Verantwortlicher">
        <p>
          {legal.name}
          <br />
          {legal.address ? legal.address.join(", ") : <Missing what="Anschrift des Vereins" />}
          <br />
          E-Mail: {contact}
        </p>
        <p>
          Vertreten durch {legal.representatives.map((person) => `${person.name} (${person.role})`).join(" und ")}.
          Einen Datenschutzbeauftragten müssen wir als kleiner Verein nicht benennen. Anfragen zum Datenschutz
          richten Sie bitte an den Generalsekretär{secretary ? ` (${secretary.name})` : ""} unter der oben genannten
          E-Mail-Adresse.
        </p>
      </LegalSection>

      <LegalSection title="2. Überblick">
        <p>
          Wir verarbeiten personenbezogene Daten nur, soweit es für unsere Website, die Mitgliederverwaltung und
          unsere Veranstaltungen nötig ist. Wir verkaufen keine Daten, nutzen keine Werbung und keine Tracking-Cookies.
          Alle Verbindungen sind verschlüsselt (HTTPS).
        </p>
      </LegalSection>

      <LegalSection title="3. Hosting und Server-Protokolle">
        <p>
          Die Website wird bei Vercel Inc. (USA) betrieben. Beim Aufruf einer Seite werden technisch notwendige Daten
          verarbeitet: IP-Adresse, Datum und Uhrzeit, aufgerufene Seite, Browser und Betriebssystem. Sie dienen der
          Auslieferung und der Sicherheit der Website und werden vom Anbieter nach kurzer Zeit gelöscht.
        </p>
        <p>Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einem sicheren Betrieb).</p>
      </LegalSection>

      <LegalSection title="4. Datenbank, Mitgliederkonten und E-Mails">
        <p>
          Mitgliederdaten, Beiträge, Veranstaltungen und Anmeldungen speichern wir bei Supabase Inc. in einem
          Rechenzentrum in der Europäischen Union. Die Anmeldung im Mitgliederbereich erfolgt ohne Passwort über einen
          Link per E-Mail; Vorstandsmitglieder nutzen zusätzlich eine Zwei-Faktor-Authentifizierung.
        </p>
        <p>
          E-Mails (Anmeldelinks, Bestätigungen, Einladungen) versenden wir über Resend Inc. mit Servern in Irland.
        </p>
        <p>
          Mit allen Dienstleistern bestehen Verträge zur Auftragsverarbeitung (Art. 28 DSGVO). Soweit Daten in die USA
          übermittelt werden, geschieht dies auf Grundlage des EU-US Data Privacy Framework oder von
          Standardvertragsklauseln der EU-Kommission (Art. 45, 46 DSGVO).
        </p>
        <p>
          Zur Sicherheit erstellen wir wöchentlich eine verschlüsselte Sicherungskopie der Datenbank, die 12 Wochen
          aufbewahrt wird. Sie liegt in einem nicht öffentlichen Bereich bei GitHub Inc. (Microsoft, USA); ohne den
          Schlüssel des Vereins ist sie nicht lesbar. Änderungen an Mitglieds- und Zahlungsdaten werden
          protokolliert, damit nachvollziehbar bleibt, wer was geändert hat. Einträge zu Zahlungen bewahren
          wir 10 Jahre auf (steuerliche Aufbewahrungspflicht), alle anderen Einträge 3 Jahre; danach werden
          sie gelöscht.
        </p>
      </LegalSection>

      <LegalSection title="5. Mitgliedsantrag und Mitgliederverwaltung">
        <p>
          Für den Mitgliedsantrag erheben wir Vorname, Nachname, E-Mail-Adresse, Geburtsdatum, Anschrift, freiwillig
          die Telefonnummer, die Beitragsgruppe sowie Ihre Angaben zu den Aufnahmebedingungen (Satzung § 3). Diese
          Daten benötigen wir für die Entscheidung über die Aufnahme und für die Mitgliederverwaltung: Beiträge,
          Einladungen zu Versammlungen und Stimmrecht. Außerdem speichern wir die Sprache, in der Sie den Antrag
          gestellt haben, damit unsere E-Mails Sie in dieser Sprache erreichen. Sie können sie unter „Mein Profil“
          ändern.
        </p>
        <p>
          Für den Mitgliedsausweis erzeugen wir eine zufällige Kennung. Wer den QR-Code des Ausweises scannt, sieht nur,
          ob die Mitgliedschaft im laufenden Geschäftsjahr gültig ist, und Ihren Vornamen. Einen neuen Ausweis können Sie
          jederzeit selbst erstellen; der alte wird damit ungültig.
        </p>
        <p>Mitglied werden können bei uns nur volljährige Personen (ab 18 Jahren).</p>
        <p>Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Mitgliedschaft im Verein nach der Satzung).</p>
        <p>
          Die Daten werden während der Mitgliedschaft gespeichert. Nach dem Austritt, dem Ausschluss oder der
          Ablehnung eines Antrags löschen wir sie, sobald keine gesetzliche Aufbewahrungspflicht mehr besteht.
          Buchungsbelege zu Beiträgen bewahren wir nach den steuerlichen Vorschriften auf (bis zu 10 Jahre, § 147 AO).
        </p>
        <p>
          Wer für den Verein Geld ausgelegt hat, kann im Mitgliederbereich eine Erstattung beantragen. Wir speichern
          Betrag, Datum, Zweck und den Beleg (Foto oder PDF) in einem nicht öffentlichen Speicher in der EU. Sehen können
          ihn nur das Mitglied selbst, Kassenwart, Vorsitz und Kassenprüfer. Rechtsgrundlage: Art. 6 Abs. 1 lit. b und c
          DSGVO. Belege bewahren wir nach den steuerlichen Vorschriften bis zu 10 Jahre auf (§ 147 AO).
        </p>
        <p>
          Neuigkeiten per E-Mail erhalten Sie nur, wenn Sie das ausdrücklich angekreuzt haben (Art. 6 Abs. 1 lit. a
          DSGVO). Sie können diese Einwilligung jederzeit in Ihrem Mitgliederbereich oder per E-Mail widerrufen.
        </p>
        <p>
          Im Mitgliederverzeichnis stehen Sie nur, wenn Sie selbst einen Eintrag anlegen (Art. 6 Abs. 1 lit. a DSGVO).
          Sie wählen, was die anderen Mitglieder sehen: Name sowie freiwillig Wohnort, Studium oder Beruf, wobei Sie
          helfen können, E-Mail-Adresse und Telefonnummer. Nur Mitglieder des Vereins sehen das Verzeichnis. Wenn Sie
          den Eintrag löschen, ist er sofort entfernt.
        </p>
      </LegalSection>

      <LegalSection title="6. Anmeldung zu Veranstaltungen und Ehrenamt">
        <p>
          Gäste ohne Mitgliedskonto geben für die Anmeldung Name und E-Mail-Adresse an. Wir nutzen sie nur für die
          Organisation der Veranstaltung und für die Bestätigung per E-Mail. 30 Tage nach der Veranstaltung löschen wir
          sie automatisch, zusammen mit dem Eintrag über die versandte Bestätigung. Sie können Ihre Einwilligung jederzeit
          widerrufen (Kontaktformular oder E-Mail): Der Vorstand löscht Ihre Anmeldung dann sofort.
          Rechtsgrundlage: Art. 6 Abs. 1 lit. a und b DSGVO.
        </p>
        <p>
          Für ehrenamtliche Aufgaben tragen sich Mitglieder selbst ein. Der Vorstand sieht Name und E-Mail-Adresse der
          Helfer und trägt danach die geholfenen Stunden ein; das Mitglied sieht seine Stunden je Geschäftsjahr, zum
          Beispiel für eine Bescheinigung. Andere Mitglieder sehen nur, wie viele Personen noch gesucht werden.
          Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO. Die Einträge werden mit der Mitgliedschaft gelöscht.
        </p>
      </LegalSection>

      <LegalSection title="7. Beitragszahlung">
        <p>
          Beiträge können Sie per Überweisung oder über PayPal zahlen. Bei PayPal gelten zusätzlich die
          Datenschutzbestimmungen von PayPal (Europe) S.à r.l. et Cie, S.C.A., Luxemburg. Wir erhalten dabei nur die
          Angaben, die zur Zuordnung der Zahlung nötig sind (Name, Betrag, Datum). Rechtsgrundlage: Art. 6 Abs. 1 lit.
          b und c DSGVO.
        </p>
        <p>
          Für Spenden über die Seite „Spenden“ gilt dasselbe: Die Website selbst speichert dabei keine Daten, wir sehen
          die Spende nur auf dem Vereinskonto oder bei PayPal. Rechtsgrundlage: Art. 6 Abs. 1 lit. c DSGVO
          (Buchführungspflicht).
        </p>
      </LegalSection>

      <LegalSection title="8. Schutz der Formulare vor Spam">
        <p>
          Öffentliche Formulare (Mitgliedsantrag, Kontakt, Anmeldung zu Veranstaltungen) schützen wir mit Cloudflare
          Turnstile (Cloudflare Inc., USA). Dabei werden technische Merkmale Ihres Browsers geprüft, um automatisierte
          Anfragen zu erkennen; es werden keine Cookies zu Werbezwecken gesetzt. Rechtsgrundlage: Art. 6 Abs. 1 lit. f
          DSGVO (Schutz vor Missbrauch).
        </p>
      </LegalSection>

      <LegalSection title="9. Cookies">
        <p>Wir setzen nur technisch notwendige Cookies (§ 25 Abs. 2 TDDDG), daher gibt es kein Cookie-Banner:</p>
        <ul>
          <li>
            <strong>NEXT_LOCALE</strong>: merkt sich die gewählte Sprache (Deutsch, Französisch oder Englisch), 1 Jahr.
          </li>
          <li>
            <strong>sb-…-auth-token</strong>: hält Sie nach der Anmeldung im Mitgliederbereich angemeldet; wird beim
            Abmelden gelöscht.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="10. Statistik ohne Cookies">
        <p>
          Um zu sehen, wie oft unsere Seiten besucht werden, nutzen wir Cloudflare Web Analytics (Cloudflare Inc.,
          USA). Es werden keine Cookies gesetzt und kein Profil über Sie erstellt; wir sehen nur zusammengefasste
          Zahlen wie Seitenaufrufe und Herkunftsland. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO.
        </p>
      </LegalSection>

      <LegalSection title="11. Kontakt, Kontaktformular und Patenschaft">
        <p>
          Wenn Sie uns eine E-Mail schreiben, verwenden wir Ihre Angaben nur zur Beantwortung Ihrer Anfrage (Art. 6
          Abs. 1 lit. b oder f DSGVO).
        </p>
        <p>
          Im Kontaktformular erheben wir Name, E-Mail-Adresse, Betreff und Nachricht. Bei einer Patenschaftsanfrage
          (Seite „Neu in Kaiserslautern“) erheben wir Vor- und Nachname, E-Mail-Adresse, Ihre Nachricht und freiwillig
          das Datum Ihrer Ankunft. Der Vorstand nutzt diese Angaben nur, um Ihnen zu antworten oder eine Patin oder
          einen Paten aus dem Verein für Sie zu finden. Rechtsgrundlage ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a
          DSGVO), die Sie jederzeit widerrufen können.
        </p>
        <p>
          Wir löschen diese Angaben spätestens 3 Jahre nach Eingang Ihrer Nachricht automatisch, auf Ihren Wunsch
          auch früher.
        </p>
      </LegalSection>

      <LegalSection title="12. Ihre Rechte">
        <p>Sie haben jederzeit das Recht auf:</p>
        <ul>
          <li>Auskunft über Ihre gespeicherten Daten (Art. 15 DSGVO),</li>
          <li>Berichtigung (Art. 16 DSGVO) – viele Angaben können Sie direkt in Ihrem Profil ändern,</li>
          <li>Löschung (Art. 17 DSGVO) und Einschränkung der Verarbeitung (Art. 18 DSGVO),</li>
          <li>Datenübertragbarkeit (Art. 20 DSGVO),</li>
          <li>Widerspruch gegen Verarbeitungen auf Grundlage berechtigter Interessen (Art. 21 DSGVO),</li>
          <li>Widerruf einer Einwilligung mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO).</li>
        </ul>
        <p>
          Wenden Sie sich dafür an {contact}. Außerdem können Sie sich bei einer Datenschutz-Aufsichtsbehörde
          beschweren, zum Beispiel beim Landesbeauftragten für den Datenschutz und die Informationsfreiheit
          Rheinland-Pfalz.
        </p>
        <p>
          Bei einer Löschung entfernen der Vorsitzende oder der Generalsekretär Ihren Namen, Ihre Kontaktdaten, Ihr
          Geburtsdatum und Ihr Konto auf der Website; Sie sind danach kein Mitglied mehr. Beitragszahlungen bewahren wir
          ohne Ihren Namen auf, solange das Steuerrecht es verlangt (10 Jahre, § 147 AO). Das gilt auch für Anträge auf
          Erstattung mit ihren Belegen; auf einem Beleg kann Ihr Name stehen. Wir antworten Ihnen innerhalb eines Monats
          (Art. 12 Abs. 3 DSGVO).
        </p>
      </LegalSection>

      <p className="text-sm text-muted">Stand: Dezember 2026</p>
    </LegalPage>
  );
}
