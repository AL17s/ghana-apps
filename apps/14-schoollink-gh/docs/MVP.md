# MVP Scope — SchoolLink GH

## All 15 MVP Screens & Routes
1. **School Setup (`/`)**: School profile, GES term configuration, and pilot school selector.
2. **Admin Dashboard (`/admin`)**: Tenancy, role/member governance, data corrections, fee settings, and immutable audit logs.
3. **Teacher Dashboard (`/teacher`)**: Assigned classes, today's attendance queue, recent assignments, AI/deterministic trend summary.
4. **Parent Dashboard (`/parent`)**: Linked-child overview (attendance rate, remaining fee balance, latest scores).
5. **Student Dashboard (`/student`)**: Personal schedule, upcoming homework, own results.
6. **Classes (`/classes`)**: JHS/Basic classes with assigned homeroom teacher and student capacity.
7. **Students (`/students`)**: Student roster & guardian linkage view (scoped strictly by role relationship).
8. **Attendance (`/attendance`)**: Deterministic daily roll-call (`present`, `absent`, `late`, `excused`) using stable `${classId}_${studentId}_${date}` IDs.
9. **Fees (`/fees`)**: Term fee bill definitions (integer pesewas) + derived outstanding balances.
10. **Payment Records (`/payments`)**: Record-keeping ledger of cash/bank/MoMo receipts (no live payment gateway in v1).
11. **Results (`/results`)**: Continuous assessment (30%) + exam score (70%) deterministic BECE/GES grading summary.
12. **Assignments (`/assignments`)**: Class homework instructions and due dates (`Africa/Accra`).
13. **Announcements (`/announcements`)**: School-wide and class-targeted notices (plus optional announcement draft assistant).
14. **Timetable (`/timetable`)**: Weekly Ghana school timetable per class.
15. **Settings (`/settings`)**: Data privacy notice (Act 843), role switcher for demo exploration, offline cache controls.
