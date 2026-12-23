"use client";

import { useRef, useState } from "react";
import { Button } from "@wizeworks/silicaui-react";
import { consoleWords } from "@tendline/i18n";
import { Mail } from "@tendline/ui/icons";
import { sendReleaseNotes } from "@/app/actions";
import { ChoiceField, FormDialog, TextField } from "@/components/form-dialog";

const w = consoleWords.releases;

export interface SendAgency {
  id: string;
  name: string;
  /** The address the notes last went to, offered again. */
  email: string;
}

/** REL-06: sends one release's notes. With one agency on Tendline, that agency is chosen already. */
export function SendNotes({ version, agencies, again }: { version: string; agencies: SendAgency[]; again: boolean }) {
  return (
    <FormDialog
      trigger={
        <Button>
          <Mail aria-hidden />
          {again ? w.sendAgain : w.send}
        </Button>
      }
      title={w.sendTitle}
      subject={w.sendVersion(version)}
      description={w.sendLede}
      action={sendReleaseNotes.bind(null, version)}
      submitLabel={w.send}
    >
      {(values) => <Fields agencies={agencies} values={values} />}
    </FormDialog>
  );
}

function Fields({ agencies, values }: { agencies: SendAgency[]; values: Record<string, string> | null }) {
  const first = values?.tenantId || (agencies.length === 1 ? agencies[0]!.id : "");
  const [email, setEmail] = useState(values?.email ?? agencies.find((a) => a.id === first)?.email ?? "");
  // A typed address stays when the agency changes; one we offered is swapped for that agency's own.
  const typed = useRef(Boolean(values?.email));
  return (
    <>
      <ChoiceField
        label={w.agency}
        name="tenantId"
        options={Object.fromEntries(agencies.map((a) => [a.id, a.name]))}
        defaultValue={first}
        placeholder={w.chooseAgency}
        onChange={(id) => {
          if (!typed.current) setEmail(agencies.find((a) => a.id === id)?.email ?? "");
        }}
      />
      <TextField
        label={w.email}
        name="email"
        type="email"
        required
        maxLength={254}
        value={email}
        onChange={(v) => {
          typed.current = true;
          setEmail(v);
        }}
      />
    </>
  );
}
