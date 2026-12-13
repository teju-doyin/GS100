import { countWords } from "@/lib/words";

/**
 * Live "23 / 100 words" counter (PRD 5.4). Turns red when over the limit, with
 * hidden text so the state is not shown by colour alone.
 */
export function WordCounter({ id, text, limit }: { id: string; text: string; limit: number }) {
  const count = countWords(text);
  const over = count > limit;
  return (
    <p id={id} className={`mt-1.5 text-right text-xs ${over ? "font-medium text-error" : "text-helper"}`}>
      {count} / {limit} words
      {over && <span className="sr-only"> (over the limit)</span>}
    </p>
  );
}
