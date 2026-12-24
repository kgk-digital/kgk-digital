import type { Metadata } from "next";
import { LegalPage, LegalSection, Missing } from "@/components/legal/LegalPage";
import { getLegalInfo, isLegalInfoComplete } from "@/lib/content";

export const metadata: Metadata = { title: "Impressum" };

// Impressum (card #93, PRD V6): legal notice required by § 5 DDG for every
// German website. Data from the setting association.legal (demo values until #61).
export default async function ImprintPage() {
  const legal = await getLegalInfo();

  return (
    <LegalPage eyebrow="Rechtliches" title="Impressum" draft={!isLegalInfoComplete(legal)}>
      <LegalSection title="Angaben gemäß § 5 DDG">
        <p>
          {legal.name}
          <br />
          {legal.address ? (
            legal.address.map((line) => (
              <span key={line}>
                {line}
                <br />
              </span>
            ))
          ) : (
            <Missing what="Anschrift des Vereins (Straße, Hausnummer, PLZ, Ort)" />
          )}
        </p>
      </LegalSection>

      <LegalSection title="Vertreten durch">
        {legal.representatives.length > 0 ? (
          <ul>
            {legal.representatives.map((person) => (
              <li key={person.name}>
                {person.name} ({person.role})
              </li>
            ))}
          </ul>
        ) : (
          <p>
            <Missing what="vertretungsberechtigte Vorstandsmitglieder" />
          </p>
        )}
        <p className="mt-2">Der Vorsitzende und der Generalsekretär vertreten den Verein jeweils allein (Satzung § 6).</p>
      </LegalSection>

      <LegalSection title="Kontakt">
        <p>
          E-Mail:{" "}
          {legal.email ? <a href={`mailto:${legal.email}`}>{legal.email}</a> : <Missing what="E-Mail-Adresse" />}
        </p>
      </LegalSection>

      <LegalSection title="Registereintrag">
        <p>
          Eingetragen im Vereinsregister.
          <br />
          Registergericht: {legal.registerCourt}
          <br />
          Registernummer: {legal.registerNumber}
        </p>
      </LegalSection>

      <LegalSection title="Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV">
        <p>
          {legal.representatives[0]?.name ?? <Missing what="verantwortliche Person" />}
          <br />
          {/* The "c/o" line names the person already written above. */}
          {legal.address ? (
            legal.address.filter((line) => !line.startsWith("c/o ")).join(", ")
          ) : (
            <Missing what="Anschrift" />
          )}
        </p>
      </LegalSection>

      <LegalSection title="Haftung für Links">
        <p>
          Unsere Website enthält Links zu Websites Dritter, auf deren Inhalte wir keinen Einfluss haben. Für diese
          Inhalte ist stets der jeweilige Anbieter verantwortlich. Werden uns Rechtsverletzungen bekannt, entfernen wir
          solche Links umgehend.
        </p>
      </LegalSection>

      <LegalSection title="Verbraucherstreitbeilegung">
        <p>
          Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer
          Verbraucherschlichtungsstelle teilzunehmen.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
