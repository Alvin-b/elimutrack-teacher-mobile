export type Role = 'guest' | 'admin' | 'teacher';

export interface SessionUser {
  sub: string;
  name: string;
  email: string;
}

export interface Tenant {
  id: string;
  name: string;
  plan: 'trial' | 'standard' | 'premium';
  owner_sub: string;
}

export interface StaffLogin {
  id: string;
  name: string;
  username: string;
  mustChangeLogin: boolean;
}

export interface Session {
  authenticated: boolean;
  user: SessionUser | null;
  tenant: Tenant | null;
  role: Role;
  services: string[];
  streams: string[] | null;
  staff: StaffLogin | null;
}

export interface Learner {
  id: string;
  name: string;
  gender: string;
  stream: string;
  gradeLevel: string;
  admissionNo: string;
  nemisUpi: string;
  knecNo: string;
  guardianPhone: string;
  feeTotal: number;
  feePaid: number;
  feeBalance: number;
  attendancePct: number;
  boarding?: boolean;
  admissionFeePaid?: boolean;
  additionalFees?: number;
}

export interface MarkRow {
  learnerId: string;
  subjectId: string;
  score: number;
  rubric: string;
  points: number;
}

export interface AttendanceEntry {
  learnerId: string;
  day: string;
  status: 'present' | 'absent';
}

export interface Observation {
  id: string;
  learnerId: string;
  learnerName: string;
  stream: string;
  day: string;
  note: string;
  author: string;
  createdAt: string;
}

export interface SchemeRow {
  id: string;
  staffId: string;
  author: string;
  stream: string;
  subjectId: string;
  term: string;
  week: number;
  lesson: number;
  strand: string;
  subStrand: string;
  outcomes: string;
  experiences: string;
  inquiry: string;
  resources: string;
  assessment: string;
  remarks: string;
  lessonPlanId: string;
  recordOfWorkId: string;
  updatedAt: string;
}

export interface LessonPlan {
  id: string;
  staffId: string;
  author: string;
  stream: string;
  subjectId: string;
  lessonDate: string;
  topic: string;
  subStrand: string;
  schemeId: string;
  term: string;
  week: number;
  lesson: number;
  strand: string;
  content: Record<string, string>;
  updatedAt: string;
}

export interface LessonPlanTemplateSection {
  key: string;
  label: string;
}

export interface LessonPlanTemplate {
  name: string;
  sections: LessonPlanTemplateSection[];
}

export interface RecordOfWorkRow {
  id: string;
  staffId: string;
  author: string;
  stream: string;
  subjectId: string;
  day: string;
  topic: string;
  strand: string;
  subStrand: string;
  workCovered: string;
  schemeId: string;
  lessonPlanId: string;
  week: number;
  lesson: number;
  classSize: number;
  absences: string;
  homework: string;
  remarks: string;
  updatedAt: string;
}

export interface ProgressRecord {
  id: string;
  learnerId: string;
  learnerName: string;
  stream: string;
  staffId: string;
  author: string;
  subjectId: string;
  strand?: string;
  subStrand?: string;
  term: string;
  day: string;
  stage: string;
  note: string;
  createdAt: string;
}

export interface TimetablePeriod {
  position: number;
  label: string;
  startsAt: string;
  endsAt: string;
}

export interface TimetableEntry {
  id: string;
  day: string;
  period: number;
  stream: string;
  subjectId: string;
  staffId: string;
  room: string;
}

export interface TimetableData {
  periods: TimetablePeriod[];
  days: string[];
  entries: TimetableEntry[];
  staff: { id: string; name: string }[];
}

export interface KicdDesign {
  id: string;
  category: 'regular' | 'sne';
  level: string;
  grade: string;
  subjectId: string;
  strand: string;
  subStrand: string;
  outcomes: string[];
  experiences: string[];
  competencies: string[];
  standards: string[];
  inquiry: string[];
  resources: string[];
  assessment?: string[];
  inclusive: string;
  origin: 'kicd' | 'school' | 'sample';
  status: 'active' | 'disabled';
  sourceUrl: string;
  sourceTitle: string;
  versionLabel: string;
  versionDate: string;
  lastCheckedAt: string;
  suggestedLessons?: number | null;
}

export interface CurriculumResource {
  id: string;
  category: string;
  title: string;
  publisher: string;
  level: string;
  grade: string;
  learningArea: string;
  approvalNote: string;
  sourceUrl: string;
  versionDate: string;
  lastCheckedAt: string;
  status: 'active' | 'disabled';
}

export interface Payment {
  id: number;
  learnerId: string;
  learnerName?: string;
  amount: number;
  phone: string | null;
  reference: string;
  createdAt: string;
}

export interface MessageLog {
  id: string;
  learnerId: string;
  learnerName?: string;
  phone: string;
  message: string;
  status: string;
  error?: string;
  createdAt: string;
}

export interface DashboardData {
  subjects: { code: string; name: string; mean: number }[];
  rubric: { band: string; count: number }[];
  attendancePct: number;
  presentDays: number;
  totalDays: number;
  outstandingFees: number;
  learners: number;
}
