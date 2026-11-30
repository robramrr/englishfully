export type GradebookTool =
  | 'speak_and_submit'
  | 'listen_and_answer'
  | 'listen_and_learn'
  | 'projects'
  | 'worksheets';
export type GradebookSemester = 1 | 2;

export const GRADEBOOK_TOOLS: GradebookTool[] = [
  'speak_and_submit',
  'listen_and_answer',
  'listen_and_learn',
  'projects',
  'worksheets',
];

export const GRADEBOOK_TOOL_LABELS: Record<GradebookTool, string> = {
  speak_and_submit: 'Speak & Submit',
  listen_and_answer: 'Listen & Answer',
  listen_and_learn: 'Listen & Learn',
  projects: 'Projects',
  worksheets: 'Worksheets',
};

/** Teacher-resources index for each gradebook tool. */
export const GRADEBOOK_TOOL_PATHS: Record<GradebookTool, string> = {
  speak_and_submit: '/teacher-resources/speak-and-submit',
  listen_and_answer: '/teacher-resources/listen-and-answer',
  listen_and_learn: '/teacher-resources/listen-and-learn',
  projects: '/teacher-resources/projects',
  worksheets: '/teacher-resources/worksheets',
};

/** Editor page for a graded task, e.g. /teacher-resources/listen-and-answer/{id}. */
export function gradebookTaskEditorPath(tool: GradebookTool, taskId: string): string | null {
  const id = taskId.trim();
  if (!id || tool === 'worksheets') return null;
  return `${GRADEBOOK_TOOL_PATHS[tool]}/${encodeURIComponent(id)}`;
}

export const DEFAULT_MAX_POINTS = 10;
export const LISTEN_PASS_PERCENT = 70;
/** Grade points awarded when a Listen & Answer score is below the pass cutoff. */
export const LISTEN_FAIL_POINTS = 10;

export interface GradebookSettings {
  teacher_id: string;
  school_year: string;
  active_semester: GradebookSemester;
  /** URL path segment for /grades/{grades_slug} */
  grades_slug: string;
  /** Optional friendly school name shown on the grades page */
  school_name: string;
  /**
   * Temporary: students must still enter 5 digits, but the roll is not verified.
   * Claimed rolls are logged for the teacher to copy into the roster later.
   */
  roll_lookup_open: boolean;
  updated_at: string;
}

export interface GradebookEntry {
  id: string;
  teacher_id: string;
  school_year: string;
  semester: GradebookSemester;
  class_id: string;
  class_label: string;
  student_number: string;
  tool: GradebookTool;
  task_id: string;
  task_title: string;
  points: number;
  max_points: number;
  test_correct: number | null;
  test_total: number | null;
  notes: string;
  updated_at: string;
}

export interface GradebookTaskOption {
  id: string;
  title: string;
  tool: GradebookTool;
  class_name: string;
  question_count: number | null;
  /** When the source task was created. Used to order All Graded Tasks columns. */
  created_at?: string;
}

export interface GradebookClassSummary {
  id: string;
  label: string;
  max_student_number: number;
  seat_count: number;
  graded_seat_count: number;
  entry_count: number;
  total_points_earned: number;
  total_points_possible: number;
  line_group_url: string;
}

export interface GradebookSeat {
  student_number: string;
  display_name: string | null;
  /** 5-digit roll number used for student grade lookup (optional until teacher sets it). */
  roll_number: string | null;
  entries_by_task: Record<string, GradebookEntry>;
  total_earned: number;
  total_possible: number;
}

export interface GradebookTaskColumn {
  task_key: string;
  tool: GradebookTool;
  task_id: string;
  task_title: string;
  max_points: number;
  submitted_student_numbers: string[];
}

export interface UpsertGradeEntryPayload {
  school_year: string;
  semester: GradebookSemester;
  class_id: string;
  class_label: string;
  student_number: string;
  tool: GradebookTool;
  task_id: string;
  task_title: string;
  points: number;
  max_points: number;
  test_correct?: number | null;
  test_total?: number | null;
  pass_percent?: number;
  /** Points awarded when the test percent is below the pass cutoff. */
  fail_points?: number;
  notes?: string;
}

export interface SaveGradebookSettingsPayload {
  school_year: string;
  active_semester: GradebookSemester;
  grades_slug?: string;
  school_name?: string;
  /** Temporary open lookup (still requires 5 digits; logs what students typed). */
  roll_lookup_open?: boolean;
}

export interface GradebookRollClaim {
  id: string;
  teacher_id: string;
  class_id: string;
  class_label: string;
  student_number: string;
  claimed_roll: string;
  created_at: string;
}

export interface UpsertRosterRollPayload {
  class_id: string;
  class_label: string;
  student_number: string;
  roll_number?: string;
  display_name?: string;
}

