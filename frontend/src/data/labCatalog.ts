export interface LabPanelTemplate {
  id: string;
  name: string;
  shortLabel: string;
  category:
    | 'Lab Blood Work'
    | 'Imaging & X-Ray'
    | 'Dental Scan'
    | 'Physio Assessment'
    | 'Cardiology'
    | 'Prescription';
  metrics: {
    group?: string;
    label: string;
    defaultValue: string;
    reference: string;
    unit?: string;
    low?: number;
    high?: number;
  }[];
}

export const LAB_PANEL_TEMPLATES: LabPanelTemplate[] = [
  {
    id: 'cbc',
    name: 'CBC (Complete Blood Count)',
    shortLabel: 'CBC',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'CBC', label: 'Haemoglobin', defaultValue: '', reference: '13.5 - 17.5 g/dl', low: 13.5, high: 17.5 },
      { group: 'CBC', label: 'Total Leucocyte Count (TLC)', defaultValue: '', reference: '4000 - 11000 /cu.mm', low: 4000, high: 11000 },
      { group: 'DLC', label: 'Polymorphs (Neutrophils)', defaultValue: '', reference: '50 - 70 %', low: 50, high: 70 },
      { group: 'DLC', label: 'Lymphocytes', defaultValue: '', reference: '20 - 40 %', low: 20, high: 40 },
      { group: 'DLC', label: 'Eosinophils', defaultValue: '', reference: '1 - 6 %', low: 1, high: 6 },
      { group: 'DLC', label: 'Monocytes', defaultValue: '', reference: '2 - 8 %', low: 2, high: 8 },
      { group: 'CBC', label: 'Platelet Count', defaultValue: '', reference: '1.5 - 4.0 lakhs/cumm', low: 1.5, high: 4.0 },
      { group: 'CBC', label: 'RBCs', defaultValue: '', reference: '4.5 - 6.5 mil/cumm', low: 4.5, high: 6.5 },
      { group: 'CBC', label: 'PCV (Hematocrit)', defaultValue: '', reference: '38 - 46 %', low: 38, high: 46 },
      { group: 'CBC', label: 'MCV', defaultValue: '', reference: '79 - 93 fl', low: 79, high: 93 },
      { group: 'CBC', label: 'MCH', defaultValue: '', reference: '26.7 - 31.9 pg', low: 26.7, high: 31.9 },
      { group: 'CBC', label: 'MCHC', defaultValue: '', reference: '32 - 36 g/dl', low: 32, high: 36 },
      { group: 'CBC', label: 'RDW', defaultValue: '', reference: '8 - 12 %', low: 8, high: 12 },
    ],
  },
  {
    id: 'widal',
    name: 'WIDAL TEST (Typhoid)',
    shortLabel: 'WIDAL',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'WIDAL TEST', label: "S. Typhi 'O'", defaultValue: 'Negative', reference: 'Negative (< 1:80)' },
      { group: 'WIDAL TEST', label: "S. Typhi 'H'", defaultValue: 'Negative', reference: 'Negative (< 1:80)' },
      { group: 'WIDAL TEST', label: "S. Paratyphi 'AH'", defaultValue: 'Negative', reference: 'Negative' },
      { group: 'WIDAL TEST', label: "S. Paratyphi 'BH'", defaultValue: 'Negative', reference: 'Negative' },
    ],
  },
  {
    id: 'malaria',
    name: 'Malaria Antigen (Card Test)',
    shortLabel: 'Malaria',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'MALARIA', label: 'Malaria Antigen (P. falciparum)', defaultValue: 'Negative', reference: 'Negative' },
      { group: 'MALARIA', label: 'Malaria Antigen (P. vivax)', defaultValue: 'Negative', reference: 'Negative' },
    ],
  },
  {
    id: 'dengue',
    name: 'Dengue Profile (NS1, IgM, IgG)',
    shortLabel: 'Dengue',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'DENGUE', label: 'Dengue NS1 Antigen', defaultValue: 'Negative', reference: 'Negative' },
      { group: 'DENGUE', label: 'Dengue IgM Antibody', defaultValue: 'Negative', reference: 'Negative' },
      { group: 'DENGUE', label: 'Dengue IgG Antibody', defaultValue: 'Negative', reference: 'Negative' },
    ],
  },
  {
    id: 'sugar',
    name: 'Blood Sugar & HbA1c',
    shortLabel: 'Diabetes / Sugar',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'BLOOD SUGAR', label: 'Fasting Blood Sugar (FBS)', defaultValue: '', reference: '70 - 100 mg/dl', low: 70, high: 100 },
      { group: 'BLOOD SUGAR', label: 'Post Prandial (PPBS)', defaultValue: '', reference: '< 140 mg/dl', high: 140 },
      { group: 'BLOOD SUGAR', label: 'Random Blood Sugar (RBS)', defaultValue: '', reference: '70 - 140 mg/dl', low: 70, high: 140 },
      { group: 'BLOOD SUGAR', label: 'HbA1c (3-Month Avg)', defaultValue: '', reference: '4.0 - 5.6 %', low: 4.0, high: 5.6 },
    ],
  },
  {
    id: 'lipid',
    name: 'Lipid Profile (Cholesterol)',
    shortLabel: 'Lipid Profile',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'LIPID PROFILE', label: 'Total Cholesterol', defaultValue: '', reference: '< 200 mg/dl', high: 200 },
      { group: 'LIPID PROFILE', label: 'Triglycerides', defaultValue: '', reference: '< 150 mg/dl', high: 150 },
      { group: 'LIPID PROFILE', label: 'HDL Cholesterol (Good)', defaultValue: '', reference: '> 40 mg/dl', low: 40 },
      { group: 'LIPID PROFILE', label: 'LDL Cholesterol (Bad)', defaultValue: '', reference: '< 100 mg/dl', high: 100 },
      { group: 'LIPID PROFILE', label: 'VLDL Cholesterol', defaultValue: '', reference: '5 - 30 mg/dl', low: 5, high: 30 },
    ],
  },
  {
    id: 'lft',
    name: 'Liver Function Test (LFT)',
    shortLabel: 'LFT (Liver)',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'LFT', label: 'Total Bilirubin', defaultValue: '', reference: '0.2 - 1.2 mg/dl', low: 0.2, high: 1.2 },
      { group: 'LFT', label: 'Direct Bilirubin', defaultValue: '', reference: '0.0 - 0.3 mg/dl', high: 0.3 },
      { group: 'LFT', label: 'SGOT (AST)', defaultValue: '', reference: '8 - 40 U/L', low: 8, high: 40 },
      { group: 'LFT', label: 'SGPT (ALT)', defaultValue: '', reference: '7 - 56 U/L', low: 7, high: 56 },
      { group: 'LFT', label: 'Alkaline Phosphatase (ALP)', defaultValue: '', reference: '44 - 147 U/L', low: 44, high: 147 },
      { group: 'LFT', label: 'Total Protein', defaultValue: '', reference: '6.0 - 8.3 g/dl', low: 6.0, high: 8.3 },
    ],
  },
  {
    id: 'kft',
    name: 'Kidney Function Test (KFT / RFT)',
    shortLabel: 'KFT (Kidney)',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'KFT', label: 'Blood Urea', defaultValue: '', reference: '15 - 40 mg/dl', low: 15, high: 40 },
      { group: 'KFT', label: 'Serum Creatinine', defaultValue: '', reference: '0.7 - 1.3 mg/dl', low: 0.7, high: 1.3 },
      { group: 'KFT', label: 'Uric Acid', defaultValue: '', reference: '3.5 - 7.2 mg/dl', low: 3.5, high: 7.2 },
      { group: 'KFT', label: 'Sodium (Na+)', defaultValue: '', reference: '135 - 145 mEq/L', low: 135, high: 145 },
      { group: 'KFT', label: 'Potassium (K+)', defaultValue: '', reference: '3.5 - 5.1 mEq/L', low: 3.5, high: 5.1 },
      { group: 'KFT', label: 'Calcium', defaultValue: '', reference: '8.5 - 10.5 mg/dl', low: 8.5, high: 10.5 },
    ],
  },
  {
    id: 'thyroid',
    name: 'Thyroid Profile (T3, T4, TSH)',
    shortLabel: 'Thyroid',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'THYROID', label: 'Total T3', defaultValue: '', reference: '80 - 200 ng/dl', low: 80, high: 200 },
      { group: 'THYROID', label: 'Total T4', defaultValue: '', reference: '5.1 - 14.1 µg/dl', low: 5.1, high: 14.1 },
      { group: 'THYROID', label: 'TSH', defaultValue: '', reference: '0.4 - 4.0 µIU/ml', low: 0.4, high: 4.0 },
    ],
  },
  {
    id: 'urine',
    name: 'Urine Routine & Microscopy',
    shortLabel: 'Urine R/M',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'URINE', label: 'Color & Appearance', defaultValue: 'Pale Yellow / Clear', reference: 'Pale Yellow / Clear' },
      { group: 'URINE', label: 'pH', defaultValue: '', reference: '5.0 - 8.0', low: 5.0, high: 8.0 },
      { group: 'URINE', label: 'Protein / Albumin', defaultValue: 'Absent', reference: 'Absent' },
      { group: 'URINE', label: 'Urine Sugar', defaultValue: 'Absent', reference: 'Absent' },
      { group: 'URINE', label: 'Pus Cells', defaultValue: '', reference: '0 - 5 /HPF', high: 5 },
      { group: 'URINE', label: 'RBCs', defaultValue: 'Absent', reference: '0 - 2 /HPF' },
    ],
  },
  {
    id: 'vitamins',
    name: 'Vitamin D3, B12 & Iron',
    shortLabel: 'Vitamins & Iron',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'VITAMINS', label: 'Vitamin D3 (25-OH)', defaultValue: '', reference: '30 - 100 ng/ml', low: 30, high: 100 },
      { group: 'VITAMINS', label: 'Vitamin B12', defaultValue: '', reference: '200 - 900 pg/ml', low: 200, high: 900 },
      { group: 'IRON', label: 'Serum Iron', defaultValue: '', reference: '60 - 170 µg/dl', low: 60, high: 170 },
      { group: 'IRON', label: 'Ferritin', defaultValue: '', reference: '20 - 250 ng/ml', low: 20, high: 250 },
    ],
  },
  {
    id: 'infection',
    name: 'Fever / Infection Markers (ESR, CRP)',
    shortLabel: 'ESR / CRP',
    category: 'Lab Blood Work',
    metrics: [
      { group: 'INFECTION', label: 'ESR', defaultValue: '', reference: '0 - 15 mm/hr', high: 15 },
      { group: 'INFECTION', label: 'CRP (Quantitative)', defaultValue: '', reference: '< 6 mg/L', high: 6 },
      { group: 'INFECTION', label: 'Chikungunya IgM', defaultValue: 'Negative', reference: 'Negative' },
    ],
  },
  {
    id: 'cardiac',
    name: 'Cardiac / BP Checkup',
    shortLabel: 'Cardiac / BP',
    category: 'Cardiology',
    metrics: [
      { group: 'VITALS', label: 'Blood Pressure', defaultValue: '', reference: '< 120/80 mmHg' },
      { group: 'VITALS', label: 'Pulse Rate', defaultValue: '', reference: '60 - 100 bpm', low: 60, high: 100 },
      { group: 'CARDIAC', label: 'ECG Observation', defaultValue: 'Normal Sinus Rhythm', reference: 'Normal' },
      { group: 'CARDIAC', label: 'Troponin-I', defaultValue: 'Negative', reference: 'Negative' },
    ],
  },
  {
    id: 'opd_vitals',
    name: 'General OPD Checkup & Vitals',
    shortLabel: 'OPD Vitals',
    category: 'Physio Assessment',
    metrics: [
      { group: 'VITALS', label: 'Blood Pressure', defaultValue: '', reference: '120/80 mmHg' },
      { group: 'VITALS', label: 'Pulse Rate', defaultValue: '', reference: '60 - 100 bpm', low: 60, high: 100 },
      { group: 'VITALS', label: 'SpO2 (Oxygen)', defaultValue: '', reference: '95 - 100 %', low: 95, high: 100 },
      { group: 'VITALS', label: 'Temperature', defaultValue: '', reference: '97 - 99 °F', low: 97, high: 99 },
      { group: 'VITALS', label: 'Weight (kg)', defaultValue: '', reference: 'As per height' },
    ],
  },
];

