export type SpeakStudentLanguage = 'en' | 'th';

export interface SpeakStudentCopy {
  toolTitle: string;
  classLabel: string;
  whoAreYou: string;
  firstName: string;
  lastName: string;
  selectClass: string;
  classPlaceholder: string;
  continue: string;
  checking: string;
  recordingsNote: string;
  part: (current: number, total: number) => string;
  item: (current: number, total: number) => string;
  goBack: string;
  rules: string;
  example: string;
  rememberToUse: string;
  micDenied: string;
  maxRecording: (seconds: number) => string;
  startRecording: string;
  recording: (elapsed: number, max: number) => string;
  stopRecording: string;
  tryAgain: string;
  nextItem: string;
  submitting: string;
  submit: string;
  speakingTask: string;
  chooseOnePrompt: string;
  option: (index: number) => string;
  sayThisSentence: string;
  sayEachSentence: string;
  sayEachWord: string;
  recordYourAnswer: string;
  switchToThai: string;
  switchToEnglish: string;
  needNames: string;
  needNumber: string;
  needLetter: string;
  needClassSelect: string;
  needClassType: string;
  alreadySubmitted: string;
  verifyFailed: string;
  verifyRetry: string;
  recordFirst: string;
  recordingFailed: string;
  recordLonger: string;
  recordAll: string;
  submitFailed: string;
  taskMissing: string;
  taskLoadFailed: string;
  loading: string;
  taskUnavailable: string;
  submitted: (count: number, title: string) => string;
  allDone: string;
}

const en: SpeakStudentCopy = {
  toolTitle: 'Speak & Submit',
  classLabel: 'Class',
  whoAreYou: 'Who are you?',
  firstName: 'First name',
  lastName: 'Last name',
  selectClass: 'Select Class',
  classPlaceholder: 'Class',
  continue: 'Continue',
  checking: 'Checking…',
  recordingsNote: 'Recordings used for class feedback',
  part: (current, total) => `Part ${current} of ${total}`,
  item: (current, total) => `Item ${current} of ${total}`,
  goBack: '← Go back',
  rules: 'Rules:',
  example: 'Example:',
  rememberToUse: 'Remember to use',
  micDenied: 'Microphone access was denied. Please allow the mic in your browser settings and refresh.',
  maxRecording: (seconds) => `Max ${seconds}s per recording`,
  startRecording: '● Start recording',
  recording: (elapsed, max) => `Recording… ${elapsed}s / ${max}s`,
  stopRecording: '■ Stop recording',
  tryAgain: 'Try again',
  nextItem: 'Next item →',
  submitting: 'Submitting…',
  submit: 'Submit',
  speakingTask: 'Speaking Task',
  chooseOnePrompt: 'Choose one prompt:',
  option: (index) => `Option ${index}`,
  sayThisSentence: 'Say this sentence',
  sayEachSentence: 'Say each sentence',
  sayEachWord: 'Say each word',
  recordYourAnswer: 'Record your answer',
  switchToThai: 'Switch to Thai',
  switchToEnglish: 'Switch to English',
  needNames: 'Please enter your first and last name.',
  needNumber: 'Please select your student number.',
  needLetter: 'Please select your student ID (A or B).',
  needClassSelect: 'Please select your class.',
  needClassType: 'Please enter your class.',
  alreadySubmitted: 'You have already submitted for this task. Each student number can only submit once.',
  verifyFailed: 'Unable to verify submission status.',
  verifyRetry: 'Unable to verify submission status. Please try again.',
  recordFirst: 'Please record this item before continuing.',
  recordingFailed: 'Recording failed — no audio was captured. Please try again.',
  recordLonger: 'Please record for at least half a second before stopping.',
  recordAll: 'Please record every item before submitting.',
  submitFailed: 'Submission failed. Please try again.',
  taskMissing: 'This speaking task could not be found.',
  taskLoadFailed: 'Unable to load this speaking task.',
  loading: 'Loading task…',
  taskUnavailable: 'Task unavailable',
  submitted: (count, title) =>
    `You submitted ${count} item${count === 1 ? '' : 's'} for ${title}.`,
  allDone: 'All done — submitted!',
};

