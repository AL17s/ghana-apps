# Data Model — SchoolLink GH

1. `schools/{schoolId}`: `{ id, name, district, region, termLabel, active, adminUid, createdAt, updatedAt }`
2. `users/{uid}`: `{ uid, email, displayName, role: 'school_admin' | 'teacher' | 'parent' | 'student' | 'platform_admin', schoolId, createdAt, updatedAt }`
3. `school_members/{schoolId}_{uid}`: `{ id, schoolId, uid, role, displayName, active, createdAt }`
4. `teachers/{teacherId}`: `{ id, schoolId, uid, fullName, subjects: string[] }`
5. `parents/{parentId}`: `{ id, schoolId, uid, fullName, phone }`
6. `students/{studentId}`: `{ id, schoolId, classId, fullName, studentCode, userUid?, guardianName, active, createdAt }`
7. `parent_student_links/{schoolId}_{parentUid}_{studentId}`: `{ id, schoolId, parentUid, studentId, relationship, createdAt }`
8. `classes/{classId}`: `{ id, schoolId, name, academicYear, teacherUid, teacherName }`
9. `class_memberships/{classId}_{uid}`: `{ id, schoolId, classId, uid, memberRole: 'teacher' | 'student', studentId? }`
10. `attendance/{classId}_{studentId}_{date}`: `{ id, schoolId, classId, studentId, studentName, date, status: 'present' | 'late' | 'absent' | 'excused', markedByUid, updatedAt }`
11. `fees/{feeId}`: `{ id, schoolId, studentId, classId, termLabel, label, expectedPesewas: int, createdAt }`
12. `payments/{paymentId}`: `{ id, schoolId, studentId, feeId, amountPesewas: int, method: 'cash' | 'momo_receipt' | 'bank_slip', receiptRef, recordedByUid, recordedAt }`
13. `results/{resultId}`: `{ id, schoolId, studentId, classId, subject, termLabel, classScore: int, examScore: int, totalScore: int, grade, remark, teacherUid, publishedAt }`
14. `assignments/{assignmentId}`: `{ id, schoolId, classId, subject, title, instructions, dueDate, teacherUid, createdAt }`
15. `announcements/{announcementId}`: `{ id, schoolId, classId?, title, body, authorUid, createdAt }`
16. `audit_logs/{logId}`: `{ id, schoolId, actorUid, action, targetCollection, targetId, reason, createdAt }`