export const COMMON_SYMPTOMS_AND_DISEASES: string[] = [
  // Fever & Infections
  'Fever', 'Viral Fever', 'Typhoid', 'Malaria', 'Dengue', 'Chikungunya', 'Chills & Rigors', 'Jaundice',
  // Pain, Joint & Neuro (Health Care Clinic Focus)
  'Knee Pain', 'Back Pain', 'Joint Pain', 'Muscle Pain', 'Bone Pain', 'Arthritis', 'Sciatica',
  'Neck / Cervical Pain', 'Paralysis (लकवा)', 'Nerve Pain', 'Burning Hands/Feet', 'Migraine / Headache', 'Dizziness / Vertigo',
  // Respiratory
  'Cough & Cold', 'Asthma', 'Breathlessness', 'Sore Throat', 'Chest Congestion', 'Allergic Rhinitis', 'TB Screening',
  // Digestive & Abdomen
  'Acidity / Gas', 'Stomach Pain', 'Vomiting / Nausea', 'Diarrhea', 'Constipation', 'Piles (बवासीर)', 'Fatty Liver', 'Gastritis',
  // Metabolic, Heart & Chronic
  'Diabetes / High Sugar', 'High Blood Pressure', 'Low BP', 'High Cholesterol', 'Thyroid Disorder', 'Chest Pain', 'Anemia (Low Hb)', 'Weakness / Fatigue', 'Weight Loss / Gain',
  // Kidney & Urinary
  'Kidney Stone', 'Burning Urination (UTI)', 'Prostate Enlargement', 'Swelling in Legs/Face',
  // Women's Health
  'Uterine Fibroids', 'PCOS / PCOD', 'Irregular Periods', 'Pregnancy Checkup',
  // Skin, Hair & ENT
  'Skin Allergy / Rash', 'Dandruff / Hair Fall', 'Fungal Infection', 'Eczema / Psoriasis', 'Ear Pain', 'Eye Redness',
  // Routine Checkups
  'Routine Health Checkup', 'Pre-Employment Checkup', 'Annual Full Body Panel', 'Follow-Up Review',
];

