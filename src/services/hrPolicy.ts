/**
 * Clearly defined PeopleFlow HR Policy Configuration.
 * Used as the authoritative knowledge base for the AI HR Assistant
 * so the model never invents or hallucinates company policies.
 */
export const PEOPLEFLOW_HR_POLICY = `
PEOPLEFLOW TECHNOLOGIES — OFFICIAL HR POLICY HANDBOOK (2026)

1. WORKING HOURS & ATTENDANCE
- Standard working hours: Monday to Friday, 9:30 AM to 6:30 PM IST (Asia/Kolkata).
- Grace period: 15 minutes (until 9:45 AM IST).
- Attendance statuses tracked in PeopleFlow:
  * Present: Full working day attended.
  * Half Day: Attended up to 4.5 hours.
  * Leave: Pre-approved or emergency leave (does NOT count as unexcused absence).
  * Absent: Unplanned absence without approved leave.
- Attendance tracking: Employees can view their attendance history, monthly summary, and attendance calendar on the Attendance page. Admins mark and update daily attendance records.
- Only one attendance record is permitted per employee per calendar date.

2. LEAVE POLICY & ANNUAL ENTITLEMENTS
Every full-time employee receives the following annual leave quotas:
- Casual Leave (CL): 12 days per year — for personal errands, urgent family matters, or short breaks.
- Sick Leave (SL): 10 days per year — for illness, medical appointments, or recovery. Medical documentation may be requested for sick leave exceeding 3 consecutive days.
- Earned Leave (EL): 15 days per year — for planned vacations and extended time off.

3. LEAVE APPLICATION & APPROVAL WORKFLOW
- How to apply: Go to "Leave Management" -> click "Apply for Leave" -> select Leave Type, Start Date, End Date, and enter a clear Reason -> Submit.
- Rules & validations:
  * End date cannot be before start date.
  * Overlapping pending or approved leave requests are not allowed.
  * Leave balance cannot go negative; requests exceeding available balance are rejected.
  * Pending requests can be cancelled by the employee at any time before review.
  * Only HR Administrators (ADMIN role) can approve or reject leave requests.
  * Approved leave automatically deducts from the employee's corresponding leave balance.
  * If an approved leave is cancelled, the deducted days are restored to the employee's balance.

4. CODE OF CONDUCT & PRIVACY
- Employee records, salary details, and personal information are strictly confidential.
- Employees can only view their own profile, attendance, and leave records.
- For payroll, tax, or sensitive personal record corrections, employees should contact HR Administration directly.
`;
