"use client";

import { useId } from "react";
import { Button, Label, NativeSelect } from "@wizeworks/silicaui-react";
import type { CourseAssignee, StaffAssignee } from "@tendline/contracts";
import { Plus } from "@tendline/ui/icons";
import { ConfirmButton } from "@/components/confirm-button";
import { FormDialog } from "@/components/form-dialog";
import { words } from "@/lib/words";
import { assignCourse, endAssignment } from "./actions";

/**
 * LMS-02: give the course to a client's contact who uses the family portal,
 * or (the office only) to a staff member, who takes it in this app.
 */
export function AssignDialog({ courseId, title, people, staff }: { courseId: string; title: string; people: CourseAssignee[]; staff: StaffAssignee[] }) {
  const id = useId();
  // One group per client, in the order the API sorted them (last name).
  const byClient = [...new Map(people.map((p) => [p.client.id, p.client.name])).entries()];
  return (
    <FormDialog
      trigger={
        <Button color="primary">
          <Plus aria-hidden />
          Give to someone
        </Button>
      }
      title={`Give ${title}`}
      description={
        staff.length
          ? "Contacts take it in the family portal. Staff take it here, under My training. We email them a link; the email never names a client."
          : "They take it in the family portal, in English or Spanish. We email them a link; the email names the agency, never the client."
      }
      action={assignCourse.bind(null, courseId)}
      submitLabel="Give course"
      size="sm"
    >
      {(v) => (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id}>Person</Label>
          <NativeSelect key={v?.person ?? ""} id={id} name="person" defaultValue={v?.person ?? ""} required>
            <option value="" disabled>
              {staff.length ? "Choose a person" : "Choose a contact"}
            </option>
            {staff.length > 0 && (
              <optgroup label="Staff">
                {staff.map((s) => (
                  <option key={s.staffId} value={`staff:${s.staffId}`}>
                    {s.title ? `${s.name} · ${s.title}` : s.name}
                  </option>
                ))}
              </optgroup>
            )}
            {byClient.map(([clientId, client]) => (
              <optgroup key={clientId} label={client}>
                {people
                  .filter((p) => p.client.id === clientId)
                  .map((p) => (
                    <option key={p.contactId} value={`contact:${p.contactId}`}>
                      {p.name} · {words.contactRelationship[p.relationship]}
                    </option>
                  ))}
              </optgroup>
            ))}
          </NativeSelect>
          <p className="text-sm text-secondary">
            {staff.length
              ? "Listed: staff who can sign in, and contacts who can sign in to the family portal."
              : "Only contacts who can sign in to the family portal are listed."}
          </p>
        </div>
      )}
    </FormDialog>
  );
}

/** Take the course back from one person. */
export function EndButton({ courseId, enrollmentId, name, finished }: { courseId: string; enrollmentId: string; name: string; finished: boolean }) {
  return (
    <ConfirmButton
      trigger={(open) => (
        <Button variant="ghost" size="sm" onClick={open}>
          Take back
        </Button>
      )}
      title={`Take the course back from ${name}?`}
      lines={[
        { tone: "main", result: "It leaves their training list", detail: "They can't open its lessons any more." },
        { tone: "none", result: finished ? "Their finished course stays on record" : "What they finished stays on record", detail: "You can give it to them again later; they start over." },
      ]}
      confirmLabel="Take back"
      pendingLabel="Taking back…"
      cancelLabel="Keep it"
      run={() => endAssignment(courseId, enrollmentId)}
    />
  );
}