export interface StudentGradeLookupResult {
  class_label: string;
  school_year: string;
  semester: GradebookSemester;
  student_number: string;
  display_name: string | null;
  tasks: Array<{
    tool: GradebookTool;
    task_id: string;
    task_title: string;
    points: number | null;
    max_points: number;
    test_correct: number | null;
    test_total: number | null;
    /** graded = has gradebook entry; missing = assigned but no grade yet */
    status: 'graded' | 'missing';
    /** True when Speak & Submit has a recording for this seat (even if ungraded). */
    submitted: boolean;
    /** Student-facing assignment URL when available (e.g. /speak/...). */
    student_url: string | null;
    /** When set, this row is makeup for the given Listen & Answer task id. */
    makeup_for_task_id?: string | null;
  }>;
  total_earned: number;
  total_possible: number;
  percent_label: string;
}

export function normalizeRollNumber(value: unknown): string {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.slice(0, 5);
}

/** Normalize class labels for Speak/Listen matching (case, spaces, slash variants). */
export function normalizeClassLabelKey(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[／⁄]/g, '/')
    .replace(/\s+/g, '');
}

export function classLabelsMatch(a: unknown, b: unknown): boolean {
  const left = normalizeClassLabelKey(a);
  const right = normalizeClassLabelKey(b);
  return Boolean(left) && left === right;
}

/**
 * Gradebook classes are usually like "4/16" (M4 room 16). Listen tasks often use
 * tags like "M4,M5" or "M6" instead of the room label.
 */
export function gradebookClassLevel(classLabel: unknown): number | null {
  const raw = String(classLabel ?? '').trim().toLowerCase();
  if (!raw) return null;
  const slash = raw.match(/^m?\s*([4-6])\s*[\/\-_.]/);
  if (slash) return Number(slash[1]);
  const tagged = raw.match(/\bm\s*([4-6])\b/);
  if (tagged) return Number(tagged[1]);
  const leading = raw.match(/^([4-6])(?:\D|$)/);
  if (leading) return Number(leading[1]);
  return null;
}

