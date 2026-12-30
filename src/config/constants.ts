import type { NclcBandRow, SubscriptionPlan, TcfModuleCode } from '../types';

export const SUPABASE_PROJECT_META = {
  projectName: 'tcf-canada-pro',
  projectRef: 'ooaaprqrglvloucnnwrp',
  region: 'Paris',
  maxActiveDevices: 2,
} as const;

/**
 * Immutable Founder identifiers used strictly as a protection guard
 * (preventing demotion/suspension/deletion). Privileges ALWAYS come from
 * `public.user_roles` containing `'super_admin'`.
 */
export const FOUNDER_PROTECTED_META = {
  userId: 'ccedb058-1145-4b80-8354-a3953fe9fcd4',
  email: 'yombivictor@gmail.com',
} as const;

export function isFounderAccount(
  userId?: string | null,
  email?: string | null
): boolean {
  if (userId && userId === FOUNDER_PROTECTED_META.userId) return true;
  if (email && email.trim().toLowerCase() === FOUNDER_PROTECTED_META.email) return true;
  return false;
}

export const APP_IMAGES = {
  heroStudy: '/src/assets/images/hero_tcf_study_1798501871963.jpg',
  oralStudio: '/src/assets/images/oral_exam_studio_1798501872759.jpg',
  writtenDesk: '/src/assets/images/written_exam_workspace_1798501872487.jpg',
  pedagogyRoom: '/src/assets/images/institute_pedagogy_room_1798501873647.jpg',
} as const;

export interface ModuleMeta {
  code: TcfModuleCode;
  frenchName: string;
  englishName: string;
  shortLabel: string;
  route: string;
  summary: string;
  formatMeta: string;
  capabilities: string[];
  scoreScaleLabel: string;
}

export const TCF_MODULES: ModuleMeta[] = [
  {
    code: 'CO',
    frenchName: 'Compréhension Orale',
    englishName: 'Listening Comprehension',
    shortLabel: 'CO',
    route: '/modules/co',
    summary:
      'Écoutez les documents audio et répondez aux questions en conditions d’examen.',
    formatMeta: '39 questions · 35 minutes',
    capabilities: ['Lecture audio', 'Images associées', 'Chronomètre'],
    scoreScaleLabel: '0–699 (IRCC)',
  },
  {
    code: 'CE',
    frenchName: 'Compréhension Écrite',
    englishName: 'Reading Comprehension',
    shortLabel: 'CE',
    route: '/modules/ce',
    summary:
      'Lisez les textes et documents importés puis répondez aux questions à choix multiples.',
    formatMeta: '39 questions · 60 minutes',
    capabilities: ['Documents PDF', 'Navigation rapide', 'Chronomètre'],
    scoreScaleLabel: '0–699 (IRCC)',
  },
  {
    code: 'EO',
    frenchName: 'Expression Orale',
    englishName: 'Oral Expression',
    shortLabel: 'EO',
    route: '/modules/eo',
    summary:
      'Exprimez-vous oralement sur les trois tâches avec enregistrement micro et réécoute.',
    formatMeta: '3 tâches · 12 minutes',
    capabilities: ['Tâches 1, 2 & 3', 'Enregistrement micro', 'Réécoute'],
    scoreScaleLabel: '0–20 (IRCC)',
  },
  {
    code: 'EE',
    frenchName: 'Expression Écrite',
    englishName: 'Written Expression',
    shortLabel: 'EE',
    route: '/modules/ee',
    summary:
      'Rédigez les trois tâches dans un éditeur dédié avec compteur de mots et accents français.',
    formatMeta: '3 tâches · 60 minutes',
    capabilities: ['Trois tâches', 'Compteur de mots', 'Caractères spéciaux'],
    scoreScaleLabel: '0–20 (IRCC)',
  },
];

/**
 * Paramètres de référence observés (ne créent aucune série ni exercice fictif).
 */
export const MODULE_REFERENCE_SPECS = {
  CO: {
    durationSeconds: 2100, // 35 minutes
    durationMinutes: 35,
    expectedQuestions: 39,
    referenceSeriesCount: null as number | null,
  },
  CE: {
    durationSeconds: 3600, // 60 minutes
    durationMinutes: 60,
    expectedQuestions: 39,
    referenceSeriesCount: 44, // référence catalogue observée — aucune série fictive générée
  },
  EO: {
    durationSeconds: 720, // 12 minutes
    durationMinutes: 12,
  },
  EE: {
    durationSeconds: 3600, // 60 minutes
    durationMinutes: 60,
  },
} as const;

export const EE_TASK_WORD_RANGES: Record<1 | 2 | 3, { min: number; max: number }> = {
  1: { min: 60, max: 120 },
  2: { min: 120, max: 150 },
  3: { min: 120, max: 180 },
};

export const EO_TASK_TIMING_DEFAULTS: Record<
  1 | 2 | 3,
  { prepSeconds: number; responseSeconds: number }
> = {
  1: { prepSeconds: 0, responseSeconds: 120 },
  2: { prepSeconds: 120, responseSeconds: 210 },
  3: { prepSeconds: 0, responseSeconds: 270 },
};

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    code: 'BRONZE',
    name: 'Bronze',
    priceFcfa: 9900,
    priceFormatted: '9 900 FCFA',
    durationLabel: '5 jours',
    durationDays: 5,
    description: 'Accès ciblé de 5 jours pour finaliser votre préparation avant la date d’examen.',
    includedModules: ['CO', 'CE', 'EO', 'EE'],
  },
  {
    code: 'SILVER',
    name: 'Silver',
    priceFcfa: 19500,
    priceFormatted: '19 500 FCFA',
    durationLabel: '1 mois',
    durationDays: 30,
    description: 'Cycle mensuel complet pour progresser régulièrement sur les quatre épreuves.',
    includedModules: ['CO', 'CE', 'EO', 'EE'],
  },
  {
    code: 'GOLD',
    name: 'Gold',
    priceFcfa: 39900,
    priceFormatted: '39 900 FCFA',
    durationLabel: '2 mois',
    durationDays: 60,
    description: 'Accès prolongé de deux mois couvrant l’ensemble des séries et outils publiés.',
    includedModules: ['CO', 'CE', 'EO', 'EE'],
  },
];

