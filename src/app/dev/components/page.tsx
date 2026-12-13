/**
 * TEMPORARY component gallery for checking against docs/design/.
 * Only available under `next dev`; returns 404 in any build. Delete once the
 * real screens exist.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import form from "../../../../docs/form-content.json";
import { ComponentsDemo, type DemoContent } from "./ComponentsDemo";

export const metadata: Metadata = {
  title: "Components (dev only)",
  robots: { index: false, follow: false },
};

export default function DevComponentsPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  // Real wording from form-content.json; nothing invented.
  const partA = form.partA.fields;
  const c1 = form.categories[0];
  const c2 = form.categories[1];
  const sub = (cat: typeof c1, key: string) => cat.subSteps.find((s) => s.key === key)!;

  const name = partA.find((f) => f.id === "a_business_name")!;
  const website = partA.find((f) => f.id === "a_website")!;
  const description = partA.find((f) => f.id === "a_description")!;
  const applies = sub(c1, "applies").fields[0] as unknown as DemoContent["applies"];
  const stand = sub(c1, "stand").fields[0] as unknown as DemoContent["stand"];
  const star = sub(c2, "star");
  const situation = star.fields[0] as { id: string; label: string; prompt: string; wordLimit: number };
  const complaint = form.partB.fields.find((f) => f.id === "b3_complaint")! as unknown as DemoContent["complaint"];

  const content: DemoContent = {
    name: { id: name.id, label: name.label },
    website: { id: website.id, label: website.label },
    description: {
      id: description.id,
      label: description.label,
      helper: description.helper!,
      wordLimit: (description as { wordLimit: number }).wordLimit,
    },
    situation: { id: situation.id, label: situation.label, prompt: situation.prompt, wordLimit: situation.wordLimit },
    starExample: form.starExample.S,
    applies,
    stand,
    complaint,
  };

  return <ComponentsDemo content={content} />;
}
