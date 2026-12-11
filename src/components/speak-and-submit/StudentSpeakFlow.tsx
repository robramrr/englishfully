'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHand, faMicrophone } from '@fortawesome/free-solid-svg-icons';
import ComicButton from '../ComicButton';
import ComicCard from '../ComicCard';
import ComicText from '../ComicText';
import ComicTitle from '../ComicTitle';
import ComicAudioPlayer from '../ComicAudioPlayer';
import PromptFocusLine from './PromptFocusLine';
import SpeakLanguageSwitch from './SpeakLanguageSwitch';
import { localizeStudentError, speakStudentCopy, type SpeakStudentLanguage } from './studentCopy';
import { collectTranslatableTexts } from '@/lib/speak-and-submit/student-text';
import type { ItemTaskType, PublicTask } from '@/lib/speak-and-submit/types';
import {
  STUDENT_LETTER_OPTIONS,
  buildStudentRecordingItems,
  getDefaultEntryConfig,
  getPromptSectionsNeedingChoice,
  isDefaultFocusLabel,
  sectionChoosesOnePrompt,
  groupTaskItemsBySection,
  sortSpeakClassOptions,
} from '@/lib/speak-and-submit/types';

type Step = 'loading' | 'identity' | 'choose_prompt' | 'record' | 'submitting' | 'done' | 'error';

interface RecordingState {
  task_item_id: string;
  blob: Blob | null;
  audioUrl: string | null;
  duration_seconds: number;
  uploadedUrl: string | null;
}

interface StudentSpeakFlowProps {
  taskId: string;
}

interface PromptOptionDisplayProps {
  content: string;
  optionLabel?: string;
  rules?: string | null;
  example?: string | null;
  focusLabel?: string | null;
  focusTags?: string[] | null;
  rulesLabel: string;
  exampleLabel: string;
  focusFallback: string;
  recordingLimit?: string;
  sourceExample?: string | null;
  className?: string;
}

function PromptOptionDisplay({
  content,
  optionLabel,
  rules,
  example,
  focusLabel,
  focusTags,
  rulesLabel,
  exampleLabel,
  focusFallback,
  recordingLimit,
  sourceExample,
  className = '',
}: PromptOptionDisplayProps) {
  return (
    <div className={`student-prompt-option space-y-2 leading-snug ${className}`}>
      <p className="student-prompt-heading flex items-baseline justify-between gap-3 text-[var(--comic-dark)]">
        <span className="student-prompt-title">{content}</span>
        {optionLabel ? (
          <span className="student-prompt-option-label shrink-0 text-[var(--comic-secondary)] whitespace-nowrap">
            {optionLabel}
          </span>
        ) : null}
      </p>
      {rules ? (
        <p className="student-prompt-rules text-[var(--comic-dark)]">
          <span className="text-[var(--comic-secondary)] font-bold">{rulesLabel} </span>
          {rules}
        </p>
      ) : null}
      {example ? (
        <p className="student-prompt-example text-[var(--comic-dark)] italic">
          <span className="text-[var(--comic-secondary)] not-italic font-bold">{exampleLabel} </span>
          {example}
        </p>
      ) : null}
      {sourceExample ? (
        <p className="student-prompt-source text-[var(--comic-dark)]">{sourceExample}</p>
      ) : null}
      <PromptFocusLine
        label={isDefaultFocusLabel(focusLabel) ? null : focusLabel}
        tags={focusTags}
        emptyLabel={focusFallback}
        className="student-prompt-focus text-[var(--comic-dark)]"
      />
      {recordingLimit ? (
        <p className="student-prompt-limit text-[var(--comic-secondary)]">{recordingLimit}</p>
      ) : null}
    </div>
  );
}

function getSupportedMimeType(): string | undefined {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function buildRecordingBlob(chunks: Blob[], mimeType: string): Blob {
  return new Blob(chunks, { type: mimeType });
}

async function waitForRecordingBlob(
  chunks: Blob[],
  mimeType: string,
  maxAttempts = 20,
  delayMs = 100
): Promise<Blob | null> {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const blob = buildRecordingBlob(chunks, mimeType);
    if (blob.size > 0) {
      return blob;
    }
    await new Promise((resolve) => window.setTimeout(resolve, delayMs));
  }
  return null;
}