export const FRENCH_SPECIAL_CHARACTERS: string[] = [
  'é',
  'è',
  'ê',
  'ë',
  'à',
  'â',
  'ä',
  'ù',
  'û',
  'ü',
  'ô',
  'ö',
  'î',
  'ï',
  'ç',
  'œ',
  'æ',
  'É',
  'È',
  'Ê',
  'À',
  'Ç',
  '«',
  '»',
  '€',
];

/**
 * Published IRCC TCF Canada to NCLC equivalency ranges (canada.ca).
 * Ordered descending (NCLC 10 → 4) to match the official reference table presentation.
 */
export const IRCC_NCLC_TABLE: NclcBandRow[] = [
  { nclc: '10', coMin: 549, coMax: 699, ceMin: 549, ceMax: 699, eeMin: 16, eeMax: 20, eoMin: 16, eoMax: 20 },
  { nclc: '9', coMin: 523, coMax: 548, ceMin: 524, ceMax: 548, eeMin: 14, eeMax: 15, eoMin: 14, eoMax: 15 },
  { nclc: '8', coMin: 503, coMax: 522, ceMin: 499, ceMax: 523, eeMin: 12, eeMax: 13, eoMin: 12, eoMax: 13 },
  { nclc: '7', coMin: 458, coMax: 502, ceMin: 453, ceMax: 498, eeMin: 10, eeMax: 11, eoMin: 10, eoMax: 11 },
  { nclc: '6', coMin: 398, coMax: 457, ceMin: 406, ceMax: 452, eeMin: 7, eeMax: 9, eoMin: 7, eoMax: 9 },
  { nclc: '5', coMin: 369, coMax: 397, ceMin: 375, ceMax: 405, eeMin: 6, eeMax: 6, eoMin: 6, eoMax: 6 },
  { nclc: '4', coMin: 331, coMax: 368, ceMin: 342, ceMax: 374, eeMin: 4, eeMax: 5, eoMin: 4, eoMax: 5 },
];

export const LANDING_FAQ_ITEMS = [
  {
    question: 'Les tests sont-ils similaires à l’examen réel ?',
    answer:
      'Les interfaces reproduisent l’organisation des quatre épreuves (CO, CE, EO, EE) avec chronomètres, lecture audio, documents PDF, enregistrement micro et éditeur structuré. Les sujets publiés sont gérés par l’administration.',
  },
  {
    question: 'Comment fonctionnent les abonnements Bronze, Silver et Gold ?',
    answer:
      'Les trois formules proposent des durées d’accès de 5 jours (9 900 FCFA), 1 mois (19 500 FCFA) et 2 mois (39 900 FCFA). L’activation en ligne sera activée après sélection du prestataire de paiement.',
  },
  {
    question: 'Combien d’appareils peuvent être utilisés sur un compte candidat ?',
    answer:
      'Chaque compte candidat autorise au maximum deux appareils actifs enregistrés. Le contrôle est vérifié côté serveur via la fonction register_device de Supabase après chaque connexion.',
  },
  {
    question: 'Les résultats de la plateforme sont-ils officiels ?',
    answer:
      'Non. Les scores affichés et la correspondance NCLC constituent des outils indicatifs de préparation. Les résultats officiels du TCF Canada sont délivrés uniquement par France Éducation International.',
  },
  {
    question: 'Puis-je accéder à la plateforme depuis mon téléphone ?',
    answer:
      'Oui, l’interface s’adapte aux écrans d’ordinateur, de tablette et de téléphone mobile, dans la limite de deux appareils actifs par compte.',
  },
] as const;

export function lookupNclcLevel(
  score: number,
  skill: 'CO' | 'CE' | 'EO' | 'EE'
): { level: string; note: string } {
  for (const row of IRCC_NCLC_TABLE) {
    if (skill === 'CO' && score >= row.coMin && score <= row.coMax) {
      return { level: row.nclc === '10' ? 'NCLC 10+' : `NCLC ${row.nclc}`, note: `${row.coMin}–${row.coMax} / 699` };
    }
    if (skill === 'CE' && score >= row.ceMin && score <= row.ceMax) {
      return { level: row.nclc === '10' ? 'NCLC 10+' : `NCLC ${row.nclc}`, note: `${row.ceMin}–${row.ceMax} / 699` };
    }
    if (skill === 'EE' && score >= row.eeMin && score <= row.eeMax) {
      return { level: row.nclc === '10' ? 'NCLC 10+' : `NCLC ${row.nclc}`, note: `${row.eeMin}–${row.eeMax} / 20` };
    }
    if (skill === 'EO' && score >= row.eoMin && score <= row.eoMax) {
      return { level: row.nclc === '10' ? 'NCLC 10+' : `NCLC ${row.nclc}`, note: `${row.eoMin}–${row.eoMax} / 20` };
    }
  }
  return {
    level: 'Sous NCLC 4',
    note: skill === 'CO' || skill === 'CE' ? 'Sous la tranche publiée' : 'Sous 4 / 20',
  };
}
