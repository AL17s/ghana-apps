import {
  AppShell,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  NavItem,
  PageHeader,
  StatCard,
  formatAccraDateTime,
  formatGHS,
  todayAccraDate,
  tryParseGHSToPesewas
} from '@ghana-apps/core';
import {
  Award,
  Bell,
  BookOpen,
  Building,
  Calendar,
  CheckSquare,
  ClipboardList,
  CreditCard,
  GraduationCap,
  Receipt,
  Settings,
  ShieldCheck,
  Users
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { computeAttendanceSummary, computeGesGrade, computeStudentFeeLedger } from './domain/schoolLedger';
import { SchoolSnapshot, schoolService } from './services/schoolService';
import { schoolSummaryAiService } from './services/schoolSummaryAiService';
import { AttendanceStatus, FeePaymentRecord, SchoolLinkRole } from './types';

const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;

function SchoolWorkspace() {
  const navigate = useNavigate();
  const [role, setRole] = useState<SchoolLinkRole>('school_admin');
  const [snap, setSnap] = useState<SchoolSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [termEdit, setTermEdit] = useState('2026/2027 Term 1');
  const [newClassName, setNewClassName] = useState('');
  const [newClassTeacherUid, setNewClassTeacherUid] = useState('tch-mr-mensah');

  const [attDate, setAttDate] = useState(todayAccraDate());

  const [feeStudentId, setFeeStudentId] = useState('std-kwadwo');
  const [feeLabel, setFeeLabel] = useState('ICT Practicals & Sports Levy');
  const [feeAmountGhs, setFeeAmountGhs] = useState('120');

  const [payFeeId, setPayFeeId] = useState('fee-kwadwo-t1');
  const [payAmountGhs, setPayAmountGhs] = useState('350');
  const [payMethod, setPayMethod] = useState<FeePaymentRecord['method']>('momo_receipt');
  const [payRef, setPayRef] = useState('');

  const [resStudentId, setResStudentId] = useState('std-kwadwo');
  const [resSubject, setResSubject] = useState('Social Studies');
  const [resClassScore, setResClassScore] = useState('24');
  const [resExamScore, setResExamScore] = useState('56');

  const [asgClassId, setAsgClassId] = useState('cls-jhs2a');
  const [asgSubject, setAsgSubject] = useState('Integrated Science');
  const [asgTitle, setAsgTitle] = useState('');
  const [asgInstructions, setAsgInstructions] = useState('');
  const [asgDueDate, setAsgDueDate] = useState('2026-12-15');

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [trendSummary, setTrendSummary] = useState('');
  const [confirmTermUpdate, setConfirmTermUpdate] = useState(false);

  const reload = useCallback(async (r?: SchoolLinkRole) => {
    setLoading(true);
    try {
      const data = await schoolService.loadSnapshot(r);
      setSnap(data);
      if (data.schools[0]) setTermEdit(data.schools[0].termLabel);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Unable to load SchoolLink GH.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(role);
  }, [reload, role]);

  const isSchoolAdmin = snap?.currentUser.role === 'school_admin';
  const isAdminRouteAllowed = isSchoolAdmin || snap?.currentUser.role === 'platform_admin';

  const navItems: NavItem[] = [
    { to: '/', label: 'School Setup', shortLabel: 'Setup', icon: <Building size={18} />, primaryMobile: true },
    { to: '/attendance', label: 'Attendance', shortLabel: 'Roll Call', icon: <CheckSquare size={18} />, primaryMobile: true },
    { to: '/fees', label: 'Fees & Balances', shortLabel: 'Fees', icon: <CreditCard size={18} />, primaryMobile: true },
    { to: '/results', label: 'Term Results', shortLabel: 'Results', icon: <Award size={18} />, primaryMobile: true },
    { to: '/admin', label: 'Admin Dashboard', icon: <ShieldCheck size={18} />, adminOnly: true },
    { to: '/teacher', label: 'Teacher Dashboard', icon: <BookOpen size={18} /> },
    { to: '/parent', label: 'Parent Dashboard', icon: <Users size={18} /> },
    { to: '/student', label: 'Student Dashboard', icon: <GraduationCap size={18} /> },
    { to: '/classes', label: 'Classes', icon: <ClipboardList size={18} /> },
    { to: '/students', label: 'Students', icon: <Users size={18} /> },
    { to: '/payments', label: 'Payment Records', icon: <Receipt size={18} /> },
    { to: '/assignments', label: 'Assignments', icon: <BookOpen size={18} /> },
    { to: '/announcements', label: 'Announcements', icon: <Bell size={18} /> },
    { to: '/timetable', label: 'Timetable', icon: <Calendar size={18} /> },
    { to: '/settings', label: 'Settings & Act 843', icon: <Settings size={18} /> }
  ];

  if (loading || !snap) return <LoadingState message="Loading scoped Ghana school workspace…" />;
  const school = snap.schools[0];

  async function handleMarkAttendance(studentId: string, status: AttendanceStatus) {
    if (!snap || busy) return;
    const student = snap.visibleStudents.find((s) => s.id === studentId);
    if (!student) return;
    setBusy(true);
    try {
      await schoolService.markAttendance({
        schoolId: school.id,
        student,
        date: attDate,
        status,
        markedByUid: snap.currentUser.uid
      });
      await reload();
      setFeedback({ type: 'success', text: `Marked ${student.fullName} as ${status.toUpperCase()} for ${attDate}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Attendance save failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateFee(e: FormEvent) {
    e.preventDefault();
    if (!snap || busy) return;
    const student = snap.visibleStudents.find((s) => s.id === feeStudentId);
    const pesewas = tryParseGHSToPesewas(feeAmountGhs);
    if (!student || pesewas === null || pesewas <= 0) {
      setFeedback({ type: 'error', text: 'Choose an eligible student and a valid positive GHS bill amount.' });
      return;
    }
    setBusy(true);
    try {
      await schoolService.createFeeSchedule({
        schoolId: school.id,
        student,
        termLabel: school.termLabel,
        label: feeLabel,
        expectedPesewas: pesewas,
        actorUid: snap.currentUser.uid
      });
      setFeeAmountGhs('');
      await reload();
      setFeedback({ type: 'success', text: `Recorded fee bill ${formatGHS(pesewas)} for ${student.fullName}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Could not add fee schedule.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!snap || busy) return;
    const fee = snap.fees.find((f) => f.id === payFeeId);
    const pesewas = tryParseGHSToPesewas(payAmountGhs);
    if (!fee || pesewas === null || pesewas <= 0) {
      setFeedback({ type: 'error', text: 'Select a valid fee bill and positive GHS receipt amount.' });
      return;
    }
    setBusy(true);
    try {
      await schoolService.recordPaymentReceipt({
        schoolId: school.id,
        fee,
        amountPesewas: pesewas,
        method: payMethod,
        receiptRef: payRef,
        recordedByUid: snap.currentUser.uid
      });
      setPayRef('');
      await reload();
      setFeedback({ type: 'success', text: `Recorded receipt ${payRef} (${formatGHS(pesewas)}) — no online card processing in v1.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Could not record payment.' });
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishResult(e: FormEvent) {
    e.preventDefault();
    if (!snap || busy) return;
    const student = snap.visibleStudents.find((s) => s.id === resStudentId);
    const ca = Number.parseInt(resClassScore, 10);
    const exam = Number.parseInt(resExamScore, 10);
    if (!student) {
      setFeedback({ type: 'error', text: 'Select a student in your class.' });
      return;
    }
    try {
      computeGesGrade(ca, exam);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Invalid scores.' });
      return;
    }
    setBusy(true);
    try {
      await schoolService.publishResult({
        schoolId: school.id,
        student,
        subject: resSubject,
        termLabel: school.termLabel,
        classScore: ca,
        examScore: exam,
        teacherUid: snap.currentUser.uid
      });
      await reload();
      setFeedback({ type: 'success', text: `Published ${resSubject} result for ${student.fullName}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Could not save result.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      appName="SchoolLink GH"
      appShortMark="SL"
      subtitle="Strict Act 843 Child Privacy • School, Class & Parent-Student Isolation"
      roleLabel={snap.currentUser.displayName}
      dataModeLabel={snap.dataMode === 'firebase' ? 'Firebase Spark' : 'Local Demo Data'}
      bannerNotice="Version 1 keeps fee payment record-keeping ONLY (no payment gateway). Parents only see linked children."
      navItems={navItems}
      isAdmin={isAdminRouteAllowed}
      headerActions={
        <select
          aria-label="Switch demo role"
          className="gh-input"
          style={{ minHeight: '44px', width: 'auto', padding: '0.3rem 0.5rem' }}
          value={role}
          onChange={(e) => {
            setFeedback(null);
            setRole(e.target.value as SchoolLinkRole);
          }}
        >
          <option value="school_admin">School Admin (Headteacher)</option>
          <option value="teacher">Teacher (JHS 2A only)</option>
          <option value="parent">Parent (Kwadwo only)</option>
          <option value="student">Student (Kwadwo self)</option>
          <option value="platform_admin">Platform Admin</option>
        </select>
      }
    >
      {feedback && (
        <div className={`gh-alert ${feedback.type === 'success' ? 'gh-alert-success' : 'gh-alert-error'}`} role="status" style={{ marginBottom: '1rem' }}>
          {feedback.text}
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            <section>
              <PageHeader title="School Setup & Pilot Tenancy" description={`${school.name} • ${school.district}, ${school.region}`} />
              <div className="gh-grid gh-grid-3" style={{ marginBottom: '1rem' }}>
                <StatCard label="Current Term" value={school.termLabel} />
                <StatCard label="Visible Students (Scoped)" value={String(snap.visibleStudents.length)} hint={`Role: ${snap.currentUser.role}`} />
                <StatCard label="School Classes" value={String(snap.classes.length)} />
              </div>
              <div className="gh-card" style={{ marginBottom: '1rem' }}>
                <h3 style={{ marginTop: 0 }}>Role-Specific Dashboards</h3>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button type="button" className="gh-btn gh-btn-secondary" onClick={() => navigate('/admin')}>Admin Dashboard</button>
                  <button type="button" className="gh-btn gh-btn-secondary" onClick={() => navigate('/teacher')}>Teacher Dashboard</button>
                  <button type="button" className="gh-btn gh-btn-secondary" onClick={() => navigate('/parent')}>Parent Dashboard</button>
                  <button type="button" className="gh-btn gh-btn-secondary" onClick={() => navigate('/student')}>Student Dashboard</button>
                </div>
              </div>
              {isSchoolAdmin && (
                <div className="gh-card">
                  <label className="gh-label" htmlFor="sl-term">Update Active GES Academic Term</label>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <input id="sl-term" className="gh-input" style={{ flex: '1 1 200px' }} value={termEdit} onChange={(e) => setTermEdit(e.target.value)} />
                    <button type="button" className="gh-btn gh-btn-primary" onClick={() => setConfirmTermUpdate(true)}>Save Term</button>
                  </div>
                </div>
              )}
            </section>
          }
        />

        <Route
          path="/admin"
          element={
            !isAdminRouteAllowed ? (
              <div className="gh-alert gh-alert-error">Admin Dashboard restricted to School Admin and Platform Admin (enforced by Firestore rules).</div>
            ) : (
              <section>
                <PageHeader title="Admin Dashboard & Audit Trail" description="School tenancy, member roles, fee policies, and immutable audit trail." />
                <div className="gh-card" style={{ marginBottom: '1rem' }}>
                  <h3 style={{ marginTop: 0 }}>Verified School Members</h3>
                  {snap.schoolMembers.map((m) => (
                    <div key={m.id} style={{ padding: '0.4rem 0', borderTop: '1px solid #e5e7eb' }}>
                      <strong>{m.displayName}</strong> • Role: <code>{m.role}</code>
                    </div>
                  ))}
                </div>
                <div className="gh-card">
                  <h3 style={{ marginTop: 0 }}>Admin Audit Log</h3>
                  {snap.auditLogs.map((l) => (
                    <p key={l.id} style={{ fontSize: '0.86rem', margin: '0.35rem 0' }}>
                      <strong>{l.action}</strong> ({l.targetId}) — {l.reason} ({formatAccraDateTime(l.createdAt)})
                    </p>
                  ))}
                </div>
              </section>
            )
          }
        />

        <Route
          path="/teacher"
          element={
            <section>
              <PageHeader title="Teacher Dashboard" description="Teachers only see classes assigned via class_memberships." />
              {snap.visibleStudents.length === 0 ? (
                <EmptyState title="No assigned class students" description="Switch role to Teacher or School Admin to inspect JHS 2A." />
              ) : (
                <div className="gh-card">
                  <h3 style={{ marginTop: 0 }}>Assigned Students & Trend Assistant</h3>
                  {snap.visibleStudents.map((st) => (
                    <div key={st.id} style={{ padding: '0.5rem 0', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                      <span><strong>{st.fullName}</strong> ({st.studentCode})</span>
                      <button
                        type="button"
                        className="gh-btn gh-btn-secondary"
                        onClick={async () => setTrendSummary(await schoolSummaryAiService.summariseStudentTrend(st, snap.results, snap.attendance))}
                      >
                        Generate Read-Only Trend Summary
                      </button>
                    </div>
                  ))}
                  {trendSummary && <p className="gh-alert gh-alert-info" style={{ marginTop: '0.75rem', marginBottom: 0 }}>{trendSummary}</p>}
                </div>
              )}
            </section>
          }
        />

        <Route
          path="/parent"
          element={
            <section>
              <PageHeader title="Parent Dashboard" description="Parents strictly see linked children via parent_student_links." />
              {snap.visibleStudents.length === 0 ? (
                <EmptyState title="No linked child records" description="Only linked guardians can access child attendance, fees, and results." />
              ) : (
                snap.visibleStudents.map((st) => {
                  const ledger = computeStudentFeeLedger(st.id, snap.fees, snap.payments);
                  const att = computeAttendanceSummary(snap.attendance, st.id);
                  return (
                    <div key={st.id} className="gh-card" style={{ marginBottom: '0.75rem' }}>
                      <h3 style={{ marginTop: 0 }}>{st.fullName} ({st.studentCode})</h3>
                      <div className="gh-grid gh-grid-3">
                        <StatCard label="Attendance" value={`${att.ratePercent}%`} hint={`${att.presentOrLateDays}/${att.totalDays} days`} />
                        <StatCard label="Fee Paid" value={formatGHS(ledger.totalPaidPesewas)} />
                        <StatCard label="Fee Balance" value={formatGHS(ledger.balancePesewas)} tone={ledger.balancePesewas > 0 ? 'warning' : 'positive'} />
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          }
        />

        <Route
          path="/student"
          element={
            <section>
              <PageHeader title="Student Dashboard" description="Homework, timetable, and published grades for your own student record." />
              <div className="gh-card">
                <h3 style={{ marginTop: 0 }}>Upcoming Homework ({snap.assignments.length})</h3>
                {snap.assignments.map((a) => (
                  <p key={a.id}><strong>{a.subject}: {a.title}</strong> — due {a.dueDate}</p>
                ))}
              </div>
            </section>
          }
        />

        <Route
          path="/classes"
          element={
            <section>
              <PageHeader title="Classes" description="School classes and assigned form teachers." />
              {snap.classes.map((c) => (
                <div key={c.id} className="gh-card" style={{ marginBottom: '0.6rem' }}>
                  <strong>{c.name}</strong> • {c.academicYear} • Teacher: {c.teacherName}
                </div>
              ))}
              {isSchoolAdmin && (
                <form
                  className="gh-card"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newClassName.trim()) return;
                    const t = snap.teachers.find((x) => x.uid === newClassTeacherUid);
                    await schoolService.createClass({
                      schoolId: school.id,
                      name: newClassName,
                      academicYear: '2026/2027',
                      teacherUid: newClassTeacherUid,
                      teacherName: t?.fullName ?? 'Assigned Teacher',
                      actorUid: snap.currentUser.uid
                    });
                    setNewClassName('');
                    await reload();
                  }}
                >
                  <h3 style={{ marginTop: 0 }}>Create Class</h3>
                  <div className="gh-grid gh-grid-2">
                    <input aria-label="Class name" className="gh-input" value={newClassName} onChange={(e) => setNewClassName(e.target.value)} placeholder="e.g. JHS 3A" required />
                    <select aria-label="Assign teacher" className="gh-input" value={newClassTeacherUid} onChange={(e) => setNewClassTeacherUid(e.target.value)}>
                      {snap.teachers.map((t) => <option key={t.id} value={t.uid}>{t.fullName}</option>)}
                    </select>
                  </div>
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }}>Add Class</button>
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/students"
          element={
            <section>
              <PageHeader title="Students (Act 843 Scoped)" description="Showing only students authorised by your school/class/parent relationship." />
              {snap.visibleStudents.length === 0 ? (
                <EmptyState title="No students visible for this role" description="Platform administrators do not browse raw student rosters unnecessarily." />
              ) : (
                snap.visibleStudents.map((s) => (
                  <div key={s.id} className="gh-card" style={{ marginBottom: '0.6rem' }}>
                    <strong>{s.fullName}</strong> ({s.studentCode}) • Guardian: {s.guardianName}
                  </div>
                ))
              )}
            </section>
          }
        />

        <Route
          path="/attendance"
          element={
            <section>
              <PageHeader title="Daily Attendance" description="Mark present, late, absent or excused per Accra school day." />
              <div className="gh-card" style={{ marginBottom: '1rem' }}>
                <label className="gh-label" htmlFor="att-date">Date (Africa/Accra)</label>
                <input id="att-date" type="date" className="gh-input" value={attDate} onChange={(e) => setAttDate(e.target.value)} />
              </div>
              {snap.visibleStudents.map((st) => (
                <div key={st.id} className="gh-card" style={{ marginBottom: '0.6rem' }}>
                  <strong>{st.fullName}</strong>
                  {(snap.currentUser.role === 'teacher' || isSchoolAdmin) && (
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                      {(['present', 'late', 'absent', 'excused'] as AttendanceStatus[]).map((status) => (
                        <button key={status} type="button" className="gh-btn gh-btn-secondary" disabled={busy} onClick={() => void handleMarkAttendance(st.id, status)}>
                          {status}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <h3>Recorded Attendance History</h3>
              {snap.attendance.map((a) => (
                <p key={a.id} style={{ fontSize: '0.88rem' }}>{a.date} — {a.studentName}: <strong>{a.status.toUpperCase()}</strong></p>
              ))}
            </section>
          }
        />

        <Route
          path="/fees"
          element={
            <section>
              <PageHeader title="Term Fees & Derived Balances" description="Record-keeping only in v1 — no online payment processing." />
              {snap.visibleStudents.map((st) => {
                const l = computeStudentFeeLedger(st.id, snap.fees, snap.payments);
                return (
                  <div key={st.id} className="gh-card" style={{ marginBottom: '0.6rem' }}>
                    <strong>{st.fullName}</strong> — Expected: {formatGHS(l.totalExpectedPesewas)} • Paid: {formatGHS(l.totalPaidPesewas)} • <strong>Balance: {formatGHS(l.balancePesewas)}</strong> ({l.status})
                  </div>
                );
              })}
              {isSchoolAdmin && (
                <form className="gh-card" onSubmit={(e) => void handleCreateFee(e)}>
                  <h3 style={{ marginTop: 0 }}>Assign Term Fee Bill (School Admin)</h3>
                  <div className="gh-grid gh-grid-3">
                    <select aria-label="Student" className="gh-input" value={feeStudentId} onChange={(e) => setFeeStudentId(e.target.value)}>
                      {snap.visibleStudents.map((st) => <option key={st.id} value={st.id}>{st.fullName}</option>)}
                    </select>
                    <input aria-label="Fee label" className="gh-input" value={feeLabel} onChange={(e) => setFeeLabel(e.target.value)} required />
                    <input aria-label="Amount in GHS" className="gh-input" value={feeAmountGhs} onChange={(e) => setFeeAmountGhs(e.target.value)} placeholder="GHS e.g. 120" required />
                  </div>
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }} disabled={busy}>Add Fee Bill</button>
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/payments"
          element={
            <section>
              <PageHeader title="Payment Receipt Records (v1 Record-Keeping Only)" description="Bursar-verified cash, MoMo receipt and bank slip ledger." />
              {snap.payments.map((p) => (
                <div key={p.id} className="gh-card" style={{ marginBottom: '0.5rem' }}>
                  <strong>{formatGHS(p.amountPesewas)}</strong> via {p.method.replace('_', ' ')} • Receipt: <code>{p.receiptRef}</code> ({formatAccraDateTime(p.recordedAt)})
                </div>
              ))}
              {isSchoolAdmin && snap.fees.length > 0 && (
                <form className="gh-card" onSubmit={(e) => void handleRecordPayment(e)}>
                  <h3 style={{ marginTop: 0 }}>Record Verified Fee Receipt</h3>
                  <div className="gh-grid gh-grid-2">
                    <select aria-label="Fee schedule" className="gh-input" value={payFeeId} onChange={(e) => setPayFeeId(e.target.value)}>
                      {snap.fees.map((f) => <option key={f.id} value={f.id}>{f.studentId} — {f.label} ({formatGHS(f.expectedPesewas)})</option>)}
                    </select>
                    <select aria-label="Payment method" className="gh-input" value={payMethod} onChange={(e) => setPayMethod(e.target.value as FeePaymentRecord['method'])}>
                      <option value="momo_receipt">MoMo Receipt</option>
                      <option value="cash">Bursar Cash</option>
                      <option value="bank_slip">Bank Deposit Slip</option>
                    </select>
                    <input aria-label="Amount GHS" className="gh-input" value={payAmountGhs} onChange={(e) => setPayAmountGhs(e.target.value)} placeholder="GHS e.g. 350" required />
                    <input aria-label="Receipt reference" className="gh-input" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. MTN-99410" required />
                  </div>
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }} disabled={busy}>Record Receipt</button>
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/results"
          element={
            <section>
              <PageHeader title="Term Results (GES CA 30% + Exam 70%)" description="Marks are calculated deterministically; AI never alters marks." />
              {snap.results.map((r) => (
                <div key={r.id} className="gh-card" style={{ marginBottom: '0.5rem' }}>
                  <strong>{r.subject}</strong> ({r.studentId}) — CA {r.classScore}/30 + Exam {r.examScore}/70 = <strong>{r.totalScore}%</strong> • Grade <strong>{r.grade}</strong> ({r.remark})
                </div>
              ))}
              {(snap.currentUser.role === 'teacher' || isSchoolAdmin) && snap.visibleStudents.length > 0 && (
                <form className="gh-card" onSubmit={(e) => void handlePublishResult(e)}>
                  <h3 style={{ marginTop: 0 }}>Record Term Subject Score</h3>
                  <div className="gh-grid gh-grid-2">
                    <select aria-label="Student" className="gh-input" value={resStudentId} onChange={(e) => setResStudentId(e.target.value)}>
                      {snap.visibleStudents.map((st) => <option key={st.id} value={st.id}>{st.fullName}</option>)}
                    </select>
                    <input aria-label="Subject" className="gh-input" value={resSubject} onChange={(e) => setResSubject(e.target.value)} required />
                    <input aria-label="Class score 0-30" type="number" min="0" max="30" className="gh-input" value={resClassScore} onChange={(e) => setResClassScore(e.target.value)} required />
                    <input aria-label="Exam score 0-70" type="number" min="0" max="70" className="gh-input" value={resExamScore} onChange={(e) => setResExamScore(e.target.value)} required />
                  </div>
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }} disabled={busy}>Publish Score</button>
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/assignments"
          element={
            <section>
              <PageHeader title="Class Assignments" description="Scoped to authorised classes only." />
              {snap.assignments.map((a) => (
                <div key={a.id} className="gh-card" style={{ marginBottom: '0.5rem' }}>
                  <strong>{a.subject} — {a.title}</strong>
                  <p style={{ margin: '0.3rem 0' }}>{a.instructions}</p>
                  <p className="gh-hint">Due {a.dueDate}</p>
                </div>
              ))}
              {(snap.currentUser.role === 'teacher' || isSchoolAdmin) && (
                <form
                  className="gh-card"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await schoolService.createAssignment({
                      schoolId: school.id,
                      classId: asgClassId,
                      subject: asgSubject,
                      title: asgTitle,
                      instructions: asgInstructions,
                      dueDate: asgDueDate,
                      teacherUid: snap.currentUser.uid
                    });
                    setAsgTitle('');
                    setAsgInstructions('');
                    await reload();
                  }}
                >
                  <h3 style={{ marginTop: 0 }}>Post Homework</h3>
                  <div className="gh-grid gh-grid-2">
                    <select aria-label="Class" className="gh-input" value={asgClassId} onChange={(e) => setAsgClassId(e.target.value)}>
                      {snap.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <input aria-label="Subject" className="gh-input" value={asgSubject} onChange={(e) => setAsgSubject(e.target.value)} required />
                    <input aria-label="Title" className="gh-input" value={asgTitle} onChange={(e) => setAsgTitle(e.target.value)} placeholder="Assignment title" required />
                    <input aria-label="Due date" type="date" className="gh-input" value={asgDueDate} onChange={(e) => setAsgDueDate(e.target.value)} required />
                  </div>
                  <textarea aria-label="Instructions" rows={3} className="gh-input" style={{ marginTop: '0.6rem' }} value={asgInstructions} onChange={(e) => setAsgInstructions(e.target.value)} required />
                  <button type="submit" className="gh-btn gh-btn-primary" style={{ marginTop: '0.75rem' }}>Assign Homework</button>
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/announcements"
          element={
            <section>
              <PageHeader title="School Announcements" description="Official notices for parents, teachers and students." />
              {snap.announcements.map((a) => (
                <div key={a.id} className="gh-card" style={{ marginBottom: '0.6rem' }}>
                  <strong>{a.title}</strong>
                  <p style={{ margin: '0.35rem 0' }}>{a.body}</p>
                  <p className="gh-hint">{formatAccraDateTime(a.createdAt)}</p>
                </div>
              ))}
              {(snap.currentUser.role === 'teacher' || isSchoolAdmin) && (
                <form
                  className="gh-card"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await schoolService.postAnnouncement({ schoolId: school.id, title: annTitle, body: annBody, authorUid: snap.currentUser.uid });
                    setAnnTitle('');
                    setAnnBody('');
                    await reload();
                  }}
                >
                  <h3 style={{ marginTop: 0 }}>Post Announcement</h3>
                  <input aria-label="Announcement title" className="gh-input" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="e.g. Speech & Prize Giving Day" required />
                  <textarea aria-label="Body" rows={3} className="gh-input" style={{ marginTop: '0.5rem' }} value={annBody} onChange={(e) => setAnnBody(e.target.value)} required />
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.65rem' }}>
                    <button
                      type="button"
                      className="gh-btn gh-btn-secondary"
                      onClick={async () => setAnnBody(await schoolSummaryAiService.draftAnnouncement(annTitle, school.name, school.termLabel))}
                    >
                      Draft Text (Deterministic / Off by Default)
                    </button>
                    <button type="submit" className="gh-btn gh-btn-primary">Publish Notice</button>
                  </div>
                </form>
              )}
            </section>
          }
        />

        <Route
          path="/timetable"
          element={
            <section>
              <PageHeader title="Class Timetable" description="Weekly schedule in Africa/Accra GMT+0." />
              {snap.timetable.map((slot) => (
                <div key={slot.id} className="gh-card" style={{ marginBottom: '0.5rem' }}>
                  <strong>{slot.day} {slot.timeSlot}</strong> — {slot.subject} ({slot.teacherName})
                </div>
              ))}
            </section>
          }
        />

        <Route
          path="/settings"
          element={
            <section>
              <PageHeader title="Privacy & Settings (Ghana Act 843)" description="Children's records isolation, AI policy and v1 record-keeping mode." />
              <div className="gh-card">
                <p><strong>AI Status:</strong> {schoolSummaryAiService.isAiEnabled ? 'Preview Enabled' : 'OFF by default'} — AI never modifies student marks.</p>
                <p><strong>Fee Mode:</strong> Record-keeping ONLY in v1 (no mobile money or card payment processing).</p>
              </div>
            </section>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <ConfirmDialog
        open={confirmTermUpdate}
        title="Update Active Term?"
        message={`Set the school active GES term to "${termEdit}" and write an audit log entry?`}
        confirmLabel="Update Term"
        busy={busy}
        onCancel={() => setConfirmTermUpdate(false)}
        onConfirm={async () => {
          setBusy(true);
          await schoolService.updateSchoolTerm(school.id, termEdit, snap.currentUser.uid);
          setConfirmTermUpdate(false);
          setBusy(false);
          await reload();
        }}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <Router>
      <SchoolWorkspace />
    </Router>
  );
}
