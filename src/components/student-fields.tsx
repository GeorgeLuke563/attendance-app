import type { Student } from "@/db/schema";

/** The shared inputs for adding or editing a student. */
export function StudentFields({ student }: { student?: Student }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div>
        <label className="label" htmlFor="studentNumber">Student ID</label>
        <input id="studentNumber" name="studentNumber" required defaultValue={student?.studentNumber} className="input" placeholder="e.g. 100234" />
      </div>
      <div>
        <label className="label" htmlFor="firstName">First name</label>
        <input id="firstName" name="firstName" required defaultValue={student?.firstName} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="lastName">Last name</label>
        <input id="lastName" name="lastName" required defaultValue={student?.lastName} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="className">Class</label>
        <input id="className" name="className" defaultValue={student?.className} className="input" placeholder="e.g. 5B" />
      </div>
      <div>
        <label className="label" htmlFor="pin">PIN <span className="font-normal text-gray-400">(optional)</span></label>
        <input id="pin" name="pin" inputMode="numeric" pattern="\d{6,8}" defaultValue={student?.pin ?? ""} className="input" placeholder="6–8 digits" />
      </div>
    </div>
  );
}
