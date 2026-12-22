import type {
  Activity,
  BoardMember,
  MembershipFees,
  NewsItem,
  LegalInfo,
  Project,
} from "./types";

// Demo content taken from the client prototype (card #70).
// Temporary: replaced by the tables activities / news (card #60) and settings
// (card #61) once they are merged. Only lib/content/index.ts reads this file.

export const demoActivities: Activity[] = [
  {
    id: "1",
    category: "sport",
    title: {
      de: "Fußballtraining",
      fr: "Entraînement de football",
      en: "Football training",
    },
    startsAt: "2026-11-21T10:00:00+01:00",
    place: {
      de: "Kaiserslautern (Platz folgt)",
      fr: "Kaiserslautern (terrain à venir)",
      en: "Kaiserslautern (pitch to be announced)",
    },
    description: {
      de: "Offenes Training für alle Niveaus. Bitte passende Schuhe mitbringen.",
      fr: "Entraînement ouvert à tous les niveaux. Prévoyez des chaussures adaptées.",
      en: "Open training for all levels. Please bring suitable shoes.",
    },
    capacity: 30,
    registrations: 1,
    isPublic: true,
  },
  {
    id: "2",
    category: "sport",
    title: {
      de: "Hallenfußballturnier",
      fr: "Tournoi de foot en salle",
      en: "Indoor football tournament",
    },
    startsAt: "2026-11-28T14:00:00+01:00",
    place: {
      de: "Kaiserslautern (Halle folgt)",
      fr: "Kaiserslautern (salle à venir)",
      en: "Kaiserslautern (hall to be announced)",
    },
    description: {
      de: "Freundschaftsturnier mit Teams der KGK und befreundeter Vereine.",
      fr: "Tournoi amical avec des équipes de la KGK et d'associations amies.",
      en: "Friendly tournament with teams from KGK and partner clubs.",
    },
    capacity: 60,
    registrations: 2,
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
    description: {
      de: "Treffen für Studierende und Neuankömmlinge: Vorstellung der KGK, Patenschaften, praktische Tipps.",
      fr: "Rencontre pour les étudiants et nouveaux arrivants : présentation de la KGK, parrainages, conseils pratiques.",
      en: "Meeting for students and newcomers: introduction to KGK, mentoring, practical tips.",
    },
    capacity: 50,
    registrations: 2,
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
    description: {
      de: "Praktische Fragen zu Behörden, Wohnen und Studium. Ohne Anmeldung.",
      fr: "Questions pratiques sur les démarches, le logement et les études. Sans inscription.",
      en: "Practical questions about authorities, housing and studies. No sign-up needed.",
    },
    capacity: null,
    registrations: 0,
    isPublic: true,
  },
  {
    id: "4",
    category: "assembly",
    title: {
      de: "Mitgliederversammlung",
      fr: "Assemblée des membres",
      en: "Members' assembly",
    },
    startsAt: "2026-12-19T16:00:00+01:00",
    place: {
      de: "Kaiserslautern (Ort folgt)",
      fr: "Kaiserslautern (lieu à venir)",
      en: "Kaiserslautern (venue to be announced)",
    },
    description: {
      de: "Zweimonatliche Versammlung. Tagesordnung mindestens 7 Tage vorher.",
      fr: "Assemblée bimestrielle. Ordre du jour au moins 7 jours avant.",
      en: "Bimonthly assembly. Agenda at least 7 days ahead.",
    },
    capacity: null,
    registrations: 0,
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
    place: {
      de: "Online und vor Ort",
      fr: "En ligne et sur place",
      en: "Online and on site",
    },
    description: {
      de: "Berufstätige Mitglieder geben Tipps zu Lebenslauf, Anschreiben und Vorstellungsgespräch.",
      fr: "Des membres actifs donnent des conseils sur le CV, la lettre de motivation et l'entretien.",
      en: "Working members share tips on CVs, cover letters and job interviews.",
    },
    capacity: 40,
    registrations: 0,
    isPublic: true,
  },
  {
    id: "6",
    category: "culture",
    title: {
      de: "Kamerunischer Filmabend",
      fr: "Soirée cinéma camerounais",
      en: "Cameroonian film night",
    },
    startsAt: "2027-01-30T19:00:00+01:00",
    place: {
      de: "Kaiserslautern (Ort folgt)",
      fr: "Kaiserslautern (lieu à venir)",
      en: "Kaiserslautern (venue to be announced)",
    },
    description: {
      de: "Vorführung eines kamerunischen Films mit anschließendem Austausch.",
      fr: "Projection d'un film camerounais suivie d'un échange.",
      en: "Screening of a Cameroonian film followed by a discussion.",
    },
    capacity: 80,
    registrations: 0,
    isPublic: true,
  },
  {
    id: "8",
    category: "culture",
    title: {
      de: "KGK Cultural Day",
      fr: "KGK Cultural Day",
      en: "KGK Cultural Day",
    },
    startsAt: "2027-05-22T12:00:00+02:00",
    place: {
      de: "Kaiserslautern (Ort folgt)",
      fr: "Kaiserslautern (lieu à venir)",
      en: "Kaiserslautern (venue to be announced)",
    },
    description: {
      de: "Der Kulturtag der KGK: Küche, Musik, Tanz und Ausstellung. Offen für alle.",
      fr: "La journée culturelle de la KGK : cuisine, musique, danse et exposition. Ouverte à tous.",
      en: "KGK's cultural day: food, music, dance and an exhibition. Open to everyone.",
    },
    capacity: 300,
    registrations: 0,
    isPublic: true,
  },
];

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
