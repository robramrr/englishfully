'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLine } from '@fortawesome/free-brands-svg-icons';
import { faFileExcel, faFilePdf } from '@fortawesome/free-solid-svg-icons';
import ComicButton from '../ComicButton';
import ComicCard from '../ComicCard';
import ComicText from '../ComicText';
import ComicTitle from '../ComicTitle';
import EditorInfo from '../presentation/EditorInfo';
import type {
  GradebookSeat,
  GradebookSemester,
  GradebookSettings,
  GradebookTaskColumn,
  GradebookTaskOption,
  GradebookTool,
} from '@/lib/gradebook/types';
import {
  DEFAULT_MAX_POINTS,
  GRADEBOOK_TOOL_LABELS,
  GRADEBOOK_TOOL_PATHS,
  LISTEN_FAIL_POINTS,
  LISTEN_PASS_PERCENT,
  compareStudentNumbersByLetter,
  gradebookTaskEditorPath,
  formatPercent,
  formatTestScore,
  getTestPercent,
  gradePointsFromTestScore,
  parseSemester,
  runningTotalHighlightClass,
  taskAppliesToGradebookClass,
  taskKey,
  clampFailPoints,
  clampPassPercent,
  clampPoints,
} from '@/lib/gradebook/types';
import { downloadAllGradedTasksExcel } from '@/lib/gradebook/exportExcel';
import {
  addGradebookWorksheetHandout,
  isGradebookWorksheetHandoutId,
  removeGradebookWorksheetHandout,
  renameGradebookWorksheetHandout,
  worksheetGradebookTasks,
} from '@/lib/gradebook/worksheetTasks';

interface ClassGradebookProps {
  classId: string;
}

