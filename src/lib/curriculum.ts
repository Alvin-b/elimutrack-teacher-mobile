export interface Subject {
  id: string;
  name: string;
  code: string;
  level: 'Primary' | 'JSS';
}

export const PRIMARY_SUBJECTS: Subject[] = [
  { id: 'math_p', name: 'Mathematics', code: 'MAT001', level: 'Primary' },
  { id: 'eng_p', name: 'English Language', code: 'ENG002', level: 'Primary' },
  { id: 'kis_p', name: 'Kiswahili / KSL', code: 'KIS003', level: 'Primary' },
  { id: 'env_p', name: 'Environmental Activities', code: 'ENV004', level: 'Primary' },
  { id: 'rel_p', name: 'Religious Education', code: 'CRE005', level: 'Primary' },
  { id: 'crt_p', name: 'Creative Arts & Movement', code: 'CAM006', level: 'Primary' },
];

export const JSS_SUBJECTS: Subject[] = [
  { id: 'eng', name: 'English Language', code: 'ENG101', level: 'JSS' },
  { id: 'kis', name: 'Kiswahili', code: 'KIS102', level: 'JSS' },
  { id: 'math', name: 'Mathematics', code: 'MAT103', level: 'JSS' },
  { id: 'isci', name: 'Integrated Science', code: 'SCI104', level: 'JSS' },
  { id: 'sost', name: 'Social Studies', code: 'SST105', level: 'JSS' },
  { id: 'agri', name: 'Agriculture & Nutrition', code: 'AGN106', level: 'JSS' },
  { id: 'ptech', name: 'Pre-Technical Studies', code: 'PTS107', level: 'JSS' },
  { id: 'arts', name: 'Creative Arts & Sports', code: 'CAS108', level: 'JSS' },
  { id: 'reled', name: 'Religious Education (CRE)', code: 'CRE109', level: 'JSS' },
];

export const STREAMS = [
  'Grade 1 Alpha', 'Grade 2 Beta', 'Grade 3 Gamma',
  'Grade 4 Delta', 'Grade 5 Epsilon', 'Grade 6 Zeta',
  'Grade 7 Eta', 'Grade 8 Theta', 'Grade 9 Iota',
] as const;

export const GRADES = [
  'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5',
  'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9',
] as const;

const PRIMARY_GRADES = ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6'];

export function subjectsForGrade(gradeLevel: string): Subject[] {
  return PRIMARY_GRADES.includes(gradeLevel) ? PRIMARY_SUBJECTS : JSS_SUBJECTS;
}

export function gradeLevelForStream(stream: string): string {
  return stream.split(' ').slice(0, 2).join(' ');
}

export function subjectsForStream(stream: string): Subject[] {
  return subjectsForGrade(gradeLevelForStream(stream));
}

export function rubricFor(score: number): { rubric: string; points: number } {
  if (score >= 80) return { rubric: 'EE', points: 4 };
  if (score >= 60) return { rubric: 'ME', points: 3 };
  if (score >= 40) return { rubric: 'AE', points: 2 };
  return { rubric: 'BE', points: 1 };
}

export const RUBRIC_LABELS: Record<string, string> = {
  EE: 'Exceeding Expectation',
  ME: 'Meeting Expectation',
  AE: 'Approaching Expectation',
  BE: 'Below Expectation',
};

export const SUBJECT_BY_ID: Record<string, Subject> = Object.fromEntries(
  [...PRIMARY_SUBJECTS, ...JSS_SUBJECTS].map((s) => [s.id, s]),
);

export function subjectName(id: string): string {
  return SUBJECT_BY_ID[id]?.name || id;
}

export const PATHWAY_RULES: { id: string; name: string; subjects: string[]; blurb: string }[] = [
  {
    id: 'stem',
    name: 'STEM Pathway',
    subjects: ['math', 'isci', 'agri', 'ptech', 'math_p', 'env_p'],
    blurb: 'Strong performance in Mathematics, Integrated Science and Agriculture.',
  },
  {
    id: 'social',
    name: 'Social Sciences',
    subjects: ['sost', 'kis', 'eng', 'reled', 'kis_p', 'eng_p', 'rel_p'],
    blurb: 'Solid aptitude in Social Studies, Languages and Religious Education.',
  },
  {
    id: 'arts',
    name: 'Arts & Sports Science',
    subjects: ['arts', 'crt_p', 'eng_p', 'kis_p'],
    blurb: 'Creative strength in Creative Arts and Sports activities.',
  },
];

export function defaultTerm(): string {
  const d = new Date();
  return `Term ${Math.min(3, Math.floor(d.getMonth() / 3) + 1)} ${d.getFullYear()}`;
}

export function termDays(count = 7): { iso: string; label: string }[] {
  const days: { iso: string; label: string }[] = [];
  const cursor = new Date();
  while (days.length < count) {
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) {
      days.push({
        iso: cursor.toISOString().slice(0, 10),
        label: cursor.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit' }),
      });
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return days.reverse();
}
