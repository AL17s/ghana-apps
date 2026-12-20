# Security & Privacy — SchoolLink GH

## Strict Three-Tier Isolation (Act 843)
- **Unauthenticated Users**: Zero read or write access to any school, student, fee, attendance, or result collection.
- **`users/{uid}`**: Self sign-up allowed only for `parent` or `student` base profile; privileged roles (`teacher`, `school_admin`, `platform_admin`) cannot be self-assigned.
- **School Tenancy (`school_members/{schoolId}_{uid}`)**: Users cannot read any document in a different `schoolId`.
- **Class Isolation (`class_memberships/{classId}_{uid}`)**: Teachers can write `attendance`, `assignments`, and `results` ONLY for classes where they hold a `class_memberships` record or `classes/{classId}.teacherUid == auth.uid`.
- **Parent-to-Student Link (`parent_student_links/{schoolId}_{auth.uid}_{studentId}`)**: Parents can read `students`, `attendance`, `fees`, `payments`, and `results` ONLY when a matching `parent_student_links` record exists for that exact `studentId`. Students can read ONLY where `student.userUid == auth.uid` (verified via student link).
- **Fee Record-Keeping Security**: Only `school_admin` can create fee schedules (`expectedPesewas > 0`) or append `payments` (`amountPesewas > 0`); `payments` cannot be deleted or edited by parents/teachers.