async function uploadRecording(
  taskId: string,
  blob: Blob,
  meta: {
    studentName: string;
    studentNumber: string;
    classNumber: string;
    itemIndex: number;
  }
): Promise<string> {
  if (blob.size === 0) {
    throw new Error('Recording is empty. Please re-record this item.');
  }

  const extension = blob.type.includes('mp4')
    ? 'mp4'
    : blob.type.includes('mpeg')
      ? 'mp3'
      : blob.type.includes('ogg')
        ? 'ogg'
        : 'webm';

  const formData = new FormData();
  formData.append('file', blob, `recording.${extension}`);
  formData.append('student_name', meta.studentName);
  formData.append('student_number', meta.studentNumber);
  formData.append('class_number', meta.classNumber);
  formData.append('item_index', String(meta.itemIndex));

  const response = await fetch(`/api/speak/${taskId}/upload`, {
    method: 'POST',
    body: formData,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Audio upload failed');
  }

  return data.url as string;
}

export default function StudentSpeakFlow({ taskId }: StudentSpeakFlowProps) {
  const [step, setStep] = useState<Step>('loading');
  const [task, setTask] = useState<PublicTask | null>(null);
  const [error, setError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [studentLetter, setStudentLetter] = useState('');
  const [classNumber, setClassNumber] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [manualClassNumber, setManualClassNumber] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [recordings, setRecordings] = useState<RecordingState[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micDenied, setMicDenied] = useState(false);
  const [checkingIdentity, setCheckingIdentity] = useState(false);
  const [promptSelections, setPromptSelections] = useState<Record<number, string>>({});
  const [choosePromptSection, setChoosePromptSection] = useState<number | null>(null);
  const [language, setLanguage] = useState<SpeakStudentLanguage>('en');
  const [thaiMap, setThaiMap] = useState<Record<string, string>>({});
  const copy = speakStudentCopy(language);

  const activeItems = useMemo(
    () => buildStudentRecordingItems(task?.items ?? [], promptSelections),
    [task, promptSelections]
  );
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingSessionRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const currentIndexRef = useRef(0);

  const currentItem = activeItems[currentIndex];
  const totalItems = activeItems.length;
  const nextUnchosenPromptSection = useMemo(
    () => (task ? getPromptSectionsNeedingChoice(task.items).find((s) => !promptSelections[s]) ?? null : null),
    [task, promptSelections]
  );
  const choosePromptOptions = useMemo(() => {
    if (!task || choosePromptSection === null) return [];
    return task.items.filter(
      (item) => item.item_type === 'prompt' && item.section_index === choosePromptSection
    );
  }, [task, choosePromptSection]);
  const entryConfig = task?.entry_config ?? getDefaultEntryConfig();
  const sortedClasses = useMemo(
    () => sortSpeakClassOptions(entryConfig.classes),
    [entryConfig.classes]
  );
  const usesClassDropdown = sortedClasses.length > 0;
  const usesStudentLetter = entryConfig.student_letter_enabled;
  const selectedClass = useMemo(
    () => sortedClasses.find((item) => item.id === selectedClassId) ?? null,
    [sortedClasses, selectedClassId]
  );
  const maxStudentNumber = selectedClass?.max_student_number ?? 35;
  const studentNumberOptions = useMemo(
    () => Array.from({ length: maxStudentNumber }, (_, index) => String(index + 1)),
    [maxStudentNumber]
  );
  const itemLimit = Number(currentItem?.max_recording_seconds);
  const taskLimit = Number(task?.max_recording_seconds);
  const maxRecordingSeconds =
    Number.isFinite(itemLimit) && itemLimit > 0
      ? itemLimit
      : Number.isFinite(taskLimit) && taskLimit > 0
        ? taskLimit
        : 25;
  const previousItem = currentIndex > 0 ? activeItems[currentIndex - 1] : null;
  const currentItemType: ItemTaskType =
    currentItem?.item_type ??
    (task?.task_type === 'mixed' ? 'single_sentence' : (task?.task_type as ItemTaskType)) ??
    'single_sentence';
  const showSectionHeader =
    currentIndex === 0 || currentItem?.section_index !== previousItem?.section_index;
  const sectionCount = useMemo(
    () => new Set(task?.items.map((item) => item.section_index) ?? []).size,
    [task]
  );
  const canChangePromptChoice = useMemo(() => {
    if (!task || !currentItem || currentItem.item_type !== 'prompt') return false;
    const sectionItems = task.items.filter(
      (item) => item.item_type === 'prompt' && item.section_index === currentItem.section_index
    );
    return sectionChoosesOnePrompt(sectionItems);
  }, [task, currentItem]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    const saved = window.sessionStorage.getItem('speak-student-lang');
    if (saved === 'en' || saved === 'th') setLanguage(saved);
  }, []);

  function changeLanguage(next: SpeakStudentLanguage) {
    setLanguage(next);
    window.sessionStorage.setItem('speak-student-lang', next);
  }

  useEffect(() => {
    if (language !== 'th' || !task) return undefined;
    let cancelled = false;
    const needed = collectTranslatableTexts(task);
    let cached: Record<string, string> = {};
    try {
      const raw = window.sessionStorage.getItem('speak-student-th');
      const parsed = raw ? (JSON.parse(raw) as unknown) : null;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        cached = parsed as Record<string, string>;
      }
    } catch {
      cached = {};
    }
    const known: Record<string, string> = {};
    for (const text of needed) {
      if (typeof cached[text] === 'string' && cached[text]) known[text] = cached[text];
    }
    if (Object.keys(known).length > 0) {
      setThaiMap((current) => ({ ...current, ...known }));
    }
    const missing = needed.filter((text) => !known[text]);
    if (missing.length === 0) {
      return () => {
        cancelled = true;
      };
    }

    fetch(`/api/speak/${taskId}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: missing }),
    })
      .then((response) => response.json())
      .then((data) => {
        if (cancelled || !data?.translations || typeof data.translations !== 'object') return;
        const incoming: Record<string, string> = {};
        for (const [key, value] of Object.entries(data.translations as Record<string, unknown>)) {
          if (typeof value === 'string' && value.trim()) incoming[key] = value.trim();
        }
        if (Object.keys(incoming).length === 0) return;
        setThaiMap((current) => ({ ...current, ...incoming }));
        try {
          window.sessionStorage.setItem(
            'speak-student-th',
            JSON.stringify({ ...cached, ...incoming })
          );
        } catch {
          // The page still shows the translation for this visit.
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [language, task, taskId]);

  function shown(text: string | null | undefined): string {
    const value = text ?? '';
    if (language !== 'th') return value;
    const translated = thaiMap[value.trim()];
    return translated || value;
  }

  function shownTags(tags: string[] | null | undefined): string[] {
    return (tags ?? []).map((tag) => shown(tag));
  }

  useEffect(() => {
    fetch(`/api/speak/${taskId}`, { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => {
        if (!data.task) {
          setError(speakStudentCopy(
            window.sessionStorage.getItem('speak-student-lang') === 'th' ? 'th' : 'en'
          ).taskMissing);
          setStep('error');
          return;
        }
        setTask({
          ...data.task,
          entry_config: data.task.entry_config ?? getDefaultEntryConfig(),
          items: data.items,
        });
        setStep('identity');
      })
      .catch(() => {
        setError(speakStudentCopy(
          window.sessionStorage.getItem('speak-student-lang') === 'th' ? 'th' : 'en'
        ).taskLoadFailed);
        setStep('error');
      });
  }, [taskId]);

  useEffect(() => {
    if (studentNumber && Number.parseInt(studentNumber, 10) > maxStudentNumber) {
      setStudentNumber('');
    }
  }, [maxStudentNumber, studentNumber]);

  function formatStudentNumber(number: string, letter: string): string {
    if (usesStudentLetter && letter) {
      return `${number}${letter}`;
    }
    return number;
  }

  function beginRecording(
    items: PublicTask['items'],
    selections: Record<number, string>,
    preserveRecordings?: RecordingState[]
  ) {
    const queue = buildStudentRecordingItems(items, selections);
    setRecordings(
      queue.map((item) => {
        const existing = preserveRecordings?.find((recording) => recording.task_item_id === item.id);
        return (
          existing ?? {
            task_item_id: item.id,
            blob: null,
            audioUrl: null,
            duration_seconds: 0,
            uploadedUrl: null,
          }
        );
      })
    );
    setStep('record');
  }

  function handleSelectPrompt(itemId: string) {
    if (!task || choosePromptSection === null) return;

    const newSelections = { ...promptSelections, [choosePromptSection]: itemId };
    setPromptSelections(newSelections);
    setChoosePromptSection(null);
    setError('');

    const queue = buildStudentRecordingItems(task.items, newSelections);
    beginRecording(task.items, newSelections, recordings);
    const newIndex = queue.findIndex((item) => item.id === itemId);
    setCurrentIndex(newIndex >= 0 ? newIndex : queue.length - 1);
    setElapsedSeconds(0);
  }

  function handleChangePrompt() {
    if (!task || !currentItem || currentItem.item_type !== 'prompt') return;

    const sectionIndex = currentItem.section_index;
    const sectionItems = task.items.filter(
      (item) => item.item_type === 'prompt' && item.section_index === sectionIndex
    );
    if (!sectionChoosesOnePrompt(sectionItems)) return;

    recordingSessionRef.current += 1;
    releaseMicStream();
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    clearRecordingTimer();
    setIsRecording(false);
    setError('');
    setElapsedSeconds(0);

    const newSelections = { ...promptSelections };
    delete newSelections[sectionIndex];
    setPromptSelections(newSelections);
    setChoosePromptSection(sectionIndex);
    setStep('choose_prompt');
  }

  async function handleContinueIdentity() {
    const resolvedClass = usesClassDropdown
      ? selectedClass?.label ?? ''
      : manualClassNumber.trim();

    if (entryConfig.name_mode === 'first_last') {
      if (!firstName.trim() || !lastName.trim()) {
        setError(copy.needNames);
        return;
      }
    }

    if (!studentNumber) {
      setError(copy.needNumber);
      return;
    }

    if (usesStudentLetter && !studentLetter) {
      setError(copy.needLetter);
      return;
    }

    if (!resolvedClass) {
      setError(usesClassDropdown ? copy.needClassSelect : copy.needClassType);
      return;
    }

    const formattedNumber = formatStudentNumber(studentNumber, studentLetter);
    const resolvedName =
      entryConfig.name_mode === 'first_last'
        ? `${firstName.trim()} ${lastName.trim()}`.trim()
        : formattedNumber;

    setCheckingIdentity(true);
    setError('');

    try {
      const response = await fetch(`/api/speak/${taskId}/check-submission`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_number: formattedNumber,
          class_number: resolvedClass,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(localizeStudentError(data.error || copy.verifyFailed, language));
        return;
      }
      if (data.alreadySubmitted) {
        setError(copy.alreadySubmitted);
        return;
      }
    } catch {
      setError(copy.verifyRetry);
      return;
    } finally {
      setCheckingIdentity(false);
    }

    setStudentName(resolvedName);
    setClassNumber(resolvedClass);
    setStudentNumber(formattedNumber);
    setPromptSelections({});
    setCurrentIndex(0);

    const items = task?.items ?? [];
    const initialQueue = buildStudentRecordingItems(items, {});
    const firstPromptSection = getPromptSectionsNeedingChoice(items)[0] ?? null;

    if (initialQueue.length === 0 && firstPromptSection !== null) {
      setChoosePromptSection(firstPromptSection);
      setStep('choose_prompt');
      return;
    }

    beginRecording(items, {});
  }

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      if (timerRef.current) window.clearInterval(timerRef.current);
      recordings.forEach((recording) => {
        if (recording.audioUrl) URL.revokeObjectURL(recording.audioUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const releaseMicStream = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  }, []);

  const acquireFreshMicStream = useCallback(async () => {
    releaseMicStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;
      setMicDenied(false);
      return stream;
    } catch {
      setMicDenied(true);
      throw new Error('Microphone access is required to complete this homework.');
    }
  }, [releaseMicStream]);

  const clearRecordingTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  async function startRecording() {
    setError('');

    if (mediaRecorderRef.current?.state === 'recording') {
      return;
    }

    const sessionId = recordingSessionRef.current + 1;
    recordingSessionRef.current = sessionId;
    const recordingIndex = currentIndexRef.current;

    try {
      const stream = await acquireFreshMicStream();
      const mimeType = getSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      const chunks: Blob[] = [];
      const resolvedMimeType = mimeType || recorder.mimeType || 'audio/webm';

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = () => {
        void (async () => {
          clearRecordingTimer();
          setIsRecording(false);
          mediaRecorderRef.current = null;

          if (sessionId !== recordingSessionRef.current) {
            releaseMicStream();
            return;
          }

          const blob = await waitForRecordingBlob(chunks, resolvedMimeType);

          if (sessionId !== recordingSessionRef.current) {
            releaseMicStream();
            return;
          }

          releaseMicStream();

          if (!blob) {
            setError(copy.recordingFailed);
            return;
          }

          const duration = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
          const previewUrl = URL.createObjectURL(blob);

          setRecordings((current) =>
            current.map((recording, index) =>
              index === recordingIndex
                ? {
                    ...recording,
                    blob,
                    audioUrl: previewUrl,
                    duration_seconds: duration,
                    uploadedUrl: null,
                  }
                : recording
            )
          );
          setElapsedSeconds(duration);
        })();
      };

      mediaRecorderRef.current = recorder;
      startTimeRef.current = Date.now();

      try {
        recorder.start(250);
      } catch {
        recorder.start();
      }

      setIsRecording(true);
      setElapsedSeconds(0);
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSeconds(elapsed);
        if (elapsed >= maxRecordingSeconds) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      releaseMicStream();
      setError(
        localizeStudentError(
          err instanceof Error ? err.message : 'Could not start recording.',
          language
        )
      );
    }
  }

  function stopRecording() {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== 'recording') return;

    const elapsed = Date.now() - startTimeRef.current;
    if (elapsed < 400) {
      setError(copy.recordLonger);
      return;
    }

    recorder.stop();
  }

  function reRecord() {
    recordingSessionRef.current += 1;
    releaseMicStream();
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    clearRecordingTimer();
    setIsRecording(false);

    const existing = recordings[currentIndex];
    if (existing?.audioUrl) URL.revokeObjectURL(existing.audioUrl);
    setRecordings((current) =>
      current.map((recording, index) =>
        index === currentIndex
          ? {
              ...recording,
              blob: null,
              audioUrl: null,
              duration_seconds: 0,
              uploadedUrl: null,
            }
          : recording
      )
    );
    setElapsedSeconds(0);
    setError('');
  }

  function goNext() {
    const currentRecording = recordings[currentIndex];
    if (!currentRecording?.blob || currentRecording.blob.size === 0) {
      setError(copy.recordFirst);
      return;
    }

    recordingSessionRef.current += 1;
    releaseMicStream();
    mediaRecorderRef.current = null;
    clearRecordingTimer();
    setIsRecording(false);
    setError('');

    if (currentIndex < totalItems - 1) {
      setCurrentIndex((value) => value + 1);
      setElapsedSeconds(0);
      return;
    }

    if (task && nextUnchosenPromptSection !== null) {
      setChoosePromptSection(nextUnchosenPromptSection);
      setStep('choose_prompt');
    }
  }

  async function submitAll() {
    if (recordings.some((recording) => !recording.blob || recording.blob.size === 0)) {
      setError(copy.recordAll);
      return;
    }

    setStep('submitting');
    setError('');

    try {
      const uploaded = await Promise.all(
        recordings.map(async (recording, index) => {
          if (recording.uploadedUrl) {
            return recording;
          }
          const uploadedUrl = await uploadRecording(taskId, recording.blob as Blob, {
            studentName: studentName.trim(),
            studentNumber: studentNumber.trim(),
            classNumber: classNumber.trim(),
            itemIndex: index,
          });
          return { ...recording, uploadedUrl };
        })
      );

      const response = await fetch(`/api/speak/${taskId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_name: studentName.trim(),
          student_number: studentNumber.trim(),
          class_number: classNumber.trim(),
          recordings: uploaded.map((recording) => ({
            task_item_id: recording.task_item_id,
            audio_url: recording.uploadedUrl,
            duration_seconds: recording.duration_seconds,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Submission failed');
      }
      releaseMicStream();
      setStep('done');
    } catch (err) {
      setStep('record');
      setError(
        localizeStudentError(err instanceof Error ? err.message : copy.submitFailed, language)
      );
    }
  }

  function taskTypeLabel(type: ItemTaskType): string {
    if (type === 'single_sentence') return copy.sayThisSentence;
    if (type === 'sentence_set') return copy.sayEachSentence;
    if (type === 'vocab_list') return copy.sayEachWord;
    return copy.recordYourAnswer;
  }

  if (step === 'loading') {
    return (
      <div className={`speak-page min-h-screen flex items-center justify-center px-4 ${language === 'th' ? 'speak-lang-th' : ''}`}>
        <ComicText className="text-[var(--comic-dark)] font-bold text-xl">{copy.loading}</ComicText>
      </div>
    );
  }

  if (step === 'error' || !task) {
    return (
      <div className={`speak-page min-h-screen flex items-center justify-center px-4 ${language === 'th' ? 'speak-lang-th' : ''}`}>
        <ComicCard className="max-w-lg w-full text-center">
          <ComicTitle level={2} className="mb-4 text-[var(--comic-danger)]">
            {copy.taskUnavailable}
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold">{error}</ComicText>
        </ComicCard>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className={`speak-page min-h-screen flex items-center justify-center px-4 py-10 ${language === 'th' ? 'speak-lang-th' : ''}`}>
        <ComicCard className="max-w-lg w-full text-center">
          <ComicTitle level={2} className="mb-4 text-[var(--comic-success)]">
            ✅ {copy.allDone}
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold text-lg">
            {copy.submitted(totalItems, shown(task.title))}
          </ComicText>
        </ComicCard>
      </div>
    );
  }

  return (
    <div className={`speak-page min-h-screen bg-[var(--comic-light)] px-3 py-5 sm:px-4 sm:py-6 ${language === 'th' ? 'speak-lang-th' : ''}`}>
      <style jsx global>{`
        .speak-page .student-prompt-option {
          line-height: 1.45;
        }
        .speak-page .student-prompt-heading {
          padding-bottom: 2px;
        }
        .speak-page .student-prompt-title,
        .speak-page .student-prompt-option-label {
          font-size: 1.3rem;
          font-weight: 700;
          line-height: 1.35;
        }
        .speak-page .student-prompt-rules,
        .speak-page .student-prompt-example,
        .speak-page .student-prompt-focus,
        .speak-page .student-spoken-meaning {
          font-size: 1.125rem;
          font-weight: 500;
          line-height: 1.5;
        }
        .speak-page .student-prompt-source {
          font-size: 1rem;
          font-style: italic;
          font-weight: 500;
          line-height: 1.45;
          opacity: 0.8;
        }
        .speak-page .student-prompt-limit {
          font-size: 1.05rem;
          font-weight: 600;
          line-height: 1.4;
        }
        .speak-page .student-prompt-focus .rounded-full {
          font-size: 0.95rem;
        }
        .speak-page .student-choose-prompt {
          font-size: 1.2rem;
          font-weight: 700;
          line-height: 1.35;
        }
        .speak-page .speak-record-meta {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 0.85rem;
          margin-top: 0.5rem;
          font-size: 1.05rem;
          font-weight: 600;
          line-height: 1.3;
          color: var(--comic-dark);
        }
        .speak-page .speak-meta-line {
          font-size: 1.05rem;
          font-weight: 600;
          line-height: 1.35;
        }
        .speak-page .speak-task-meta {
          font-weight: 600;
          line-height: 1.35;
          font-size: 1.125rem;
        }
        .speak-page .speak-lang-row {
          display: flex;
          justify-content: flex-end;
          margin-top: 0.35rem;
        }
      `}</style>
      <div className="max-w-xl mx-auto">
        <div className="space-y-6">
        <div className="text-center">
          <h2
            className={`comic-title speak-tool-title mb-2 text-[var(--comic-secondary)] ${
              language === 'th' ? 'speak-tool-title-th' : ''
            }`}
          >
            <FontAwesomeIcon
              icon={faMicrophone}
              aria-hidden
              className="h-[0.85em] w-[0.85em] shrink-0"
            />
            <span>{copy.toolTitle}</span>
          </h2>
          <p className="speak-task-meta text-center text-[var(--comic-dark)]">
            {shown(task.title)}
            {task.teacher_name ? ` · ${task.teacher_name}` : ''}
            {` · ${copy.classLabel} ${task.class_name}`}
          </p>
          {(() => {
            const instructions =
              (step === 'record' || step === 'submitting') && currentItemType === 'prompt'
                ? currentItem?.prompt_instructions?.trim()
                : step === 'choose_prompt'
                  ? choosePromptOptions[0]?.prompt_instructions?.trim()
                  : '';
            if (!instructions) return null;
            return (
              <p className="student-prompt-rules mx-auto mt-3 max-w-md text-center text-[var(--comic-dark)]">
                <span className="font-bold text-[var(--comic-secondary)]">{copy.instructions} </span>
                {shown(instructions)}
              </p>
            );
          })()}
        </div>

        {step === 'identity' ? (
          <ComicCard>
            <ComicTitle level={6} className="speak-identity-title mb-4 text-[var(--comic-primary)] text-center">
              <span className="inline-flex items-center justify-center gap-2">
                <FontAwesomeIcon icon={faHand} aria-hidden className="h-[0.85em] w-[0.85em]" />
                {copy.whoAreYou}
              </span>
            </ComicTitle>
            <div className="space-y-4">
              {entryConfig.name_mode === 'first_last' ? (
                <>
                  <input
                    className="w-full comic-input text-lg py-4"
                    placeholder={copy.firstName}
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    autoComplete="given-name"
                    required
                  />
                  <input
                    className="w-full comic-input text-lg py-4"
                    placeholder={copy.lastName}
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    autoComplete="family-name"
                    required
                  />
                </>
              ) : null}

              {usesClassDropdown ? (
                <select
                  className="w-full comic-input text-lg py-4"
                  value={selectedClassId}
                  onChange={(event) => setSelectedClassId(event.target.value)}
                  required
                >
                  <option value="">{copy.selectClass}</option>
                  {sortedClasses.map((classOption) => (
                    <option key={classOption.id} value={classOption.id}>
                      {classOption.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="w-full comic-input text-lg py-4"
                  placeholder={copy.classPlaceholder}
                  value={manualClassNumber}
                  onChange={(event) => setManualClassNumber(event.target.value)}
                  required
                />
              )}

              <div className={`grid gap-3 ${usesStudentLetter ? 'grid-cols-2' : 'grid-cols-1'}`}>
                <select
                  className="w-full comic-input text-lg py-4"
                  value={studentNumber}
                  onChange={(event) => setStudentNumber(event.target.value)}
                  required
                >
                  <option value="">{copy.studentNumber}</option>
                  {studentNumberOptions.map((number) => (
                    <option key={number} value={number}>
                      {number}
                    </option>
                  ))}
                </select>

                {usesStudentLetter ? (
                  <select
                    className="w-full comic-input text-lg py-4"
                    value={studentLetter}
                    onChange={(event) => setStudentLetter(event.target.value.toUpperCase())}
                    required
                  >
                    <option value="">{copy.studentId}</option>
                    {STUDENT_LETTER_OPTIONS.map((letter) => (
                      <option key={letter} value={letter}>
                        {letter}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>

              <ComicButton
                variant="primary"
                size="lg"
                className="w-full"
                onClick={handleContinueIdentity}
                disabled={checkingIdentity}
              >
                {checkingIdentity ? copy.checking : copy.continue}
              </ComicButton>
            </div>
            <p className="mt-4 text-center text-xs font-normal leading-snug text-[var(--comic-dark)] opacity-60">
              {copy.recordingsNote}
            </p>
          </ComicCard>
        ) : null}

        {step === 'record' || step === 'submitting' ? (
          <ComicCard>
            {showSectionHeader ? (
              <>
                {sectionCount > 1 ? (
                  <p className="speak-meta-line mb-1 text-[var(--comic-secondary)]">
                    {copy.part((currentItem?.section_index ?? 0) + 1, sectionCount)}
                  </p>
                ) : null}
                {currentItemType !== 'prompt' ? (
                  <p className="speak-meta-line mb-2 text-[var(--comic-dark)]">
                    {taskTypeLabel(currentItemType)}
                  </p>
                ) : null}
              </>
            ) : null}

            {canChangePromptChoice ? (
              <ComicButton
                variant="accent"
                size="sm"
                className="mb-4"
                disabled={step === 'submitting' || isRecording}
                onClick={handleChangePrompt}
              >
                {copy.goBack}
              </ComicButton>
            ) : null}

            <div className="mb-6">
              {currentItemType === 'prompt' ? (
                <PromptOptionDisplay
                  content={shown(currentItem?.content)}
                  rules={shown(currentItem?.prompt_rules)}
                  example={shown(currentItem?.prompt_example)}
                  sourceExample={
                    language === 'th' &&
                    currentItem?.prompt_example &&
                    shown(currentItem.prompt_example).trim() !== currentItem.prompt_example.trim()
                      ? currentItem.prompt_example
                      : null
                  }
                  focusLabel={
                    isDefaultFocusLabel(currentItem?.prompt_focus_label)
                      ? null
                      : shown(currentItem?.prompt_focus_label)
                  }
                  focusTags={shownTags(currentItem?.prompt_focus_tags)}
                  rulesLabel={copy.rules}
                  exampleLabel={copy.example}
                  focusFallback={copy.rememberToUse}
                />
              ) : (
                <>
                  <ComicText className="text-[var(--comic-dark)] font-bold text-xl leading-relaxed">
                    {currentItem?.content}
                  </ComicText>
                  {language === 'th' &&
                  currentItem?.content &&
                  shown(currentItem.content).trim() !== currentItem.content.trim() ? (
                    <p className="student-spoken-meaning mt-1 text-[var(--comic-dark)]">
                      {shown(currentItem.content)}
                    </p>
                  ) : null}
                </>
              )}
            </div>

            {micDenied ? (
              <ComicText className="text-[var(--comic-danger)] font-bold mb-4">
                {copy.micDenied}
              </ComicText>
            ) : null}

            <div className="flex flex-col gap-4">
              {!isRecording && !recordings[currentIndex]?.audioUrl ? (
                <div>
                  <ComicButton variant="danger" size="lg" className="w-full" onClick={startRecording}>
                    {copy.startRecording}
                  </ComicButton>
                  <p className="speak-record-meta">
                    <span>{copy.maxRecording(maxRecordingSeconds)}</span>
                    {totalItems > 1 ? (
                      <span>
                        {currentIndex + 1}/{totalItems}
                      </span>
                    ) : null}
                  </p>
                </div>
              ) : null}

              {isRecording ? (
                <>
                  <ComicText className="text-center text-[var(--comic-danger)] font-bold text-xl animate-pulse">
                    {copy.recording(elapsedSeconds, maxRecordingSeconds)}
                  </ComicText>
                  <ComicButton variant="secondary" size="lg" className="w-full" onClick={stopRecording}>
                    {copy.stopRecording}
                  </ComicButton>
                </>
              ) : null}

              {recordings[currentIndex]?.audioUrl && recordings[currentIndex]?.blob?.size ? (
                <>
                  <ComicAudioPlayer
                    key={recordings[currentIndex].audioUrl ?? undefined}
                    src={recordings[currentIndex].audioUrl ?? ''}
                    className="mb-2"
                  />
                  <div className="speak-action-row">
                    <ComicButton variant="warning" size="sm" onClick={reRecord}>
                      {copy.tryAgain}
                    </ComicButton>
                    {currentIndex < totalItems - 1 || nextUnchosenPromptSection !== null ? (
                      <ComicButton variant="primary" size="sm" onClick={goNext}>
                        {copy.nextItem}
                      </ComicButton>
                    ) : (
                      <ComicButton
                        variant="success"
                        size="sm"
                        disabled={step === 'submitting'}
                        onClick={submitAll}
                      >
                        {step === 'submitting' ? copy.submitting : copy.submit}
                      </ComicButton>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </ComicCard>
        ) : null}

        {step === 'choose_prompt' ? (
          <ComicCard>
            <ComicTitle level={4} className="mb-1 text-[var(--comic-primary)] text-center">
              <span className="inline-flex items-center justify-center gap-2">
                <FontAwesomeIcon icon={faMicrophone} aria-hidden className="h-[0.85em] w-[0.85em]" />
                {copy.speakingTask}
              </span>
            </ComicTitle>
            <p className="student-choose-prompt text-[var(--comic-secondary)] text-center mb-4 mt-2">
              {copy.chooseOnePrompt}
            </p>
            <div className="space-y-3">
              {choosePromptOptions.map((option, index) => (
                <div
                  key={option.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectPrompt(option.id)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    handleSelectPrompt(option.id);
                  }}
                  className="w-full cursor-pointer text-left comic-border bg-white rounded-lg px-3 py-2.5 hover:bg-[var(--comic-light)] transition-colors"
                >
                  <PromptOptionDisplay
                    content={shown(option.content)}
                    optionLabel={copy.option(index + 1)}
                    rules={shown(option.prompt_rules)}
                    example={shown(option.prompt_example)}
                    sourceExample={
                      language === 'th' &&
                      option.prompt_example &&
                      shown(option.prompt_example).trim() !== option.prompt_example.trim()
                        ? option.prompt_example
                        : null
                    }
                    focusLabel={
                      isDefaultFocusLabel(option.prompt_focus_label)
                        ? null
                        : shown(option.prompt_focus_label)
                    }
                    focusTags={shownTags(option.prompt_focus_tags)}
                    rulesLabel={copy.rules}
                    exampleLabel={copy.example}
                    focusFallback={copy.rememberToUse}
                    recordingLimit={copy.maxRecording(
                      Number(option.max_recording_seconds) > 0
                        ? Number(option.max_recording_seconds)
                        : maxRecordingSeconds
                    )}
                  />
                </div>
              ))}
            </div>
          </ComicCard>
        ) : null}

        {error ? (
          <ComicText className="text-[var(--comic-danger)] font-bold text-center">{error}</ComicText>
        ) : null}
        </div>

        <div className="speak-lang-row">
          <SpeakLanguageSwitch
            language={language}
            onChange={changeLanguage}
            label={language === 'th' ? copy.switchToEnglish : copy.switchToThai}
          />
        </div>
      </div>
    </div>
  );
}
