"use client";

// Delete a scene with no storyboard yet (D190), after one confirm on the page.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteEmptySceneAction } from "@/app/studioActions";

export function DeleteEmptyScene({ sceneId, name }: { sceneId: string; name: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  if (!ask) return <button type="button" className="text-sm text-red-700 underline" onClick={() => setAsk(true)} data-testid="scene-delete">Delete this empty scene</button>;
  return (
    <p className="text-sm">Delete &ldquo;{name}&rdquo;? It has no panels, so nothing made is lost.{" "}
      <button type="button" className="rounded bg-red-700 px-2 py-0.5 text-white hover:bg-red-800" data-testid="scene-delete-yes" onClick={async () => {
        const r = await deleteEmptySceneAction(sceneId);
        if (!r.ok) { setErr(r.error ?? "It couldn't be deleted."); return; }
        router.refresh();
      }}>Yes, delete it</button>{" "}
      <button type="button" className="underline" onClick={() => setAsk(false)}>Keep it</button>
      {err && <span className="ml-2 text-red-700">{err}</span>}
    </p>
  );
}
