"use client";

import { useActionState } from "react";
import { saveTrajectoryJson } from "@/app/actions/trajectories";

/** Admin: one trajectory as JSON (format: data/trajectories.json), checked by TrajectorySchema on save. */
export function TrajectoryEditor({ json, title }: { json: string; title: string }) {
  const [state, action, pending] = useActionState(saveTrajectoryJson, null);
  return (
    <details className="card p-3">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <form action={action} className="mt-2 space-y-2">
        <textarea name="json" defaultValue={json} rows={16} spellCheck={false} className="input min-h-64 w-full font-mono text-xs" />
        <div className="flex items-center gap-3">
          <button className="btn-primary h-10" disabled={pending}>Сохранить</button>
          {state && <span className={`text-sm ${state === "ok" ? "text-emerald-700" : "text-red-700"}`}>{state === "ok" ? "Сохранено" : state}</span>}
        </div>
      </form>
    </details>
  );
}
