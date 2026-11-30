export const DEFAULT_GRADE = 'studio';

export const LOOK_GRADES = [
  {
    id: 'studio',
    label: 'Studio',
    description: 'Neutral daylight studio balance',
    cssFilter: 'none',
    stageBg: '#ffffff',
  },
  {
    id: 'warm',
    label: 'Warm',
    description: 'Soft golden editorial warmth',
    cssFilter: 'sepia(0.1) saturate(1.08) contrast(1.02) brightness(1.02)',
    stageBg: '#ffffff',
  },
  {
    id: 'cool',
    label: 'Cool',
    description: 'Crisp architectural daylight',
    cssFilter: 'hue-rotate(-8deg) saturate(0.92) contrast(1.04) brightness(1.01)',
    stageBg: '#ffffff',
  },
  {
    id: 'noir',
    label: 'Noir',
    description: 'High-contrast monochrome lookbook',
    cssFilter: 'grayscale(1) contrast(1.12) brightness(1.01)',
    stageBg: '#ffffff',
  },
];

const GRADE_BY_ID = new Map(LOOK_GRADES.map((preset) => [preset.id, preset]));

export function resolveLookGrade(value) {
  if (typeof value !== 'string') return DEFAULT_GRADE;
  const normalized = value.trim().toLowerCase();
  return GRADE_BY_ID.has(normalized) ? normalized : DEFAULT_GRADE;
}

export function getLookGradePreset(gradeId) {
  const id = resolveLookGrade(gradeId);
  return GRADE_BY_ID.get(id) || LOOK_GRADES[0];
}
