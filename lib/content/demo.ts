import type {
  BoardMember,
  MembershipFees,
  NewsItem,
  LegalInfo,
  Project,
} from "./types";

// Demo content taken from the client prototype (card #70).
// Temporary: replaced by the tables activities / news (card #60) and settings
// (card #61) once they are merged. Only lib/content/index.ts reads this file.

export const demoNews: NewsItem[] = [
  {
    slug: "start-kgk-digital",
    publishedOn: "2026-11-15",
    title: {
      de: "Start von KGK Digital",
      fr: "Lancement de KGK Digital",
      en: "KGK Digital launches",
    },
    text: {
      de: "Die KGK geht digital: Online-Mitgliedsantrag, Veranstaltungskalender, Mitgliederbereich und Beitrag per PayPal oder Überweisung.",
      fr: "La KGK passe au numérique : adhésion en ligne, calendrier des activités, espace membre et cotisation par PayPal ou virement.",
      en: "KGK goes digital: online membership application, events calendar, members' area and fee payment via PayPal or bank transfer.",
    },
  },
  {
    slug: "neuer-vorstand-2026",
    publishedOn: "2026-10-24",
    title: {
      de: "Neuer Vorstand für 2026–2028",
      fr: "Un nouveau bureau pour 2026–2028",
      en: "New board for 2026–2028",
    },
    text: {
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
    text: {
      de: "Küche, Logistik, Kommunikation: Werden Sie Teil des Organisationsteams für den Kulturtag.",
      fr: "Cuisine, logistique, communication : rejoignez l'équipe d'organisation de la Journée culturelle.",
      en: "Kitchen, logistics, communication: join the team organising the Cultural Day.",
    },
  },
];

// Annual fees confirmed with the client (December 2026).
export const demoFees: MembershipFees = { student: 25, worker: 30 };

// Board elected on 24.10.2026 (current board, confirmed with the client).
export const demoBoard: BoardMember[] = [
  {
    name: "Armand Sigahnou",
    role: { de: "Vorsitzender", fr: "Président", en: "Chair" },
  },
  {
    name: "Kamto Franck",
    role: {
      de: "Stellv. Vorsitzender",
      fr: "Vice-président",
      en: "Vice chair",
    },
  },
  {
    name: "Raoul Fouefack",
    role: {
      de: "Generalsekretär",
      fr: "Secrétaire général",
      en: "Secretary general",
    },
  },
  {
    name: "Dorval Mougoue",
    role: { de: "Schatzmeisterin", fr: "Trésorière", en: "Treasurer" },
  },
  {
    name: "Divan Kouemeni",
    role: {
      de: "Sport & Kultur",
      fr: "Sports & Culture",
      en: "Sport & culture",
    },
  },
  {
    name: "Steeve Kamla",
    role: {
      de: "Berater (beratend)",
      fr: "Conseiller (consultatif)",
      en: "Adviser (consultative)",
    },
  },
];

export const demoProjects: Project[] = [
  {
    name: "KGK Digital",
    description: {
      de: "Gemeinsame Werkzeuge, Online-Antrag, Kalender.",
      fr: "Outils communs, adhésion en ligne, calendrier.",
      en: "Shared tools, online membership, calendar.",
    },
  },
  {
    name: "KGK Youth",
    description: {
      de: "Treffen, Willkommen und Ehrenamt für Junge.",
      fr: "Rencontres, accueil et bénévolat des jeunes.",
      en: "Meetups, welcome and volunteering for young people.",
    },
  },
  {
    name: "KGK Connect",
    description: {
      de: "Lokales Netzwerk und Partnerschaften.",
      fr: "Réseau local et partenariats.",
      en: "Local network and partnerships.",
    },
  },
  {
    name: "KGK Cultural Day",
    description: {
      de: "Das Schaufenster kamerunischer Kultur.",
      fr: "La vitrine des cultures camerounaises.",
      en: "The showcase of Cameroonian culture.",
    },
  },
  {
    name: "KGK Help & Connect",
    description: {
      de: "Hilfe, Orientierung und Begleitung.",
      fr: "Entraide, orientation et accompagnement.",
      en: "Support, guidance and mentoring.",
    },
  },
];

// Register entry from the statute and the footer; address and e-mail are still
// missing (to be given by the board). Representatives: statute § 6.4.
export const demoLegal: LegalInfo = {
  name: "Kamerunische Gemeinschaft in Kaiserslautern e.V.",
  registerCourt: "Amtsgericht Kaiserslautern",
  registerNumber: "VR 30581",
  address: null,
  email: null,
  representatives: [
    { name: "Armand Sigahnou", role: "Vorsitzender" },
    { name: "Raoul Fouefack", role: "Generalsekretär" },
  ],
};