/**
 * Automatically evaluates High / Low / Positive / Normal flag for a pathology value.
 */
export function evaluateLabFlag(
  value: string,
  reference: string,
  low?: number,
  high?: number
): 'Normal' | 'High' | 'Low' {
  const v = String(value || '').trim();
  if (!v) return 'Normal';
  const lower = v.toLowerCase();
  if (lower.includes('positive') || lower.includes('reactive') || lower.includes('present') || lower.includes('detected')) {
    return 'High';
  }
  if (lower.includes('negative') || lower.includes('absent') || lower.includes('non-reactive') || lower.includes('normal')) {
    return 'Normal';
  }
  const numMatch = v.match(/-?\d+(\.\d+)?/);
  if (!numMatch) return 'Normal';
  const num = parseFloat(numMatch[0]);
  if (Number.isNaN(num)) return 'Normal';

  let effLow = low;
  let effHigh = high;
  if (effLow === undefined && effHigh === undefined) {
    const rangeMatch = reference.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)/);
    if (rangeMatch) {
      effLow = parseFloat(rangeMatch[1]);
      effHigh = parseFloat(rangeMatch[2]);
    } else {
      const ltMatch = reference.match(/<\s*(\d+(?:\.\d+)?)/);
      if (ltMatch) effHigh = parseFloat(ltMatch[1]);
      const gtMatch = reference.match(/>\s*(\d+(?:\.\d+)?)/);
      if (gtMatch) effLow = parseFloat(gtMatch[1]);
    }
  }
  if (effHigh !== undefined && num > effHigh) return 'High';
  if (effLow !== undefined && num < effLow) return 'Low';
  return 'Normal';
}
