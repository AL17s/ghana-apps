import { computeAttendanceSummary, computeTermAverage } from '../domain/schoolLedger';
import { AttendanceRecord, StudentRecord, TermResultRecord } from '../types';

export interface SchoolSummaryAiService {
  readonly isAiEnabled: boolean;
  draftAnnouncement(topic: string, schoolName: string, termLabel: string): Promise<string>;
  summariseStudentTrend(
    student: StudentRecord,
    results: TermResultRecord[],
    attendance: AttendanceRecord[]
  ): Promise<string>;
}

const aiEnabled = import.meta.env.VITE_ENABLE_AI === 'true';

/**
 * Spark Free-Plan Safe SchoolLink AI Interface:
 * AI is OFF by default (`VITE_ENABLE_AI=false`), holds zero Gemini API keys,
 * and NEVER alters student marks or independently grades students.
 */
export const schoolSummaryAiService: SchoolSummaryAiService = {
  isAiEnabled: aiEnabled,
  async draftAnnouncement(topic, schoolName, termLabel) {
    const cleanTopic = topic.trim() || 'Term Mid-Assessment Reminder';
    const prefix = aiEnabled
      ? '[Mock AI Drafter Preview — Server-Held Gemini Key Needed in Production]'
      : '[Deterministic Template Drafter]';
    return `${prefix} Dear Parents and Guardians of ${schoolName} (${termLabel}): Please note upcoming updates regarding "${cleanTopic}". Kindly confirm your ward's attendance and assignment schedule via SchoolLink GH.`;
  },
  async summariseStudentTrend(student, results, attendance) {
    const avg = computeTermAverage(results, student.id);
    const att = computeAttendanceSummary(attendance, student.id);
    const prefix = aiEnabled
      ? '[Mock Grounded Trend Summary — Read-Only Over Teacher Marks]'
      : '[Deterministic Academic & Attendance Summary]';
    if (avg === null) {
      return `${prefix} ${student.fullName}: Attendance ${att.ratePercent}% (${att.presentOrLateDays}/${att.totalDays} days). No term scores recorded yet.`;
    }
    return `${prefix} ${student.fullName}: Mean score ${avg}% across ${
      results.filter((r) => r.studentId === student.id).length
    } subject(s); attendance ${att.ratePercent}%. Note: AI never modifies recorded scores.`;
  }
};
