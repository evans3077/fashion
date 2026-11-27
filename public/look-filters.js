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
    description: 'Golden gallery tungsten warmth',
    cssFilter: 'sepia(0.18) saturate(1.14) contrast(1.04) brightness(1.02)',
    stageBg: '#fbf8f3',
  },
  {
    id: 'cool',
    label: 'Cool',
    description: 'Crisp overcast architectural daylight',
    cssFilter: 'hue-rotate(-8deg) saturate(0.88) contrast(1.06) brightness(1.01)',
    stageBg: '#f4f7fb',
  },
  {
    id: 'noir',
    label: 'Noir',
    description: 'High-contrast monochrome lookbook',
    cssFilter: 'grayscale(1) contrast(1.18) brightness(0.99)',
    stageBg: '#f4f4f2',
  },
];

const GRADE_MAP = new Map(LOOK_GRADES.map((g) => [g.id, g]));

export function resolveLookGrade(id) {
  if (typeof id !== 'string') return DEFAULT_GRADE;
  const normalized = id.trim().toLowerCase();
  return GRADE_MAP.has(normalized) ? normalized : DEFAULT_GRADE;
}

export function getLookGradePreset(id) {
  return GRADE_MAP.get(resolveLookGrade(id)) || LOOK_GRADES[0];
}
