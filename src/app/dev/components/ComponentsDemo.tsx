"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { OptionGroup, type GroupOption } from "@/components/ui/OptionGroup";
import { StatusPill } from "@/components/ui/StatusPill";
import { TextArea } from "@/components/ui/TextArea";
import { TextField } from "@/components/ui/TextField";

type Group = { id: string; code: string; label: string; options: GroupOption[] };

export type DemoContent = {
  name: { id: string; label: string };
  website: { id: string; label: string };
  description: { id: string; label: string; helper: string; wordLimit: number };
  situation: { id: string; label: string; prompt: string; wordLimit: number };
  starExample: string;
  applies: Group;
  stand: Group;
  complaint: Group;
};

const ERROR = "[TBC: error wording]";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-off-white pt-8">
      <h2 className="mb-6 text-xl font-semibold text-blue">{title}</h2>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-5 sm:grid-cols-2">{children}</div>;
}

export function ComponentsDemo({ content: c }: { content: DemoContent }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [story, setStory] = useState(c.starExample);
  const [applies, setApplies] = useState<string[]>([]);
  const [stand, setStand] = useState<string | number | null>(null);
  const [complaint, setComplaint] = useState<string | number | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const longText = Array.from({ length: 56 }, () => "word").join(" ");

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <p className="text-xs font-semibold tracking-[0.2em] text-ink uppercase">Development only</p>
      <h1 className="mt-2 text-3xl font-semibold text-blue">Base components</h1>
      <p className="mt-2 text-helper">
        Visual check against <code>docs/design/</code>. Not shipped: this page returns 404 outside <code>next dev</code>.
      </p>
      <div className="mt-4">
        <Button variant="secondary" onClick={() => setShowErrors((v) => !v)}>
          {showErrors ? "Hide errors" : "Show errors (as after Next)"}
        </Button>
      </div>

      <div className="mt-10 flex flex-col gap-12">
        <Section title="Colours">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ["blue", "bg-blue"],
              ["gold (lines only)", "bg-gold"],
              ["ink", "bg-ink"],
              ["off-white", "bg-off-white"],
              ["cream", "bg-cream"],
              ["white-soft", "bg-white-soft"],
              ["error*", "bg-error"],
              ["helper*", "bg-helper"],
              ["input-border*", "bg-input-border"],
            ].map(([label, cls]) => (
              <div key={label} className="text-xs text-helper">
                <div className={`h-12 rounded-lg border border-off-white ${cls}`} />
                <p className="mt-1">{label}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-helper">* ASSUMPTION: not in the brand tokens (PRD 10.1).</p>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap gap-3">
            <Button>Next</Button>
            <Button variant="secondary">Back</Button>
            <Button variant="secondary">Edit</Button>
            <Button disabled>Next</Button>
            <Button variant="secondary" disabled>
              Back
            </Button>
          </div>
        </Section>

        <Section title="Text fields">
          <Grid>
            <TextField
              id={c.name.id}
              label={c.name.label}
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={showErrors && !name ? ERROR : null}
            />
            <TextField id={c.website.id} label={c.website.label} error={ERROR} />
            <TextField id="demo-disabled" label={`${c.name.label} (disabled)`} disabled defaultValue="" />
          </Grid>
        </Section>

        <Section title="Text areas and word counter">
          <TextArea
            id={c.description.id}
            label={c.description.label}
            helper={c.description.helper}
            wordLimit={c.description.wordLimit}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={showErrors && !description ? ERROR : null}
          />
          <TextArea
            id={c.situation.id}
            label={c.situation.label}
            helper={c.situation.prompt}
            wordLimit={c.situation.wordLimit}
            value={story}
            onChange={(e) => setStory(e.target.value)}
          />
          <TextArea
            id="demo-over-limit"
            label={`${c.description.label} (over the limit)`}
            helper={c.description.helper}
            wordLimit={c.description.wordLimit}
            value={longText}
            onChange={() => {}}
            readOnly
            error={ERROR}
          />
        </Section>

        <Section title="Option cards (checkbox, exclusive None)">
          <OptionGroup
            id={c.applies.id}
            name={c.applies.id}
            type="checkbox"
            legend={`${c.applies.code} ${c.applies.label}`}
            options={c.applies.options}
            value={applies}
            onChange={setApplies}
            error={showErrors && applies.length === 0 ? ERROR : null}
          />
        </Section>

        <Section title="Option cards (radio)">
          <OptionGroup
            id={c.complaint.id}
            name={c.complaint.id}
            type="radio"
            legend={`${c.complaint.code} ${c.complaint.label}`}
            options={c.complaint.options}
            value={complaint}
            onChange={setComplaint}
            error={showErrors && complaint === null ? ERROR : null}
          />
        </Section>

        <Section title="Statement cards">
          <OptionGroup
            id={c.stand.id}
            name={c.stand.id}
            type="radio"
            appearance="statement"
            legend={`${c.stand.code} ${c.stand.label}`}
            options={c.stand.options}
            value={stand}
            onChange={setStand}
            error={showErrors && stand === null ? ERROR : null}
          />
        </Section>

        <Section title="Status pills">
          <div className="flex flex-wrap gap-3">
            <StatusPill status="complete" />
            <StatusPill status="needs_attention" />
            <StatusPill status="not_entered" />
            <StatusPill status="optional_blank" />
          </div>
        </Section>
      </div>
    </main>
  );
}
