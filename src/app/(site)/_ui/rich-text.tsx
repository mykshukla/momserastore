import { parseBody } from "@/modules/content/content";

/** Renders owner-written page text. Everything is text: React escapes it, no HTML is ever injected. */
export function RichText({ body }: { body: string }) {
  return (
    <div className="max-w-prose space-y-4 text-ink">
      {parseBody(body).map((b, i) =>
        b.type === "heading" ? (
          <h2 key={i} className="pt-2 font-serif text-2xl text-plum">
            {b.text}
          </h2>
        ) : b.type === "list" ? (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {b.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-line">
            {b.text}
          </p>
        ),
      )}
    </div>
  );
}
