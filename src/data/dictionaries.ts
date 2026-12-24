import type {
  DimensionUnit,
  EstimateStatus,
  FabricationStage,
  FinishType,
  GradeLabel,
  HandoverStatus,
  ItemType,
  JobStage,
  ProfileType,
  BillingStatus,
} from '@/types/models';

export const JOB_STAGES: JobStage[] = [
  'Draft',
  'Measured',
  'Spec Approved',
  'Quoted',
  'Approved',
  'Material Reserved',
  'In Fabrication',
  'Inspection',
  'Ready for Handover',
  'Handed Over',
  'Cancelled',
];

export const ITEM_TYPES: ItemType[] = [
  'Main Gate',
  'Window Grill',
  'Roof Truss',
  'Staircase',
  'Mezzanine Frame',
  'Tank Stand',
  'Machine Enclosure',
  'Handrail & Balustrade',
  'Canopy / Shed',
  'Conveyor Frame',
  'Industrial Rack',
  'Custom Assembly',
];

export const DIMENSION_UNITS: DimensionUnit[] = ['mm', 'cm', 'm', 'ft', 'in'];

export const ESTIMATE_STATUSES: EstimateStatus[] = [
  'Draft',
  'Pending Review',
  'Sent',
  'Approved',
  'Rejected',
  'Superseded',
];

export const FINISH_TYPES: FinishType[] = [
  'Raw Mill',
  'Red Oxide Primer',
  'Enamel Paint',
  'Powder Coating',
  'Hot-Dip Galvanized',
  'Brushed SS Finish',
];

export const GRADE_LABELS: GradeLabel[] = [
  'MS IS-2062',
  'SS-304',
  'SS-316',
  'GI Sheet',
  'Aluminium 6061',
  'Cast Iron',
  'Chequered Plate',
];

export const PROFILE_TYPES: ProfileType[] = [
  'Square Hollow',
  'Rect Hollow',
  'Angle',
  'Channel (ISMC)',
  'I-Beam (ISMB)',
  'Flat Bar',
  'Round Pipe',
  'Sheet / Plate',
  'Solid Rod',
];

export const FABRICATION_STAGES: FabricationStage[] = [
  'Queued',
  'Cutting',
  'Assembly',
  'Finishing',
  'Inspection',
  'Rework',
  'Completed',
  'On Hold',
];

export const FABRICATION_OPERATIONS = [
  'Cutting',
  'Drilling & Punching',
  'Fit-Up & Assembly',
  'Joining / Welding',
  'Grinding',
  'Surface Finishing',
  'Rework',
] as const;

export const HANDOVER_STATUSES: HandoverStatus[] = [
  'Pending Check',
  'In Inspection',
  'Rework Required',
  'Cleared for Dispatch',
  'Scheduled',
  'In Transit',
  'Installed',
  'Handed Over',
];

export const BILLING_STATUSES: BillingStatus[] = [
  'Draft',
  'Posted',
  'Partial',
  'Paid',
  'Overdue',
  'Voided',
  'Refunded',
];

export const DEFAULT_CHECKLIST_LABELS = [
  'Overall length, width & height match drawing note',
  'Visual surface finish & edge grinding checked',
  'Brackets, hinges & mounting hole alignment verified',
  'Paint / primer coat coverage visually uniform',
  'Quantity count matches job handover note',
  'Site access & installation point confirmed',
];

export const STAGE_BADGE_CLASSES: Record<string, string> = {
  Draft: 'bg-concrete-200 text-gunmetal-700 dark:bg-gunmetal-800 dark:text-gunmetal-300',
  Measured: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  'Spec Approved': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
  Quoted: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300',
  Approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  'Material Reserved': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  'In Fabrication': 'bg-weld-100 text-weld-800 dark:bg-weld-900/40 dark:text-weld-300',
  Inspection: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
  'Ready for Handover': 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
  'Handed Over': 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200',
  Cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  'Pending Review': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  Sent: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  Rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  Superseded: 'bg-concrete-200 text-gunmetal-600 dark:bg-gunmetal-800 dark:text-gunmetal-400',
  'In Stock': 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  'Low Stock': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  Reserved: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
  Depleted: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  Queued: 'bg-concrete-200 text-gunmetal-700 dark:bg-gunmetal-800 dark:text-gunmetal-300',
  Cutting: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  Assembly: 'bg-weld-100 text-weld-800 dark:bg-weld-900/40 dark:text-weld-300',
  Finishing: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300',
  Rework: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  Completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  'On Hold': 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  'Pending Check': 'bg-concrete-200 text-gunmetal-700 dark:bg-gunmetal-800 dark:text-gunmetal-300',
  'In Inspection': 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
  'Rework Required': 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  'Cleared for Dispatch': 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
  Scheduled: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  'In Transit': 'bg-weld-100 text-weld-800 dark:bg-weld-900/40 dark:text-weld-300',
  Installed: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
  Posted: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  Partial: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  Paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  Overdue: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  Voided: 'bg-concrete-300 text-gunmetal-600 dark:bg-gunmetal-800 dark:text-gunmetal-400 line-through',
  Refunded: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
};

export const BRAND = {
  company: 'Legendary One',
  product: 'LEO WeldPro',
  logoUrl: 'https://www.legendaryone.in/logo.png',
  website: 'https://www.legendaryone.in',
  tagline: 'Where Innovation Meets Excellence',
};