function taskClassNameMentionsLevel(taskClassName: string, level: number): boolean {
  const normalized = taskClassName.toLowerCase().replace(/\s+/g, '');
  if (new RegExp(`(?:^|[^0-9])m${level}(?:[^0-9]|$)`).test(normalized)) return true;
  if (new RegExp(`(?:^|[^0-9])${level}(?:[\\/\\-_.]|$)`).test(normalized)) return true;
  return normalized
    .split(/[,+;/|·]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .some((part) => gradebookClassLevel(part) === level || classLabelsMatch(part, String(level)));
}

/**
 * True when a Listen/Speak task’s class_name belongs on this gradebook class.
 * Examples: class "4/16" matches task "M4,M5" or "4/16", but not "M6".
 *
 * Note: the class gradebook task picker does not use this for Listen & Answer or
 * Listen & Learn — any of those assignments can be selected on any class sheet.
 */
export function taskAppliesToGradebookClass(
  taskClassName: unknown,
  gradebookClassLabel: unknown
): boolean {
  const gradeLabel = String(gradebookClassLabel ?? '').trim();
  const taskClass = String(taskClassName ?? '').trim();
  if (!gradeLabel) return true;
  if (!taskClass) return true;
  if (classLabelsMatch(taskClass, gradeLabel)) return true;

  const level = gradebookClassLevel(gradeLabel);
  if (level == null) {
    return taskClass
      .split(/[,+;/|·]+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .some((part) => classLabelsMatch(part, gradeLabel));
  }

  const mentionedLevels = [4, 5, 6].filter((n) => taskClassNameMentionsLevel(taskClass, n));
  if (mentionedLevels.length === 0) {
    return taskClass
      .split(/[,+;/|·]+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .some((part) => classLabelsMatch(part, gradeLabel));
  }
  return mentionedLevels.includes(level);
}

export function formatGradebookTaskTitle(title: unknown, className?: unknown): string {
  const base = String(title ?? '').trim() || 'Untitled';
  const tag = String(className ?? '').trim();
  if (!tag) return base;
  if (base.toLowerCase().includes(`(${tag.toLowerCase()})`)) return base;
  return `${base} (${tag})`;
}

export function isValidRollNumber(value: unknown): boolean {
  return /^\d{5}$/.test(normalizeRollNumber(value));
}

/** Lowercase slug for /grades/{slug} — letters, numbers, hyphens. */
export function normalizeGradesSlug(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function isValidGradesSlug(value: unknown): boolean {
  const slug = normalizeGradesSlug(value);
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 2;
}

export function getCurrentSchoolYear(date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0-based
  // Thai school year often starts mid-year; use May–Apr style: if before May, previous-current
  if (month < 4) {
    return `${year - 1}-${year}`;
  }
  return `${year}-${year + 1}`;
}

export function buildStudentRoster(
  maxStudentNumber: number,
  letterEnabled: boolean
): string[] {
  const seats: string[] = [];
  const max = Math.min(99, Math.max(1, maxStudentNumber));
  if (!letterEnabled) {
    for (let number = 1; number <= max; number += 1) {
      seats.push(String(number));
    }
    return seats;
  }

  // 1A, 2A, 3A… then 1B, 2B, 3B…
  for (const letter of ['A', 'B']) {
    for (let number = 1; number <= max; number += 1) {
      seats.push(`${number}${letter}`);
    }
  }
  return seats;
}

function parseSeatLabel(value: string): { number: number; letter: string; raw: string } {
  const raw = String(value ?? '').trim();
  const match = raw.match(/^(\d+)\s*([A-Za-z]*)$/);
  if (!match) {
    return { number: Number.POSITIVE_INFINITY, letter: raw.toLowerCase(), raw };
  }
  return {
    number: Number(match[1]),
    letter: match[2].toLowerCase(),
    raw,
  };
}

/**
 * All Graded Tasks order: 1A, 2A, … then 1B, 2B, ….
 * Seats with no letter stay in numeric order.
 */
export function compareStudentNumbersByLetter(a: string, b: string): number {
  const left = parseSeatLabel(a);
  const right = parseSeatLabel(b);
  const byLetter = left.letter.localeCompare(right.letter);
  if (byLetter !== 0) return byLetter;
  if (left.number !== right.number) return left.number - right.number;
  return left.raw.localeCompare(right.raw);
}

export function taskKey(tool: GradebookTool, taskId: string): string {
  return `${tool}:${taskId}`;
}

function taskCreatedAtMillis(value: string | null | undefined): number {
  if (!value) return Number.POSITIVE_INFINITY;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : Number.POSITIVE_INFINITY;
}

/** Oldest task first. Tasks with no creation time stay after dated tasks, then by title. */
export function compareGradebookTasksByCreatedAt(
  a: { task_title: string; created_at?: string | null },
  b: { task_title: string; created_at?: string | null }
): number {
  const aTime = taskCreatedAtMillis(a.created_at);
  const bTime = taskCreatedAtMillis(b.created_at);
  if (aTime !== bTime) return aTime - bTime;
  return a.task_title.localeCompare(b.task_title, undefined, { sensitivity: 'base' });
}

export function parseSemester(value: unknown): GradebookSemester {
  return Number(value) === 2 ? 2 : 1;
}

export function clampPoints(value: unknown, maxPoints: number): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.min(Math.max(0, numeric), Math.max(0, maxPoints));
}

export function clampPassPercent(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return LISTEN_PASS_PERCENT;
  return Math.min(100, Math.max(0, numeric));
}

/** Fail points cannot exceed the task max. Blank or invalid values count as 0. */
export function clampFailPoints(value: unknown, maxPoints: number): number {
  const max = Math.max(0, Number(maxPoints) || 0);
  if (value === '' || value === null || value === undefined) return 0;
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.min(max, Math.max(0, numeric));
}

export function formatPercent(earned: number, possible: number): string {
  if (possible <= 0) return '—';
  return `${Math.round((earned / possible) * 100)}%`;
}

/** Green when full assigned points earned; red when short of the assigned total. */
export function runningTotalHighlightClass(earned: number, possible: number): string {
  if (!(possible > 0)) return '';
  if (earned >= possible) {
    return 'gradebook-total-complete';
  }
  return 'gradebook-total-incomplete';
}

export function getTestPercent(correct: number, total: number): number | null {
  if (!Number.isFinite(correct) || !Number.isFinite(total) || total <= 0) return null;
  return (correct / total) * 100;
}

/** Convert a Listen & Answer test score into grade points. Pass earns the max; below cutoff earns fail points. */
export function gradePointsFromTestScore(
  correct: number,
  total: number,
  maxPoints: number = DEFAULT_MAX_POINTS,
  passPercent: number = LISTEN_PASS_PERCENT,
  failPoints: number = 0
): number {
  const percent = getTestPercent(correct, total);
  if (percent === null) return 0;
  const max = Math.max(0, maxPoints);
  const fail = clampFailPoints(failPoints, max);
  return percent >= passPercent ? max : fail;
}

export function formatTestScore(
  correct: number | null | undefined,
  total: number | null | undefined
): string {
  if (correct == null || total == null || total <= 0) return '—';
  const percent = getTestPercent(correct, total);
  return percent === null
    ? `${correct}/${total}`
    : `${correct}/${total} (${Math.round(percent)}%)`;
}
