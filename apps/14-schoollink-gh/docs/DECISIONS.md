# Architecture & Product Decisions — SchoolLink GH

## ADR-001: Three-Layer Children's Data Isolation (School -> Class -> Parent-Student Link)
- **Context**: Children's attendance, term fee arrears, and grades are highly sensitive under Ghana's Data Protection Act, 2012 (Act 843).
- **Decision**:
  - `school_members/{schoolId}_{uid}` binds every user to an explicit `schoolId` and `role` (`school_admin`, `teacher`, `parent`, `student`).
  - `class_memberships/{classId}_{uid}` binds a `teacher` to their assigned classes.
  - `parent_student_links/{schoolId}_{parentUid}_{studentId}` binds a `parent` strictly to their verified child(ren).
  - Firestore rules evaluate `exists(...)` against these deterministic relationship documents for reads on `students`, `attendance`, `fees`, `payments`, and `results`, blocking cross-school, cross-class-teacher, and cross-family reads.

## ADR-002: Fee Record-Keeping Only (Derived Balances, No Payment Processing in v1)
- **Context**: Prompt pack states "No fee payment processing in version 1, record keeping only."
- **Decision**: `fees` stores the term bill schedule (`expectedPesewas` per student/term) and `payments` is an append-only ledger of bursar-recorded cash/bank/MoMo receipts (`amountPesewas`, `receiptRef`, `method`). `computeStudentFeeLedger` derives `totalExpectedPesewas`, `totalPaidPesewas`, and `balancePesewas` deterministically.

## ADR-003: Grounded Trend Summaries & Announcement Drafting (`VITE_ENABLE_AI=false`)
- **Decision**: `schoolSummaryAiService.ts` is disabled by default (`VITE_ENABLE_AI=false`), holds zero API keys, delegates numerical averages strictly to `computeTermResultSummary`, and explicitly refuses any request to alter marks or auto-grade assessments.
