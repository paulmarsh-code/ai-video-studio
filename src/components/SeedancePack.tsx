"use client";

// A clip's Seedance pack (D196), on its card: the pictures and voice files in the order to upload
// them (@Image1…, @Audio1…), and the prompt that names each one. Upload them in this order on
// VidBudget's form, paste the prompt, and set the seconds shown.

import { useState } from "react";
import type { SeedancePack as Pack } from "@/lib/domain/seedance";

export function SeedancePack({ pack }: { pack: Pack }) {
  const [copied, setCopied] = useState(false);
  return (
    <details className="mt-2 rounded border border-neutral-200 p-2">
      <summary className="cursor-pointer text-sm font-medium">Seedance pack: {pack.images.length} pictures, {pack.audios.length} voice {pack.audios.length === 1 ? "file" : "files"}, {pack.seconds} s, about {pack.credits} credits</summary>
      {pack.missing.length > 0 && <p className="mt-1 text-sm text-amber-800">Still needed: {pack.missing.join(", ")}.</p>}
      <p className="mt-1 text-xs text-neutral-600">Upload in this order, so each one gets its number.</p>
      <ol className="mt-1 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {pack.images.map((x) => (
          <li key={x.n} className="text-xs">
            <a href={x.href ?? `/api/assets/${x.assetId}`} download={`${x.n}_${x.what.replace(/[^A-Za-z0-9]+/g, "_").slice(0, 40)}.png`} title="Download">
              <img src={x.href ?? `/api/assets/${x.assetId}`} alt={x.what} className="max-h-28 rounded border border-neutral-200" />
            </a>
            <span className="font-medium">@Image{x.n}</span> {x.what}
          </li>
        ))}
      </ol>
      {pack.audios.length > 0 && (
        <ul className="mt-2 text-xs">
          {pack.audios.map((x) => <li key={x.n}><span className="font-medium">@Audio{x.n}</span> <a className="underline" href={`/api/assets/${x.assetId}`} download>{x.what}</a></li>)}
        </ul>
      )}
      <div className="mt-2 flex items-center gap-2">
        <button type="button" className="rounded border border-neutral-300 px-2 py-0.5 text-xs" onClick={() => { void navigator.clipboard.writeText(pack.prompt).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>{copied ? "Copied" : "Copy prompt"}</button>
      </div>
      <pre className="mt-1 whitespace-pre-wrap rounded bg-neutral-50 p-2 text-xs text-neutral-800">{pack.prompt}</pre>
    </details>
  );
}
