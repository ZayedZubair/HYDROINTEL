import type { PreparednessTopicId, RiskLevel } from '../types';

export interface VerifiedEmergencyContact {
  id: string;
  service: string;
  number: string;
  secondary?: string;
  coverage: string;
  sourceLabel: string;
  sourceUrl: string;
}

// Verified directly against official government sources (pdma.gov.pk and ndma.gov.pk).
export const VERIFIED_EMERGENCY_CONTACTS: VerifiedEmergencyContact[] = [
  {
    id: 'rescue-1122',
    service: 'Rescue 1122',
    number: '1122',
    coverage: 'Emergency ambulance, fire, and flood rescue across Khyber Pakhtunkhwa and Pakistan',
    sourceLabel: 'Official Emergency Rescue',
    sourceUrl: 'https://www.pdma.gov.pk/',
  },
  {
    id: 'pdma-kp',
    service: 'PDMA Khyber Pakhtunkhwa',
    number: '1700',
    coverage: '24/7 toll-free disaster reporting, flood information, and provincial guidance in KP',
    sourceLabel: 'pdma.gov.pk',
    sourceUrl: 'https://www.pdma.gov.pk/',
  },
  {
    id: 'ndma-pakistan',
    service: 'NDMA Pakistan',
    number: '051-111-157-157',
    secondary: 'WhatsApp: 0300-0881641',
    coverage: 'Federal disaster management coordination and countrywide calamity information',
    sourceLabel: 'ndma.gov.pk',
    sourceUrl: 'https://www.ndma.gov.pk/',
  },
  {
    id: 'police-15',
    service: 'Police Emergency',
    number: '15',
    coverage: 'Immediate law enforcement, road-closure support, and emergency assistance',
    sourceLabel: 'National Emergency Service',
    sourceUrl: 'https://www.ndma.gov.pk/',
  },
  {
    id: 'national-911',
    service: 'Pakistan Emergency Helpline',
    number: '911',
    coverage: 'Unified national emergency response helpline',
    sourceLabel: 'National Unified Helpline',
    sourceUrl: 'https://www.ndma.gov.pk/',
  },
];

export interface ChecklistItemDef {
  id: string;
  category: 'Supplies' | 'Documents & Comms' | 'Home & Evacuation';
  label: string;
}

export const PREPAREDNESS_CHECKLIST_ITEMS: ChecklistItemDef[] = [
  { id: 'water', category: 'Supplies', label: 'Drinking water prepared (minimum 3-day supply per person)' },
  { id: 'food', category: 'Supplies', label: 'Non-perishable dry food and essential utensils stored' },
  { id: 'first-aid', category: 'Supplies', label: 'First-aid kit and essential prescription medications available' },
  { id: 'flashlight', category: 'Supplies', label: 'Working flashlight/torch with spare batteries packed' },
  { id: 'documents', category: 'Documents & Comms', label: 'Important documents sealed in waterproof pouches (IDs, medical, property)' },
  { id: 'contacts', category: 'Documents & Comms', label: 'Emergency contacts saved digitally and written on paper' },
  { id: 'powerbank', category: 'Documents & Comms', label: 'Mobile phone and portable power bank fully charged' },
  { id: 'alerts', category: 'Documents & Comms', label: 'Official PDMA KP / PMD / Rescue 1122 updates bookmarked' },
  { id: 'route', category: 'Home & Evacuation', label: 'Safe evacuation route and higher-ground meeting point identified' },
  { id: 'utilities', category: 'Home & Evacuation', label: 'Family knows how to shut off electricity, gas, and water mains' },
  { id: 'drains', category: 'Home & Evacuation', label: 'Roof gutters, yard drains, and exterior outlets cleared of debris' },
  { id: 'valuables', category: 'Home & Evacuation', label: 'Electronics and valuables raised above potential ground-floor water line' },
];

export interface PreparednessTopicContent {
  id: PreparednessTopicId;
  title: string;
  shortDesc: string;
  phaseLabel: string;
  steps: string[];
  keyReminder: string;
}