const th: SpeakStudentCopy = {
  toolTitle: 'พูดแล้วส่ง',
  classLabel: 'ห้อง',
  whoAreYou: 'คุณคือใคร?',
  firstName: 'ชื่อ',
  lastName: 'นามสกุล',
  selectClass: 'เลือกห้อง',
  classPlaceholder: 'ห้อง',
  continue: 'ต่อไป',
  checking: 'กำลังตรวจสอบ…',
  recordingsNote: 'เสียงที่บันทึกใช้สำหรับให้ข้อเสนอแนะในชั้นเรียน',
  part: (current, total) => `ส่วนที่ ${current} จาก ${total}`,
  item: (current, total) => `ข้อที่ ${current} จาก ${total}`,
  goBack: '← กลับ',
  rules: 'กฎ:',
  example: 'ตัวอย่าง:',
  rememberToUse: 'อย่าลืมใช้',
  micDenied: 'เบราว์เซอร์ปิดไมโครโฟน กรุณาอนุญาตการใช้ไมค์แล้วรีเฟรชหน้านี้',
  maxRecording: (seconds) => `บันทึกได้สูงสุด ${seconds} วินาที`,
  startRecording: '● เริ่มบันทึก',
  recording: (elapsed, max) => `กำลังบันทึก… ${elapsed} วิ / ${max} วิ`,
  stopRecording: '■ หยุดบันทึก',
  tryAgain: 'ลองอีกครั้ง',
  nextItem: 'ข้อถัดไป →',
  submitting: 'กำลังส่ง…',
  submit: 'ส่ง',
  speakingTask: 'งานพูด',
  chooseOnePrompt: 'เลือกหัวข้อหนึ่งข้อ:',
  option: (index) => `ตัวเลือก ${index}`,
  sayThisSentence: 'พูดประโยคนี้',
  sayEachSentence: 'พูดทุกประโยค',
  sayEachWord: 'พูดทุกคำ',
  recordYourAnswer: 'บันทึกคำตอบของคุณ',
  switchToThai: 'เปลี่ยนเป็นภาษาไทย',
  switchToEnglish: 'เปลี่ยนเป็นภาษาอังกฤษ',
  needNames: 'กรุณากรอกชื่อและนามสกุล',
  needNumber: 'กรุณาเลือกเลขที่',
  needLetter: 'กรุณาเลือกไอดีนักเรียน (A หรือ B)',
  needClassSelect: 'กรุณาเลือกห้อง',
  needClassType: 'กรุณากรอกห้อง',
  alreadySubmitted: 'คุณส่งงานนี้แล้ว เลขที่แต่ละคนส่งได้ครั้งเดียว',
  verifyFailed: 'ตรวจสอบสถานะการส่งไม่ได้',
  verifyRetry: 'ตรวจสอบสถานะการส่งไม่ได้ กรุณาลองอีกครั้ง',
  recordFirst: 'กรุณาบันทึกข้อนี้ก่อนไปต่อ',
  recordingFailed: 'บันทึกไม่สำเร็จ ไม่มีเสียง กรุณาลองอีกครั้ง',
  recordLonger: 'กรุณาบันทึกอย่างน้อยครึ่งวินาทีก่อนหยุด',
  recordAll: 'กรุณาบันทึกทุกข้อก่อนส่ง',
  submitFailed: 'ส่งไม่สำเร็จ กรุณาลองอีกครั้ง',
  taskMissing: 'ไม่พบงานพูดนี้',
  taskLoadFailed: 'โหลดงานพูดนี้ไม่ได้',
  loading: 'กำลังโหลดงาน…',
  taskUnavailable: 'ไม่พบงาน',
  submitted: (count, title) => `คุณส่ง ${count} ข้อสำหรับ ${title} แล้ว`,
  allDone: 'เสร็จแล้ว — ส่งเรียบร้อย!',
};

export function speakStudentCopy(language: SpeakStudentLanguage): SpeakStudentCopy {
  return language === 'th' ? th : en;
}
