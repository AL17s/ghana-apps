import { isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';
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

export const schoolSummaryAiService: SchoolSummaryAiService = {
  isAiEnabled: aiEnabled,
  async draftAnnouncement(topic, schoolName, termLabel) {
    const cleanTopic = topic.trim() || 'Term Mid-Assessment Reminder';
    if (aiEnabled && isGeminiProxyConfigured()) {
      const proxyRes = await requestGeminiProxy({
        appId: '14-schoollink-gh',
        task: 'draft_announcement',
        prompt: `Draft a brief polite Ghanaian school notice for ${schoolName} (${termLabel}) on topic: ${cleanTopic}`,
        groundedData: { schoolName, termLabel, topic: cleanTopic },
      });
      if (proxyRes) return proxyRes.text;
    }
    const prefix = aiEnabled
      ? '[Mock AI Drafter Preview — Set VITE_GEMINI_PROXY_URL for Cloud Run Gemini]'
      : '[Deterministic Template Drafter]';
    return `${prefix} Dear Parents and Guardians of ${schoolName} (${termLabel}): Please note upcoming updates regarding "${cleanTopic}". Kindly confirm your ward's attendance and assignment schedule via SchoolLink GH.`;
  },
  async summariseStudentTrend(student, results, attendance) {
    const avg = computeTermAverage(results, student.id);
    const att = computeAttendanceSummary(attendance, student.id);
    const subjectCount = results.filter((r) => r.studentId === student.id).length;

    if (aiEnabled && isGeminiProxyConfigured() && avg !== null) {
      const proxyRes = await requestGeminiProxy({
        appId: '14-schoollink-gh',
        task: 'summarise_student_trend',
        prompt: `Write a neutral 2-sentence parent trend note for ${student.fullName} without altering any scores.`,
        groundedData: { meanScorePercent: avg, subjectCount, attendancePercent: att.ratePercent },
      });
      if (proxyRes) return `${proxyRes.text} (${proxyRes.disclaimer})`;
    }

    const prefix = aiEnabled
      ? '[Mock Grounded Trend Summary — Read-Only Over Teacher Marks]'
      : '[Deterministic Academic & Attendance Summary]';
    if (avg === null) {
      return `${prefix} ${student.fullName}: Attendance ${att.ratePercent}% (${att.presentOrLateDays}/${att.totalDays} days). No term scores recorded yet.`;
    }
    return `${prefix} ${student.fullName}: Mean score ${avg}% across ${subjectCount} subject(s); attendance ${att.ratePercent}%. Note: AI never modifies recorded scores.`;
  },
};