function getOpenableLineGroupUrl(value: string): string {
  const url = value.trim();
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function LineIconButton({
  pressed,
  configured,
  onClick,
}: {
  pressed: boolean;
  configured: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={pressed ? 'Hide LINE group link' : 'Show LINE group link'}
      aria-pressed={pressed}
      title={configured ? 'LINE group configured' : 'Add LINE group link'}
      onClick={onClick}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-white p-0 outline-none shadow-none ring-0 focus:outline-none focus:ring-0"
      style={{ backgroundColor: '#06C755', boxShadow: 'none' }}
    >
      <FontAwesomeIcon
        icon={faLine}
        aria-hidden
        className="block text-white"
        style={{
          width: '100%',
          height: '100%',
          fontSize: '2.75rem',
          transform: 'scale(1.15)',
          lineHeight: 1,
        }}
      />
    </button>
  );
}

export default function ClassGradebook({ classId }: ClassGradebookProps) {
  const searchParams = useSearchParams();
  const loadGenerationRef = useRef(0);
  const initialSemester = parseSemester(searchParams.get('semester'));
  const initialYear = searchParams.get('school_year') || '';

  const [settings, setSettings] = useState<GradebookSettings | null>(null);
  const [classLabel, setClassLabel] = useState('');
  const [lineGroupUrl, setLineGroupUrl] = useState('');
  const [savingLineGroup, setSavingLineGroup] = useState(false);
  const [showLineGroupEditor, setShowLineGroupEditor] = useState(false);
  const [seats, setSeats] = useState<GradebookSeat[]>([]);
  const [taskColumns, setTaskColumns] = useState<GradebookTaskColumn[]>([]);
  const [availableTasks, setAvailableTasks] = useState<GradebookTaskOption[]>([]);
  const [worksheetTasks, setWorksheetTasks] = useState<GradebookTaskOption[]>([]);
  const [semester, setSemester] = useState<GradebookSemester>(initialSemester);
  const [schoolYear, setSchoolYear] = useState(initialYear);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [savingNumber, setSavingNumber] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const [tool, setTool] = useState<GradebookTool>('speak_and_submit');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [maxPoints, setMaxPoints] = useState(String(DEFAULT_MAX_POINTS));
  const [passPercent, setPassPercent] = useState(String(LISTEN_PASS_PERCENT));
  const [failPoints, setFailPoints] = useState(String(LISTEN_FAIL_POINTS));
  const [applyingCutoff, setApplyingCutoff] = useState(false);
  const [bulkCorrect, setBulkCorrect] = useState('');
  const [bulkTotal, setBulkTotal] = useState('');
  const [bulkPoints, setBulkPoints] = useState('');
  const [applyingTestScore, setApplyingTestScore] = useState(false);
  const [applyingPoints, setApplyingPoints] = useState(false);
  const [clearingScores, setClearingScores] = useState(false);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [draftCorrect, setDraftCorrect] = useState<Record<string, string>>({});
  const [draftTotal, setDraftTotal] = useState<Record<string, string>>({});
  const [draftRolls, setDraftRolls] = useState<Record<string, string>>({});
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});
  const [savingRollNumber, setSavingRollNumber] = useState<string | null>(null);
  const [savingNameNumber, setSavingNameNumber] = useState<string | null>(null);
  const [worksheetTitle, setWorksheetTitle] = useState('');
  const [handoutName, setHandoutName] = useState('');
  const [savingWorksheet, setSavingWorksheet] = useState(false);
  const [submittedNumbers, setSubmittedNumbers] = useState<Set<string>>(new Set());

  const allGradedTaskSeats = useMemo(
    () =>
      [...seats].sort((a, b) =>
        compareStudentNumbersByLetter(a.student_number, b.student_number)
      ),
    [seats]
  );

  const filteredTasks = useMemo(() => {
    const matching: GradebookTaskOption[] = [];
    const strayGraded: GradebookTaskOption[] = [];

    const sourceTasks = tool === 'worksheets' ? worksheetTasks : availableTasks;
    for (const task of sourceTasks) {
      if (task.tool !== tool) continue;
      // Listen tasks and worksheets can be graded on any class sheet.
      // A class tag on the assignment is a label, not a limit on which class can use it.
      const applies =
        tool === 'listen_and_learn' ||
        tool === 'listen_and_answer' ||
        tool === 'worksheets' ||
        !classLabel ||
        !String(task.class_name ?? '').trim() ||
        taskAppliesToGradebookClass(task.class_name, classLabel);

      if (applies) {
        matching.push(task);
        continue;
      }

      // Keep wrongly graded tasks visible so the teacher can clear them.
      const key = taskKey(tool, task.id);
      const hasGrades = seats.some((seat) => Boolean(seat.entries_by_task[key]));
      if (hasGrades) strayGraded.push(task);
    }

    return [...matching, ...strayGraded];
  }, [availableTasks, worksheetTasks, tool, classLabel, seats]);

  const selectedTask = filteredTasks.find((task) => task.id === selectedTaskId) || null;
  const selectedIsHandout = Boolean(
    selectedTask && isGradebookWorksheetHandoutId(selectedTask.id)
  );
  const activeTaskKey = selectedTask ? taskKey(tool, selectedTask.id) : '';
  const defaultTestTotal = selectedTask?.question_count ?? null;
  const isListen = tool === 'listen_and_answer';
  const activePassPercent = clampPassPercent(passPercent);
  const activeFailPoints = clampFailPoints(
    failPoints,
    Number(maxPoints) || DEFAULT_MAX_POINTS
  );

  const loadClass = useCallback(async () => {
    const generation = ++loadGenerationRef.current;
    try {
      const params = new URLSearchParams();
      params.set('semester', String(semester));
      if (schoolYear) params.set('school_year', schoolYear);
      const response = await fetch(`/api/gradebook/class/${classId}?${params.toString()}`, {
        cache: 'no-store',
      });
      const data = await response.json();
      if (generation !== loadGenerationRef.current) return;
      if (!response.ok) {
        setError(data.error || 'Failed to load class gradebook.');
        return;
      }

      const seats = (data.seats || []) as GradebookSeat[];
      const columns = (data.task_columns || []) as GradebookTaskColumn[];
      const tasks = (data.available_tasks || []) as GradebookTaskOption[];

      setSettings(data.settings);
      setClassLabel(data.class_label);
      setLineGroupUrl(String(data.line_group_url || ''));
      setSeats(seats);
      setTaskColumns(columns);
      setAvailableTasks(tasks);
      const nextRolls: Record<string, string> = {};
      const nextNames: Record<string, string> = {};
      for (const seat of seats) {
        nextRolls[seat.student_number] = seat.roll_number || '';
        nextNames[seat.student_number] = seat.display_name || '';
      }
      setDraftRolls(nextRolls);
      setDraftNames(nextNames);
      if (!schoolYear && data.settings?.school_year) {
        setSchoolYear(data.settings.school_year);
      }
      setError('');
      window.setTimeout(() => {
        if (generation !== loadGenerationRef.current) return;
        try {
          setWorksheetTasks(worksheetGradebookTasks(columns));
        } catch (worksheetError) {
          console.error('Worksheet list failed:', worksheetError);
        }
      }, 0);
    } catch (error) {
      if (generation !== loadGenerationRef.current) return;
      setError(error instanceof Error ? error.message : 'Failed to load class gradebook.');
    } finally {
      if (generation === loadGenerationRef.current) setLoaded(true);
    }
  }, [classId, schoolYear, semester]);

  useEffect(() => {
    void loadClass();
  }, [loadClass]);

  useEffect(() => {
    if (tool !== 'worksheets') return;
    function refresh() {
      try {
        setWorksheetTasks(worksheetGradebookTasks(taskColumns));
      } catch (error) {
        console.error('Worksheet list failed:', error);
      }
    }
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [tool, taskColumns]);

  useEffect(() => {
    if (!selectedTask || !isGradebookWorksheetHandoutId(selectedTask.id)) return;
    setHandoutName(selectedTask.title);
  }, [selectedTask]);

  useEffect(() => {
    if (!selectedTaskId && filteredTasks.length > 0) {
      setSelectedTaskId(filteredTasks[0].id);
    }
    if (selectedTaskId && !filteredTasks.some((task) => task.id === selectedTaskId)) {
      setSelectedTaskId(filteredTasks[0]?.id || '');
    }
  }, [filteredTasks, selectedTaskId]);

  useEffect(() => {
    if (!isListen || !selectedTask) {
      setBulkCorrect('');
      setBulkTotal('');
      return;
    }
    setBulkCorrect('');
    setBulkTotal(selectedTask.question_count ? String(selectedTask.question_count) : '');
  }, [isListen, selectedTask?.id, selectedTask?.question_count]);

  useEffect(() => {
    if (!selectedTask) {
      setDraftScores({});
      setDraftCorrect({});
      setDraftTotal({});
      setSubmittedNumbers(new Set());
      return;
    }

    const nextDrafts: Record<string, string> = {};
    const nextCorrect: Record<string, string> = {};
    const nextTotal: Record<string, string> = {};
    for (const seat of seats) {
      const existing = seat.entries_by_task[taskKey(tool, selectedTask.id)];
      nextDrafts[seat.student_number] = existing ? String(existing.points) : '';
      nextCorrect[seat.student_number] =
        existing?.test_correct != null ? String(existing.test_correct) : '';
      nextTotal[seat.student_number] =
        existing?.test_total != null
          ? String(existing.test_total)
          : selectedTask.question_count
            ? String(selectedTask.question_count)
            : '';
    }
    setDraftScores(nextDrafts);
    setDraftCorrect(nextCorrect);
    setDraftTotal(nextTotal);

    const column = taskColumns.find(
      (item) => item.tool === tool && item.task_id === selectedTask.id
    );
    if (column) {
      setMaxPoints(String(column.max_points || DEFAULT_MAX_POINTS));
    } else {
      setMaxPoints(String(DEFAULT_MAX_POINTS));
    }

    // Always refresh Speak online indicators from submissions (source of truth).
    // Don't trust an empty column.submitted_student_numbers cache alone.
    if (tool === 'speak_and_submit') {
      const fromColumn = new Set(column?.submitted_student_numbers || []);
      setSubmittedNumbers(fromColumn);
      if (classLabel.trim()) {
        void fetch(
          `/api/gradebook/tasks?speak_task_id=${encodeURIComponent(selectedTask.id)}&class_label=${encodeURIComponent(classLabel)}`
        )
          .then((response) => response.json())
          .then((data) => {
            const fromApi = data.submitted_student_numbers || [];
            setSubmittedNumbers(new Set([...fromColumn, ...fromApi]));
          })
          .catch(() => {
            /* keep column-based set */
          });
      }
    } else {
      setSubmittedNumbers(new Set());
    }
  }, [selectedTask, seats, taskColumns, tool, classLabel]);

  async function saveLineGroupUrl() {
    setSavingLineGroup(true);
    setError('');
    try {
      const response = await fetch(`/api/gradebook/class/${classId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ line_group_url: lineGroupUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save LINE group link');
      setLineGroupUrl(String(data.line_group_url || ''));
      setMessage(
        data.line_group_url
          ? `Saved LINE group link for ${classLabel || 'this class'}.`
          : `Cleared LINE group link for ${classLabel || 'this class'}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save LINE group link');
    } finally {
      setSavingLineGroup(false);
    }
  }

  function refreshWorksheetList() {
    try {
      setWorksheetTasks(worksheetGradebookTasks(taskColumns));
    } catch (error) {
      console.error('Worksheet list failed:', error);
    }
  }

  function handleAddWorksheet() {
    const title = worksheetTitle.trim();
    if (!title) {
      setError('Enter a worksheet title.');
      return;
    }

    try {
      const existing = worksheetTasks.find(
        (task) => task.title.trim().toLowerCase() === title.toLowerCase()
      );
      if (existing) {
        setTool('worksheets');
        setSelectedTaskId(existing.id);
        setWorksheetTitle('');
        setError('');
        setMessage(`“${existing.title}” is already in the worksheet list.`);
        return;
      }

      const handout = addGradebookWorksheetHandout(title);
      refreshWorksheetList();
      setTool('worksheets');
      setSelectedTaskId(handout.id);
      setWorksheetTitle('');
      setError('');
      setMessage(`Added worksheet “${handout.title}”. Enter scores below.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to add worksheet.');
    }
  }

  async function renameSelectedWorksheet() {
    if (!selectedTask || !selectedIsHandout || !settings) return;
    const title = handoutName.trim();
    if (!title) {
      setError('Enter a worksheet title.');
      return;
    }

    setSavingWorksheet(true);
    setError('');
    try {
      const handout = renameGradebookWorksheetHandout(selectedTask.id, title);
      const response = await fetch('/api/gradebook/worksheet', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task_id: handout.id, task_title: handout.title }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to rename worksheet');
      setHandoutName(handout.title);
      refreshWorksheetList();
      await loadClass();
      setMessage(`Renamed worksheet to “${handout.title}”.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to rename worksheet.');
    } finally {
      setSavingWorksheet(false);
    }
  }

  async function removeSelectedWorksheet() {
    if (!selectedTask || !selectedIsHandout || !settings) return;
    const gradedCount = seats.filter((seat) => seat.entries_by_task[activeTaskKey]).length;
    const confirmed = window.confirm(
      gradedCount > 0
        ? `Remove “${selectedTask.title}” and delete its ${gradedCount} saved score${gradedCount === 1 ? '' : 's'} in this class?`
        : `Remove “${selectedTask.title}” from the worksheet list?`
    );
    if (!confirmed) return;

    setSavingWorksheet(true);
    setError('');
    try {
      const params = new URLSearchParams({
        task_id: selectedTask.id,
        class_id: classId,
        school_year: schoolYear || settings.school_year,
        semester: String(semester),
      });
      const response = await fetch(`/api/gradebook/worksheet?${params.toString()}`, {
        method: 'DELETE',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to remove worksheet');
      const removedId = selectedTask.id;
      const removedTitle = selectedTask.title;
      removeGradebookWorksheetHandout(removedId);
      setWorksheetTasks((current) => current.filter((task) => task.id !== removedId));
      setSelectedTaskId('');
      await loadClass();
      setMessage(`Removed worksheet “${removedTitle}”.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to remove worksheet.');
    } finally {
      setSavingWorksheet(false);
    }
  }

  async function clearEntry(studentNumber: string) {
    if (!selectedTask) return;
    const existing = seats.find((seat) => seat.student_number === studentNumber)?.entries_by_task[
      activeTaskKey
    ];
    if (!existing) {
      setDraftScores((prev) => ({ ...prev, [studentNumber]: '' }));
      setDraftCorrect((prev) => ({ ...prev, [studentNumber]: '' }));
      setDraftTotal((prev) => ({
        ...prev,
        [studentNumber]: defaultTestTotal ? String(defaultTestTotal) : '',
      }));
      return;
    }
    setSavingNumber(studentNumber);
    try {
      const response = await fetch(`/api/gradebook/entries?id=${existing.id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to clear grade');
      }
      setMessage(`Cleared grade for #${studentNumber}`);
      await loadClass();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear grade');
    } finally {
      setSavingNumber(null);
    }
  }

  async function saveRollNumber(studentNumber: string, rawValue: string) {
    const digits = rawValue.replace(/\D/g, '').slice(0, 5);
    setDraftRolls((prev) => ({ ...prev, [studentNumber]: digits }));
    const current = seats.find((seat) => seat.student_number === studentNumber)?.roll_number || '';
    if (digits === (current || '')) return;
    if (digits && digits.length !== 5) {
      setError('Roll number must be exactly 5 digits (or leave blank).');
      return;
    }

    setSavingRollNumber(studentNumber);
    setError('');
    try {
      const response = await fetch('/api/gradebook/roster', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          class_id: classId,
          class_label: classLabel,
          student_number: studentNumber,
          roll_number: digits,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save roll number');
      setSeats((prev) =>
        prev.map((seat) =>
          seat.student_number === studentNumber
            ? { ...seat, roll_number: data.roster?.roll_number || null }
            : seat
        )
      );
      setMessage(
        digits
          ? `Saved roll #${digits} for student #${studentNumber}`
          : `Cleared roll number for #${studentNumber}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save roll number');
      setDraftRolls((prev) => ({ ...prev, [studentNumber]: current }));
    } finally {
      setSavingRollNumber(null);
    }
  }

  async function saveDisplayName(studentNumber: string, rawValue: string) {
    const name = rawValue.trim().slice(0, 80);
    setDraftNames((prev) => ({ ...prev, [studentNumber]: name }));
    const current =
      seats.find((seat) => seat.student_number === studentNumber)?.display_name || '';
    if (name === current) return;

    setSavingNameNumber(studentNumber);
    setError('');
    try {
      const response = await fetch('/api/gradebook/roster', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          class_id: classId,
          class_label: classLabel,
          student_number: studentNumber,
          display_name: name,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save name');
      const savedName = String(data.roster?.display_name || '').trim();
      setSeats((prev) =>
        prev.map((seat) =>
          seat.student_number === studentNumber
            ? { ...seat, display_name: savedName || null }
            : seat
        )
      );
      setDraftNames((prev) => ({ ...prev, [studentNumber]: savedName }));
      setMessage(
        savedName
          ? `Saved name for #${studentNumber}`
          : `Cleared name for #${studentNumber}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save name');
      setDraftNames((prev) => ({ ...prev, [studentNumber]: current }));
    } finally {
      setSavingNameNumber(null);
    }
  }

  async function saveScore(studentNumber: string, rawValue: string) {
    if (!selectedTask || !settings || isListen) return;
    const trimmed = rawValue.trim();
    if (trimmed === '') {
      await clearEntry(studentNumber);
      return;
    }

    const points = Number(trimmed);
    if (!Number.isFinite(points)) {
      setError('Enter a valid number.');
      return;
    }

    setSavingNumber(studentNumber);
    setError('');
    try {
      const response = await fetch('/api/gradebook/entries', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          school_year: schoolYear || settings.school_year,
          semester,
          class_id: classId,
          class_label: classLabel,
          student_number: studentNumber,
          tool,
          task_id: selectedTask.id,
          task_title: selectedTask.title,
          points,
          max_points: Number(maxPoints) || DEFAULT_MAX_POINTS,
          test_correct: null,
          test_total: null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save grade');
      setMessage(`Saved #${studentNumber}: ${data.entry.points}/${data.entry.max_points}`);
      await loadClass();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save grade');
    } finally {
      setSavingNumber(null);
    }
  }

  async function saveListenTestScore(studentNumber: string) {
    if (!selectedTask || !settings || !isListen) return;
    const correctRaw = (draftCorrect[studentNumber] ?? '').trim();
    const totalRaw = (draftTotal[studentNumber] ?? '').trim();

    // Empty correct field means "no score" — never coerce "" to 0 via Number('').
    // (Total often still has the default 25, which previously caused accidental 0/25 saves.)
    if (correctRaw === '') {
      await clearEntry(studentNumber);
      return;
    }

    if (!/^\d+(\.\d+)?$/.test(correctRaw)) {
      setError('Enter a valid number of correct answers (or clear the field to remove the score).');
      return;
    }

    const correct = Number(correctRaw);
    const total = Number(totalRaw || defaultTestTotal || 0);
    if (!Number.isFinite(correct) || correct < 0) {
      setError('Enter a valid number of correct answers.');
      return;
    }
    if (!Number.isFinite(total) || total <= 0) {
      setError('Enter a valid test total (e.g. 25).');
      return;
    }

    const existing = seats.find((seat) => seat.student_number === studentNumber)?.entries_by_task[
      activeTaskKey
    ];
    const max = Number(maxPoints) || DEFAULT_MAX_POINTS;
    const cutoff = clampPassPercent(passPercent);
    const fail = clampFailPoints(failPoints, max);
    const autoPoints = gradePointsFromTestScore(correct, total, max, cutoff, fail);
    const percent = getTestPercent(correct, total);

    // Skip no-op saves so clearing/editing isn't fought by a reload loop
    if (
      existing &&
      existing.test_correct === correct &&
      existing.test_total === total &&
      existing.points === autoPoints &&
      existing.max_points === max
    ) {
      return;
    }

    setSavingNumber(studentNumber);
    setError('');
    try {
      const response = await fetch('/api/gradebook/entries', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          school_year: schoolYear || settings.school_year,
          semester,
          class_id: classId,
          class_label: classLabel,
          student_number: studentNumber,
          tool,
          task_id: selectedTask.id,
          task_title: selectedTask.title,
          points: autoPoints,
          max_points: max,
          test_correct: correct,
          test_total: total,
          pass_percent: cutoff,
          fail_points: fail,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save grade');
      setDraftScores((prev) => ({
        ...prev,
        [studentNumber]: String(data.entry.points),
      }));
      setMessage(
        `Saved #${studentNumber}: test ${correct}/${total} (${Math.round(percent ?? 0)}%) → grade points ${data.entry.points}/${data.entry.max_points}`
      );
      await loadClass();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save grade');
    } finally {
      setSavingNumber(null);
    }
  }

  async function fillSubmittedWithMax() {
    if (!selectedTask || tool !== 'speak_and_submit') return;
    const max = Number(maxPoints) || DEFAULT_MAX_POINTS;
    for (const studentNumber of submittedNumbers) {
      const current = draftScores[studentNumber];
      if (current.trim() !== '') continue;
      setDraftScores((prev) => ({ ...prev, [studentNumber]: String(max) }));
      await saveScore(studentNumber, String(max));
    }
  }

  async function applyCutoffToSavedScores(nextCutoffRaw?: string, nextFailRaw?: string) {
    if (!selectedTask || !settings || !isListen) return;

    const cutoff = clampPassPercent(nextCutoffRaw ?? passPercent);
    const max = Number(maxPoints) || DEFAULT_MAX_POINTS;
    const fail = clampFailPoints(nextFailRaw ?? failPoints, max);
    setPassPercent(String(cutoff));
    setFailPoints(String(fail));
    const toUpdate = seats.filter((seat) => {
      const entry = seat.entries_by_task[activeTaskKey];
      return (
        entry &&
        entry.test_correct != null &&
        entry.test_total != null &&
        entry.test_total > 0
      );
    });

    if (toUpdate.length === 0) {
      setMessage(
        `Pass cutoff ${cutoff}% and fail points ${fail}. Enter a test score to apply them.`
      );
      return;
    }

    setApplyingCutoff(true);
    setError('');
    let updated = 0;
    let changed = 0;

    try {
      for (const seat of toUpdate) {
        const entry = seat.entries_by_task[activeTaskKey];
        if (!entry || entry.test_correct == null || entry.test_total == null) continue;

        const nextPoints = gradePointsFromTestScore(
          entry.test_correct,
          entry.test_total,
          max,
          cutoff,
          fail
        );
        updated += 1;
        if (nextPoints === entry.points && entry.max_points === max) continue;
        changed += 1;

        const response = await fetch('/api/gradebook/entries', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            school_year: schoolYear || settings.school_year,
            semester,
            class_id: classId,
            class_label: classLabel,
            student_number: seat.student_number,
            tool,
            task_id: selectedTask.id,
            task_title: selectedTask.title,
            points: nextPoints,
            max_points: max,
            test_correct: entry.test_correct,
            test_total: entry.test_total,
            pass_percent: cutoff,
            fail_points: fail,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || `Failed to update #${seat.student_number}`);
        }
      }

      await loadClass();
      setMessage(
        changed > 0
          ? `Applied ${cutoff}% cutoff and ${fail} fail points: updated ${changed} of ${updated} saved test scores.`
          : `Pass cutoff ${cutoff}% and fail points ${fail}. Saved scores already matched.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply cutoff');
    } finally {
      setApplyingCutoff(false);
    }
  }

  async function applyTestScoreToAll() {
    if (!selectedTask || !settings || !isListen) return;

    const correctRaw = bulkCorrect.trim();
    const totalRaw = bulkTotal.trim();

    if (correctRaw === '' || !/^\d+(\.\d+)?$/.test(correctRaw)) {
      setError('Enter the correct-answers value to apply (e.g. 18).');
      return;
    }
    if (totalRaw === '' || !/^\d+(\.\d+)?$/.test(totalRaw)) {
      setError('Enter the test total to apply (e.g. 22).');
      return;
    }

    const correct = Number(correctRaw);
    const total = Number(totalRaw);
    if (!Number.isFinite(correct) || correct < 0) {
      setError('Enter a valid number of correct answers.');
      return;
    }
    if (!Number.isFinite(total) || total <= 0) {
      setError('Enter a valid test total (e.g. 22).');
      return;
    }

    const max = Number(maxPoints) || DEFAULT_MAX_POINTS;
    const cutoff = clampPassPercent(passPercent);
    const fail = clampFailPoints(failPoints, max);
    const autoPoints = gradePointsFromTestScore(correct, total, max, cutoff, fail);
    const percent = getTestPercent(correct, total);

    setApplyingTestScore(true);
    setError('');

    const nextCorrect: Record<string, string> = {};
    const nextTotal: Record<string, string> = {};
    const nextScores: Record<string, string> = {};
    for (const seat of seats) {
      nextCorrect[seat.student_number] = String(correct);
      nextTotal[seat.student_number] = String(total);
      nextScores[seat.student_number] = String(autoPoints);
    }
    setDraftCorrect(nextCorrect);
    setDraftTotal(nextTotal);
    setDraftScores(nextScores);

    try {
      for (const seat of seats) {
        const response = await fetch('/api/gradebook/entries', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            school_year: schoolYear || settings.school_year,
            semester,
            class_id: classId,
            class_label: classLabel,
            student_number: seat.student_number,
            tool,
            task_id: selectedTask.id,
            task_title: selectedTask.title,
            points: autoPoints,
            max_points: max,
            test_correct: correct,
            test_total: total,
            pass_percent: cutoff,
            fail_points: fail,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || `Failed to update #${seat.student_number}`);
        }
      }

      await loadClass();
      setMessage(
        `Applied test score ${correct}/${total} (${Math.round(percent ?? 0)}%) to all ${seats.length} students → grade points ${autoPoints}/${max}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply test score');
    } finally {
      setApplyingTestScore(false);
    }
  }

  async function applyPointsToAll() {
    if (!selectedTask || !settings || tool !== 'worksheets') return;

    const raw = bulkPoints.trim();
    if (raw === '' || !/^\d+(\.\d+)?$/.test(raw)) {
      setError('Enter the points to apply to every student.');
      return;
    }

    const max = Number(maxPoints) || DEFAULT_MAX_POINTS;
    const points = clampPoints(Number(raw), max);
    if (seats.length === 0) {
      setError('The roster is empty.');
      return;
    }

    setBulkPoints(String(points));
    setApplyingPoints(true);
    setError('');

    const nextScores: Record<string, string> = {};
    for (const seat of seats) {
      nextScores[seat.student_number] = String(points);
    }
    setDraftScores((prev) => ({ ...prev, ...nextScores }));

    try {
      for (const seat of seats) {
        const response = await fetch('/api/gradebook/entries', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            school_year: schoolYear || settings.school_year,
            semester,
            class_id: classId,
            class_label: classLabel,
            student_number: seat.student_number,
            tool,
            task_id: selectedTask.id,
            task_title: selectedTask.title,
            points,
            max_points: max,
            test_correct: null,
            test_total: null,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || `Failed to update #${seat.student_number}`);
        }
      }

      await loadClass();
      setMessage(`Applied ${points}/${max} to all ${seats.length} students.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply points');
    } finally {
      setApplyingPoints(false);
    }
  }

  async function clearAllScoresForTask() {
    if (!selectedTask || !settings) return;

    const gradedSeats = seats.filter((seat) => Boolean(seat.entries_by_task[activeTaskKey]));
    if (gradedSeats.length === 0) {
      setMessage('No saved scores to clear for this task.');
      return;
    }

    const taskLabel = `${selectedTask.title}${
      selectedTask.class_name ? ` (${selectedTask.class_name})` : ''
    }`;
    const confirmed = window.confirm(
      `Clear all ${gradedSeats.length} saved score${gradedSeats.length === 1 ? '' : 's'} for “${taskLabel}” in ${classLabel || 'this class'}?\n\nThis cannot be undone.`
    );
    if (!confirmed) return;

    setClearingScores(true);
    setError('');
    setMessage('');

    const nextCorrect: Record<string, string> = {};
    const nextTotal: Record<string, string> = {};
    const nextScores: Record<string, string> = {};
    for (const seat of seats) {
      nextCorrect[seat.student_number] = '';
      nextTotal[seat.student_number] = defaultTestTotal ? String(defaultTestTotal) : '';
      nextScores[seat.student_number] = '';
    }
    setDraftCorrect(nextCorrect);
    setDraftTotal(nextTotal);
    setDraftScores(nextScores);

    let cleared = 0;
    try {
      for (const seat of gradedSeats) {
        const existing = seat.entries_by_task[activeTaskKey];
        if (!existing) continue;
        const response = await fetch(`/api/gradebook/entries?id=${existing.id}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || `Failed to clear #${seat.student_number}`);
        }
        cleared += 1;
      }

      await loadClass();
      setMessage(
        `Cleared ${cleared} score${cleared === 1 ? '' : 's'} for “${taskLabel}” in ${classLabel || 'this class'}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear scores');
      await loadClass();
    } finally {
      setClearingScores(false);
    }
  }

  const openableLineGroupUrl = getOpenableLineGroupUrl(lineGroupUrl);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-3">
        <Link href="/teacher-resources/gradebook">
          <ComicButton variant="accent" size="sm">
            ← Back to Gradebook
          </ComicButton>
        </Link>
        <Link href="/teacher-resources/speak-and-submit">
          <ComicButton variant="secondary" size="sm">
            Speak submissions
          </ComicButton>
        </Link>
        {settings?.grades_slug ? (
          <Link href={`/grades/${settings.grades_slug}`} target="_blank">
            <ComicButton variant="warning" size="sm">
              Student grade lookup
            </ComicButton>
          </Link>
        ) : null}
      </div>

      <ComicCard className="comic-shadow-xl">
        <div className="mb-2 flex items-center gap-3">
          <ComicTitle level={3} className="mb-0 text-[var(--comic-primary)]">
            Class {classLabel || '…'}
          </ComicTitle>
          <LineIconButton
            pressed={showLineGroupEditor}
            configured={Boolean(lineGroupUrl.trim())}
            onClick={() => setShowLineGroupEditor((current) => !current)}
          />
        </div>
        <ComicText className="mb-4">
          {schoolYear || settings?.school_year || '—'} · Semester {semester}
        </ComicText>
        {showLineGroupEditor ? (
          <div className="mb-4">
            <hr className="mb-4 h-px w-full border-0" style={{ backgroundColor: '#e1e1e1' }} />
            <div className="flex flex-wrap items-center gap-3">
              <input
                className="min-w-0 flex-1 comic-input"
                type="url"
                aria-label="LINE Group Link"
                placeholder="LINE Group Link"
                value={lineGroupUrl}
                onChange={(event) => setLineGroupUrl(event.target.value)}
              />
              <ComicButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={savingLineGroup}
                onClick={() => void saveLineGroupUrl()}
              >
                {savingLineGroup ? 'Saving…' : 'Save LINE group'}
              </ComicButton>
              <ComicButton
                href={openableLineGroupUrl || undefined}
                target="_blank"
                rel="noopener noreferrer"
                variant="success"
                size="sm"
                disabled={!openableLineGroupUrl}
              >
                Open LINE group
              </ComicButton>
            </div>
            <hr className="mt-4 h-px w-full border-0" style={{ backgroundColor: '#e1e1e1' }} />
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2 mb-4">
          <ComicButton
            type="button"
            variant={semester === 1 ? 'primary' : 'accent'}
            size="sm"
            onClick={() => {
              if (semester === 1) return;
              setSemester(1);
              setLoaded(false);
            }}
          >
            Semester 1
          </ComicButton>
          <ComicButton
            type="button"
            variant={semester === 2 ? 'primary' : 'accent'}
            size="sm"
            onClick={() => {
              if (semester === 2) return;
              setSemester(2);
              setLoaded(false);
            }}
          >
            Semester 2
          </ComicButton>
        </div>
      </ComicCard>

      <ComicCard className="comic-shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <ComicTitle level={3} className="comic-title-no-shadow text-[var(--comic-secondary)]">
            Enter Grades
          </ComicTitle>
          <div className="flex flex-wrap items-center gap-3">
            {taskColumns.length > 0 ? (
              <>
                <ComicButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    downloadAllGradedTasksExcel({
                      classLabel,
                      schoolYear: schoolYear || settings?.school_year || '',
                      semester,
                      taskColumns,
                      seats,
                    })
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    <FontAwesomeIcon icon={faFileExcel} aria-hidden className="h-[1.1em] w-[1.1em]" />
                    Download Excel
                  </span>
                </ComicButton>
                <Link
                  href={`/teacher-resources/gradebook/${classId}/print?view=all_tasks&semester=${semester}${
                    schoolYear || settings?.school_year
                      ? `&school_year=${encodeURIComponent(schoolYear || settings?.school_year || '')}`
                      : ''
                  }`}
                >
                  <ComicButton variant="warning" size="sm">
                    <span className="inline-flex items-center gap-2">
                      <FontAwesomeIcon icon={faFilePdf} aria-hidden className="h-[1.1em] w-[1.1em]" />
                      Download PDF
                    </span>
                  </ComicButton>
                </Link>
              </>
            ) : null}
            {selectedTask ? (
              <Link
                href={`/teacher-resources/gradebook/${classId}/print?semester=${semester}&tool=${tool}&task_id=${encodeURIComponent(selectedTask.id)}&pass_percent=${encodeURIComponent(passPercent)}&fail_points=${encodeURIComponent(failPoints || String(activeFailPoints))}&max_points=${encodeURIComponent(maxPoints || String(DEFAULT_MAX_POINTS))}${
                  schoolYear || settings?.school_year
                    ? `&school_year=${encodeURIComponent(schoolYear || settings?.school_year || '')}`
                    : ''
                }`}
              >
                <ComicButton variant="warning" size="sm">
                  Print grades
                </ComicButton>
              </Link>
            ) : null}
          </div>
        </div>
        <ComicText className="mb-4 text-[var(--comic-dark)] font-bold text-sm">
          Set each student’s 5-digit roll number in the Roll # column (used only for the student
          grade lookup page). Speak &amp; Listen tools stay unchanged.
        </ComicText>
        <div className={`grid gap-4 mb-4 ${isListen ? 'md:grid-cols-2 xl:grid-cols-5' : 'md:grid-cols-3'}`}>
          <div>
            <ComicText className="font-bold mb-1 text-sm">Tool</ComicText>
            <select
              className="w-full comic-input"
              value={tool}
              onChange={(event) => setTool(event.target.value as GradebookTool)}
            >
              <option value="speak_and_submit">{GRADEBOOK_TOOL_LABELS.speak_and_submit}</option>
              <option value="listen_and_answer">{GRADEBOOK_TOOL_LABELS.listen_and_answer}</option>
              <option value="listen_and_learn">{GRADEBOOK_TOOL_LABELS.listen_and_learn}</option>
              <option value="projects">{GRADEBOOK_TOOL_LABELS.projects}</option>
              <option value="worksheets">{GRADEBOOK_TOOL_LABELS.worksheets}</option>
            </select>
          </div>
          <div>
            <ComicText className="font-bold mb-1 text-sm">Task</ComicText>
            <select
              className="w-full comic-input"
              value={selectedTaskId}
              onChange={(event) => setSelectedTaskId(event.target.value)}
            >
              {filteredTasks.length === 0 ? (
                <option value="">No tasks found</option>
              ) : (
                filteredTasks.map((task) => {
                  const applies =
                    tool === 'listen_and_learn' ||
                    tool === 'listen_and_answer' ||
                    !classLabel ||
                    !String(task.class_name ?? '').trim() ||
                    taskAppliesToGradebookClass(task.class_name, classLabel);
                  return (
                    <option key={task.id} value={task.id}>
                      {task.title}
                      {task.class_name ? ` (${task.class_name})` : ''}
                      {!applies ? ' — wrong level for this class' : ''}
                    </option>
                  );
                })
              )}
            </select>
            {selectedTask &&
            tool !== 'listen_and_learn' &&
            tool !== 'listen_and_answer' &&
            classLabel &&
            String(selectedTask.class_name ?? '').trim() &&
            !taskAppliesToGradebookClass(selectedTask.class_name, classLabel) ? (
              <ComicText className="text-sm mt-2 font-bold text-[var(--comic-danger)]">
                This task is tagged {selectedTask.class_name}, which does not match class{' '}
                {classLabel}. Clear these scores if they were entered by mistake.
              </ComicText>
            ) : null}
          </div>
          <div>
            <ComicText className="font-bold mb-1 text-sm">
              {isListen ? 'Grade Points (max)' : 'Max Points'}
            </ComicText>
            <input
              className="w-full comic-input"
              value={maxPoints}
              onChange={(event) => setMaxPoints(event.target.value)}
              inputMode="numeric"
            />
          </div>
          {isListen ? (
            <>
            <div>
              <ComicText className="font-bold mb-1 text-sm">Pass cutoff (%)</ComicText>
              <div className="flex gap-2 items-center">
                <input
                  className="w-full comic-input"
                  value={passPercent}
                  onChange={(event) => setPassPercent(event.target.value)}
                  onBlur={() => void applyCutoffToSavedScores()}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.currentTarget.blur();
                    }
                  }}
                  inputMode="numeric"
                  placeholder={String(LISTEN_PASS_PERCENT)}
                  disabled={applyingCutoff || applyingTestScore || clearingScores}
                />
                <ComicButton
                  type="button"
                  variant="success"
                  size="sm"
                  disabled={applyingCutoff || applyingTestScore || clearingScores || !selectedTask}
                  onClick={() => void applyCutoffToSavedScores()}
                >
                  {applyingCutoff ? 'Applying…' : 'Apply'}
                </ComicButton>
              </div>
            </div>
            <div>
              <ComicText className="font-bold mb-1 text-sm">Fail points</ComicText>
              <input
                className="w-full comic-input"
                value={failPoints}
                onChange={(event) => setFailPoints(event.target.value)}
                onBlur={() => void applyCutoffToSavedScores()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.currentTarget.blur();
                  }
                }}
                inputMode="numeric"
                placeholder={String(LISTEN_FAIL_POINTS)}
                disabled={applyingCutoff || applyingTestScore || clearingScores}
                aria-label="Points if below the pass cutoff"
              />
            </div>
            </>
          ) : null}
          {tool === 'worksheets' ? (
            <div className="md:col-span-3">
              <ComicText className="font-bold mb-1 text-sm inline-flex items-center gap-2">
                Points (apply to all)
                <EditorInfo text="Sets this score for every student on the selected worksheet. Points above the max are saved as the max. You can still change one student afterward." />
              </ComicText>
              <div className="flex flex-wrap gap-2 items-center">
                <input
                  className="comic-input w-24"
                  value={bulkPoints}
                  onChange={(event) => setBulkPoints(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void applyPointsToAll();
                  }}
                  inputMode="decimal"
                  placeholder={maxPoints || String(DEFAULT_MAX_POINTS)}
                  disabled={applyingPoints || clearingScores || !selectedTask}
                  aria-label="Points to apply to all students"
                />
                <span className="text-sm font-bold">/ {maxPoints || DEFAULT_MAX_POINTS}</span>
                <ComicButton
                  type="button"
                  variant="success"
                  size="sm"
                  disabled={
                    applyingPoints ||
                    clearingScores ||
                    !selectedTask ||
                    seats.length === 0
                  }
                  onClick={() => void applyPointsToAll()}
                >
                  {applyingPoints ? 'Applying…' : 'Apply to all'}
                </ComicButton>
              </div>
            </div>
          ) : null}
          {isListen ? (
            <div className="md:col-span-2 xl:col-span-5">
              <ComicText className="font-bold mb-1 text-sm inline-flex items-center gap-2">
                Test Score (apply to all)
                <EditorInfo
                  text={`Test Score is correct / total, like 18/25. At or above the pass cutoff, Grade Points are the max. Below it, they are the fail points (default ${LISTEN_FAIL_POINTS}). Apply to all sets the same score for every student. Clear scores removes saved scores for this task in this class only.${
                    defaultTestTotal ? ` This task has ${defaultTestTotal} questions.` : ''
                  }`}
                />
              </ComicText>
              <div className="flex flex-wrap gap-2 items-center">
                <input
                  className="comic-input w-20"
                  value={bulkCorrect}
                  onChange={(event) => setBulkCorrect(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void applyTestScoreToAll();
                  }}
                  inputMode="numeric"
                  placeholder="18"
                  disabled={applyingTestScore || applyingCutoff || clearingScores}
                  aria-label="Correct answers to apply to all"
                />
                <span className="font-bold">/</span>
                <input
                  className="comic-input w-20"
                  value={bulkTotal}
                  onChange={(event) => setBulkTotal(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void applyTestScoreToAll();
                  }}
                  inputMode="numeric"
                  placeholder={defaultTestTotal ? String(defaultTestTotal) : '22'}
                  disabled={applyingTestScore || applyingCutoff || clearingScores}
                  aria-label="Test total to apply to all"
                />
                <ComicButton
                  type="button"
                  variant="success"
                  size="sm"
                  disabled={
                    applyingTestScore ||
                    applyingCutoff ||
                    clearingScores ||
                    !selectedTask ||
                    seats.length === 0
                  }
                  onClick={() => void applyTestScoreToAll()}
                >
                  {applyingTestScore ? 'Applying…' : 'Apply to all'}
                </ComicButton>
                <ComicButton
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={
                    applyingTestScore ||
                    applyingCutoff ||
                    clearingScores ||
                    !selectedTask ||
                    seats.every((seat) => !seat.entries_by_task[activeTaskKey])
                  }
                  onClick={() => void clearAllScoresForTask()}
                >
                  {clearingScores ? 'Clearing…' : 'Clear scores'}
                </ComicButton>
              </div>
            </div>
          ) : null}
        </div>

        {tool === 'worksheets' ? (
          <div className="mb-4">
            <ComicText className="font-bold mb-1 text-sm inline-flex items-center gap-2">
              Add a worksheet
              <EditorInfo text="Saved worksheets from the Worksheet Generator are in the Task list. Add a title here for a handout you gave out on paper. An added handout can be renamed or removed." />
            </ComicText>
            <div className="flex flex-wrap gap-2 items-center">
              <input
                className="comic-input w-full max-w-sm"
                value={worksheetTitle}
                onChange={(event) => setWorksheetTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleAddWorksheet();
                }}
                placeholder="Handout title"
                maxLength={120}
                aria-label="Worksheet title"
              />
              <ComicButton type="button" variant="accent" size="sm" onClick={handleAddWorksheet}>
                Add worksheet
              </ComicButton>
            </div>
            {selectedIsHandout ? (
              <div className="mt-3">
                <ComicText className="font-bold mb-1 text-sm">Selected worksheet</ComicText>
                <div className="flex flex-wrap gap-2 items-center">
                  <input
                    className="comic-input w-full max-w-sm"
                    value={handoutName}
                    onChange={(event) => setHandoutName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void renameSelectedWorksheet();
                    }}
                    maxLength={120}
                    disabled={savingWorksheet}
                    aria-label="Rename selected worksheet"
                  />
                  <ComicButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={savingWorksheet || !handoutName.trim()}
                    onClick={() => void renameSelectedWorksheet()}
                  >
                    {savingWorksheet ? 'Saving…' : 'Rename'}
                  </ComicButton>
                  <ComicButton
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={savingWorksheet}
                    onClick={() => void removeSelectedWorksheet()}
                  >
                    Remove
                  </ComicButton>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {tool === 'speak_and_submit' ? (
          <div className="flex flex-wrap gap-3 mb-4">
            <ComicText className="text-sm inline-flex items-center gap-2">
              Online recordings in this class: {submittedNumbers.size}
              <EditorInfo text="Enter a score and leave the field to save. Clear the field to remove a grade. In-person Speak completions can be graded here even without a recording." />
            </ComicText>
            <ComicButton
              type="button"
              variant="accent"
              size="sm"
              disabled={!selectedTask || submittedNumbers.size === 0}
              onClick={() => void fillSubmittedWithMax()}
            >
              Fill online submitters with max points
            </ComicButton>
          </div>
        ) : null}

        {!loaded ? (
          <ComicText className="font-bold">Loading roster…</ComicText>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse">
              <thead>
                <tr className="border-b-4 border-[var(--comic-black)] text-left">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Roll #</th>
                  {tool === 'speak_and_submit' ? (
                    <th className="py-2 pr-3">Recording</th>
                  ) : null}
                  {isListen ? (
                    <>
                      <th className="py-2 pr-3">Test Score</th>
                      <th className="py-2 pr-3">%</th>
                      <th className="py-2 pr-3">Grade Points</th>
                    </>
                  ) : (
                    <th className="py-2 pr-3">Score</th>
                  )}
                  <th className="py-2">Running total</th>
                </tr>
              </thead>
              <tbody>
                {seats.map((seat) => {
                  const hasRecording = submittedNumbers.has(seat.student_number);
                  const correctNum = Number(draftCorrect[seat.student_number]);
                  const totalNum = Number(
                    draftTotal[seat.student_number] || defaultTestTotal || 0
                  );
                  const livePercent =
                    isListen &&
                    Number.isFinite(correctNum) &&
                    Number.isFinite(totalNum) &&
                    totalNum > 0 &&
                    (draftCorrect[seat.student_number] ?? '').trim() !== ''
                      ? getTestPercent(correctNum, totalNum)
                      : null;
                  const liveGradePoints =
                    livePercent === null
                      ? draftScores[seat.student_number] || '—'
                      : String(
                          gradePointsFromTestScore(
                            correctNum,
                            totalNum,
                            Number(maxPoints) || DEFAULT_MAX_POINTS,
                            activePassPercent,
                            activeFailPoints
                          )
                        );

                  return (
                    <tr
                      key={seat.student_number}
                      className="border-b border-[var(--comic-black)]/20"
                    >
                      <td className="py-2 pr-3 font-bold">{seat.student_number}</td>
                      <td className="py-2 pr-3">
                        <input
                          className="comic-input w-40"
                          value={draftNames[seat.student_number] ?? ''}
                          disabled={savingNameNumber === seat.student_number}
                          onChange={(event) =>
                            setDraftNames((prev) => ({
                              ...prev,
                              [seat.student_number]: event.target.value.slice(0, 80),
                            }))
                          }
                          onBlur={(event) =>
                            void saveDisplayName(seat.student_number, event.target.value)
                          }
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') event.currentTarget.blur();
                          }}
                          placeholder="Name"
                          aria-label={`Name for ${seat.student_number}`}
                        />
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          className="comic-input w-24 tracking-wider font-bold"
                          inputMode="numeric"
                          maxLength={5}
                          placeholder="12345"
                          value={draftRolls[seat.student_number] ?? ''}
                          disabled={savingRollNumber === seat.student_number}
                          onChange={(event) =>
                            setDraftRolls((prev) => ({
                              ...prev,
                              [seat.student_number]: event.target.value.replace(/\D/g, '').slice(0, 5),
                            }))
                          }
                          onBlur={(event) =>
                            void saveRollNumber(seat.student_number, event.target.value)
                          }
                          aria-label={`Roll number for ${seat.student_number}`}
                        />
                      </td>
                      {tool === 'speak_and_submit' ? (
                        <td className="py-2 pr-3">
                          {hasRecording ? (
                            <span className="text-[var(--comic-success)] font-bold">Online</span>
                          ) : (
                            <span className="text-[var(--comic-dark)]">In person / none</span>
                          )}
                        </td>
                      ) : null}
                      {isListen ? (
                        <>
                          <td className="py-2 pr-3">
                            <div className="flex items-center gap-1">
                              <input
                                className="comic-input w-16"
                                value={draftCorrect[seat.student_number] ?? ''}
                                disabled={!selectedTask || savingNumber === seat.student_number}
                                onChange={(event) =>
                                  setDraftCorrect((prev) => ({
                                    ...prev,
                                    [seat.student_number]: event.target.value,
                                  }))
                                }
                                onBlur={() => void saveListenTestScore(seat.student_number)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter') event.currentTarget.blur();
                                }}
                                inputMode="numeric"
                                placeholder="18"
                                aria-label={`Test correct answers for ${seat.student_number}`}
                              />
                              <span>/</span>
                              <input
                                className="comic-input w-16"
                                value={draftTotal[seat.student_number] ?? ''}
                                disabled={!selectedTask || savingNumber === seat.student_number}
                                onChange={(event) =>
                                  setDraftTotal((prev) => ({
                                    ...prev,
                                    [seat.student_number]: event.target.value,
                                  }))
                                }
                                onBlur={() => void saveListenTestScore(seat.student_number)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter') event.currentTarget.blur();
                                }}
                                inputMode="numeric"
                                placeholder={defaultTestTotal ? String(defaultTestTotal) : '25'}
                                aria-label={`Test total questions for ${seat.student_number}`}
                              />
                            </div>
                          </td>
                          <td className="py-2 pr-3 font-bold">
                            {livePercent === null ? '—' : `${Math.round(livePercent)}%`}
                          </td>
                          <td className="py-2 pr-3 font-bold">
                            {liveGradePoints}
                            <span className="font-normal text-sm">
                              {' '}
                              / {maxPoints || DEFAULT_MAX_POINTS}
                            </span>
                          </td>
                        </>
                      ) : (
                        <td className="py-2 pr-3">
                          <div className="flex items-center gap-2">
                            <input
                              className="comic-input w-20"
                              value={draftScores[seat.student_number] ?? ''}
                              disabled={
                                !selectedTask ||
                                applyingPoints ||
                                savingNumber === seat.student_number
                              }
                              onChange={(event) =>
                                setDraftScores((prev) => ({
                                  ...prev,
                                  [seat.student_number]: event.target.value,
                                }))
                              }
                              onBlur={(event) =>
                                void saveScore(seat.student_number, event.target.value)
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.currentTarget.blur();
                                }
                              }}
                              inputMode="decimal"
                              placeholder="—"
                            />
                            <span className="text-sm">/ {maxPoints || DEFAULT_MAX_POINTS}</span>
                          </div>
                        </td>
                      )}
                      <td className="py-2 font-bold">
                        {seat.total_possible > 0
                          ? `${seat.total_earned}/${seat.total_possible} (${formatPercent(
                              seat.total_earned,
                              seat.total_possible
                            )})`
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {message ? (
          <ComicText className="text-[var(--comic-success)] font-bold mt-4">{message}</ComicText>
        ) : null}
        {error ? (
          <ComicText className="text-[var(--comic-danger)] font-bold mt-4">{error}</ComicText>
        ) : null}
      </ComicCard>

      {taskColumns.length > 0 ? (
        <ComicCard className="comic-shadow-xl overflow-x-auto">
          <div className="mb-4 space-y-3">
            <ComicTitle level={3} className="comic-title-no-shadow text-[var(--comic-primary)]">
              All Graded Tasks
            </ComicTitle>
            <div className="flex flex-wrap gap-3">
              <ComicButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  downloadAllGradedTasksExcel({
                    classLabel,
                    schoolYear: schoolYear || settings?.school_year || '',
                    semester,
                    taskColumns,
                    seats: allGradedTaskSeats,
                  })
                }
              >
                <span className="inline-flex items-center gap-2">
                  <FontAwesomeIcon icon={faFileExcel} aria-hidden className="h-[1.1em] w-[1.1em]" />
                  Download Excel
                </span>
              </ComicButton>
              <Link
                href={`/teacher-resources/gradebook/${classId}/print?view=all_tasks&semester=${semester}${
                  schoolYear || settings?.school_year
                    ? `&school_year=${encodeURIComponent(schoolYear || settings?.school_year || '')}`
                    : ''
                }`}
              >
                <ComicButton variant="warning" size="sm">
                  <span className="inline-flex items-center gap-2">
                    <FontAwesomeIcon icon={faFilePdf} aria-hidden className="h-[1.1em] w-[1.1em]" />
                    Download PDF
                  </span>
                </ComicButton>
              </Link>
            </div>
          </div>
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b-4 border-[var(--comic-black)] text-left">
                <th className="py-2 px-2 border-r border-[#ccc]">#</th>
                {taskColumns.map((column) => {
                  const editorHref = gradebookTaskEditorPath(column.tool, column.task_id);
                  return (
                    <th key={column.task_key} className="py-2 px-2 border-r border-[#ccc]">
                      <div>
                        <Link
                          href={GRADEBOOK_TOOL_PATHS[column.tool]}
                          className="text-inherit no-underline hover:no-underline"
                        >
                          {GRADEBOOK_TOOL_LABELS[column.tool]}
                        </Link>
                      </div>
                      <div className="font-normal">
                        {editorHref ? (
                          <Link
                            href={editorHref}
                            className="text-inherit no-underline hover:no-underline"
                          >
                            {column.task_title}
                          </Link>
                        ) : (
                          column.task_title
                        )}
                      </div>
                    </th>
                  );
                })}
                <th className="py-2 px-2">Total</th>
              </tr>
            </thead>
            <tbody>
              {allGradedTaskSeats.map((seat, seatIndex) => (
                <tr
                  key={`summary-${seat.student_number}`}
                  className={[
                    seatIndex % 2 === 0 ? 'bg-[#e1e1e1]' : undefined,
                    seatIndex < allGradedTaskSeats.length - 1 ? 'border-b border-[#ccc]' : undefined,
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined}
                >
                  <td className="py-2 px-2 font-bold border-r border-[#ccc]">
                    {seat.student_number}
                  </td>
                  {taskColumns.map((column) => {
                    const entry = seat.entries_by_task[column.task_key];
                    if (!entry) {
                      return (
                        <td
                          key={`${seat.student_number}-${column.task_key}`}
                          className="py-2 px-2 border-r border-[#ccc]"
                        >
                          —
                        </td>
                      );
                    }
                    return (
                      <td
                        key={`${seat.student_number}-${column.task_key}`}
                        className="py-2 px-2 border-r border-[#ccc]"
                      >
                        {column.tool === 'listen_and_answer' &&
                        entry.test_correct != null &&
                        entry.test_total != null ? (
                          <div>
                            <div>{formatTestScore(entry.test_correct, entry.test_total)}</div>
                            <div className="text-xs">
                              Grade pts {entry.points}/{entry.max_points}
                            </div>
                          </div>
                        ) : (
                          `${entry.points}/${entry.max_points}`
                        )}
                      </td>
                    );
                  })}
                  <td className="py-2 px-2 font-bold">
                    {seat.total_possible > 0 ? (
                      <span
                        className={runningTotalHighlightClass(
                          seat.total_earned,
                          seat.total_possible
                        )}
                      >
                        {seat.total_earned}/{seat.total_possible}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ComicCard>
      ) : null}
    </div>
  );
}