export const PREPAREDNESS_TOPICS: PreparednessTopicContent[] = [
  {
    id: 'before',
    title: 'Before a Flood',
    shortDesc: 'Reduce exposure ahead of intense monsoon spells with early planning and monitoring.',
    phaseLabel: 'Phase 01 · Planning',
    steps: [
      'Check 7-day precipitation outlooks alongside official PMD and PDMA KP advisories.',
      'Clear household drainage outlets, gutters, and street gratings near your entrance.',
      'Identify the nearest elevated terrain or community shelter and map two exit routes.',
      'Move electrical appliances, chemicals, and critical papers above potential ground-floor pooling.',
      'Confirm every family member knows emergency numbers (Rescue 1122, PDMA KP 1700).',
    ],
    keyReminder: 'Act early when persistent upstream rainfall is forecast—mountain valleys can surge rapidly.',
  },
  {
    id: 'during',
    title: 'During a Flood',
    shortDesc: 'Prioritize life safety, avoid moving water, and disconnect home hazards.',
    phaseLabel: 'Phase 02 · Response',
    steps: [
      'Move immediately to higher ground if instructed by local authorities or Rescue 1122.',
      'Never walk, swim, or drive across flooded roads, bridges, or fast-moving nullahs.',
      'Switch off main electricity and gas valves before water enters living areas.',
      'Keep phones on low-power mode to preserve battery for emergency communication.',
      'Avoid standing near unstable embankments, steep hillsides, or downed power lines.',
    ],
    keyReminder: 'Just 15 cm of fast-moving water can knock an adult down; 30–60 cm can sweep a vehicle away.',
  },
  {
    id: 'after',
    title: 'After a Flood',
    shortDesc: 'Return only when declared safe and prevent contamination or electrical injury.',
    phaseLabel: 'Phase 03 · Recovery',
    steps: [
      'Wait for official confirmation before returning home or crossing repaired roads.',
      'Treat all standing floodwater as contaminated—wear boots and gloves during cleanup.',
      'Boil or properly treat drinking water until local water supply safety is verified.',
      'Have a qualified electrician inspect wet wiring and outlets before restoring power.',
      'Photograph structural or property damage carefully for records and relief assistance.',
    ],
    keyReminder: 'Disinfect floors, cookware, and water storage tanks thoroughly to reduce waterborne illness risk.',
  },
  {
    id: 'family-plan',
    title: 'Family Emergency Plan',
    shortDesc: 'Align household roles, meeting points, and communication backups in advance.',
    phaseLabel: 'Household Coordination',
    steps: [
      'Choose two meeting points: one near your neighborhood and one outside the floodplain.',
      'Designate an out-of-area relative as a central check-in contact if local calls drop.',
      'Plan specifically for elderly relatives, young children, pregnant family members, and persons with disabilities.',
      'Keep a printed contact card inside each child’s school bag and adult’s wallet.',
      'Run a quick 10-minute review at the start of every monsoon season.',
    ],
    keyReminder: 'Written plans work even when cellular networks or batteries fail.',
  },
  {
    id: 'emergency-kit',
    title: 'Emergency Kit Checklist',
    shortDesc: 'Essential portable supplies packed in a waterproof bag ready to carry in minutes.',
    phaseLabel: 'Go-Bag Essentials',
    steps: [
      'Clean drinking water (3 L per person per day for at least 3 days) and dry food.',
      'First-aid kit, oral rehydration salts, antiseptics, and a 7-day supply of critical medicines.',
      'Sealed waterproof pouch with CNIC/IDs, medical cards, cash, and property copies.',
      'Flashlight, whistle, spare batteries, charged power bank, and charging cables.',
      'Rain poncho, spare dry clothes, sturdy closed shoes, and basic hygiene supplies.',
    ],
    keyReminder: 'Store the bag in one accessible location away from basements or exterior ground storage.',
  },
  {
    id: 'home-safety',
    title: 'Home Safety',
    shortDesc: 'Practical structural and utility checks to lower water damage inside your home.',
    phaseLabel: 'Property Resilience',
    steps: [
      'Locate and label main circuit breakers, gas shutoffs, and water inlet valves clearly.',
      'Keep fuel, paint, fertilizers, and cleaning chemicals elevated in sealed containers.',
      'Check perimeter boundary walls and rooftop slabs for cracks or seepage before monsoon.',
      'Install basic backflow covers or sandbags near vulnerable ground-level doorways when heavy rain approaches.',
      'Keep outdoor courtyard drains free of plastic litter and fallen leaves.',
    ],
    keyReminder: 'Routine drainage maintenance often prevents localized urban waterlogging during cloudbursts.',
  },
];

export interface RiskCategoryGuide {
  level: RiskLevel;
  range: string;
  meaning: string;
  recommendation: string;
}

export const RISK_CATEGORY_GUIDES: RiskCategoryGuide[] = [
  {
    level: 'Low',
    range: 'Demo Index 0–24',
    meaning: 'Normal seasonal environmental conditions with adequate drainage and low river-stage pressure.',
    recommendation: 'Maintain routine awareness, clear household drains, and keep your family checklist up to date.',
  },
  {
    level: 'Moderate',
    range: 'Demo Index 25–49',
    meaning: 'Elevated rainfall, soil moisture, or drainage stress that may cause localized waterlogging in low areas.',
    recommendation: 'Monitor upcoming daily weather forecasts, protect outdoor electronics, and review evacuation routes.',
  },
  {
    level: 'High',
    range: 'Demo Index 50–74',
    meaning: 'Significant combined rainfall, saturated ground, and rising water levels elevating flood exposure.',
    recommendation: 'Prepare your go-bag, charge devices, secure documents, and follow official PMD/PDMA KP updates closely.',
  },
  {
    level: 'Severe',
    range: 'Demo Index 75–100',
    meaning: 'Extreme modeled environmental stress across rainfall, river stage, and runoff conditions.',
    recommendation: 'Verify official evacuation advisories immediately, stay clear of riverbanks, and contact Rescue 1122 in emergencies.',
  },
];
