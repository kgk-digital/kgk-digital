import type { Activity, MembershipFees, NewsItem } from "./types";

// Demo content taken from the client prototype (card #70).
// Temporary: replaced by the tables activities / news (card #60) and settings
// (card #61) once they are merged. Only lib/content/index.ts reads this file.

export const demoActivities: Activity[] = [
  {
    id: "1",
    category: "sport",
    title: { de: "Fußballtraining", fr: "Entraînement de football", en: "Football training" },
    startsAt: "2026-11-21T10:00:00+01:00",
    place: {
      de: "Kaiserslautern (Platz folgt)",
      fr: "Kaiserslautern (terrain à venir)",
      en: "Kaiserslautern (pitch to be announced)",
    },
    isPublic: true,
  },
  {
    id: "2",
    category: "sport",
    title: { de: "Hallenfußballturnier", fr: "Tournoi de foot en salle", en: "Indoor football tournament" },
    startsAt: "2026-11-28T14:00:00+01:00",
    place: {
      de: "Kaiserslautern (Halle folgt)",
      fr: "Kaiserslautern (salle à venir)",
      en: "Kaiserslautern (hall to be announced)",
    },
    isPublic: true,
  },
  {
    id: "3",
    category: "youth",
    title: {
      de: "Willkommensabend für Neuankömmlinge",
      fr: "Soirée d'accueil des nouveaux arrivants",
      en: "Welcome evening for newcomers",
    },
    startsAt: "2026-12-05T18:00:00+01:00",
    place: {
      de: "Kaiserslautern (Ort folgt)",
      fr: "Kaiserslautern (lieu à venir)",
      en: "Kaiserslautern (venue to be announced)",
    },
    isPublic: true,
  },
  {
    id: "9",
    category: "support",
    title: {
      de: "Sprechstunde Hilfe & Orientierung",
      fr: "Permanence entraide et orientation",
      en: "Help and orientation drop-in",
    },
    startsAt: "2026-12-12T15:00:00+01:00",
    place: { de: "Online", fr: "En ligne", en: "Online" },
    isPublic: true,
  },
  {
    id: "4",
    category: "assembly",
    title: { de: "Mitgliederversammlung", fr: "Assemblée des membres", en: "Members' assembly" },
    startsAt: "2026-12-19T16:00:00+01:00",
    place: {
      de: "Kaiserslautern (Ort folgt)",
      fr: "Kaiserslautern (lieu à venir)",
      en: "Kaiserslautern (venue to be announced)",
    },
    isPublic: false,
  },
  {
    id: "5",
    category: "career",
    title: {
      de: "Workshop: Bewerben in Deutschland",
      fr: "Atelier : postuler en Allemagne",
      en: "Workshop: applying for jobs in Germany",
    },
    startsAt: "2027-01-16T15:00:00+01:00",
    place: { de: "Online und vor Ort", fr: "En ligne et sur place", en: "Online and on site" },
    isPublic: true,
  },
  {
    id: "6",
    category: "culture",
    title: { de: "Kamerunischer Filmabend", fr: "Soirée cinéma camerounais", en: "Cameroonian film night" },
    startsAt: "2027-01-30T19:00:00+01:00",
    place: {
      de: "Kaiserslautern (Ort folgt)",
      fr: "Kaiserslautern (lieu à venir)",
      en: "Kaiserslautern (venue to be announced)",
    },
    isPublic: true,
  },
  {
    id: "8",
    category: "culture",
    title: { de: "KGK Cultural Day", fr: "KGK Cultural Day", en: "KGK Cultural Day" },
    startsAt: "2027-05-22T12:00:00+02:00",
    place: {
      de: "Kaiserslautern (Ort folgt)",
      fr: "Kaiserslautern (lieu à venir)",
      en: "Kaiserslautern (venue to be announced)",
    },
    isPublic: true,
  },
];

export const demoNews: NewsItem[] = [
  {
    slug: "start-kgk-digital",
    publishedOn: "2026-11-15",
    title: { de: "Start von KGK Digital", fr: "Lancement de KGK Digital", en: "KGK Digital launches" },
    excerpt: {
      de: "Die KGK geht digital: Online-Mitgliedsantrag, Veranstaltungskalender, Mitgliederbereich und Beitrag per PayPal oder Überweisung.",
      fr: "La KGK passe au numérique : adhésion en ligne, calendrier des activités, espace membre et cotisation par PayPal ou virement.",
      en: "KGK goes digital: online membership application, events calendar, members' area and fee payment via PayPal or bank transfer.",
    },
  },
  {
    slug: "neuer-vorstand-2026",
    publishedOn: "2026-10-24",
    title: { de: "Neuer Vorstand für 2026–2028", fr: "Un nouveau bureau pour 2026–2028", en: "New board for 2026–2028" },
    excerpt: {
      de: "Die Jahreshauptversammlung vom 24. Oktober 2026 hat einen neuen Vorstand gewählt. Vier Schwerpunkte: zusammenbringen, modernisieren, sichtbar werden, aufbauen.",
      fr: "L'assemblée générale du 24 octobre 2026 a élu un nouveau bureau. Quatre axes : rassembler, moderniser, gagner en visibilité, construire.",
      en: "The annual general meeting of 24 October 2026 elected a new board. Four priorities: bring people together, modernise, become visible, build.",
    },
  },
  {
    slug: "helfer-cultural-day",
    publishedOn: "2026-11-05",
    title: {
      de: "Helfende Hände für den Cultural Day gesucht",
      fr: "Bénévoles recherchés pour le Cultural Day",
      en: "Volunteers wanted for the Cultural Day",
    },
    excerpt: {
      de: "Küche, Logistik, Kommunikation: Werde Teil des Organisationsteams für den Kulturtag.",
      fr: "Cuisine, logistique, communication : rejoignez l'équipe d'organisation de la Journée culturelle.",
      en: "Kitchen, logistics, communication: join the team organising the Cultural Day.",
    },
  },
];

// Amounts still to be confirmed by the assembly (Trello ❓ "Cotisations 25 € / 30 €").
export const demoFees: MembershipFees = { student: 25, worker: 30 };
