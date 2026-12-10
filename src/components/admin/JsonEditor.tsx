"use client";

import { useActionState } from "react";
import { saveOpportunityJson, type AdminState } from "@/app/actions/admin";

export function JsonEditor({ id, initial }: { id?: string; initial: Record<string, unknown> }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(saveOpportunityJson, {});
  return (
    <form action={action} className="space-y-3">
      {id && <input type="hidden" name="id" value={id} />}
      <textarea
        name="json"
        defaultValue={JSON.stringify(initial, null, 2)}
        spellCheck={false}
        rows={30}
        className="input font-mono text-xs leading-relaxed"
        aria-label="JSON"
      />
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{id ? "Сохранить" : "Создать"}</button>
        {state.ok && !pending && <span className="text-sm text-emerald-700">✓ Сохранено</span>}
      </div>
      {state.errors && (
        <ul role="alert" className="rounded-xl bg-red-50 p-3 font-mono text-xs text-red-800">
          {state.errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
    </form>
  );
}
