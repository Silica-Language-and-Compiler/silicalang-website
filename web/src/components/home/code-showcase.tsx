import type { ReactNode } from "react";
import { PlayIcon } from "lucide-react";
import { ButtonLink } from "@/components/site/button-link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type SampleId = "case" | "shapes" | "countdown" | "hello";

interface Sample {
  id: SampleId;
  title: string;
}

/** Astro passes each sample's highlighted code as the slot named after its id. */
type Props = { samples: Sample[] } & Partial<Record<SampleId, ReactNode>>;

export function CodeShowcase({ samples, ...code }: Props) {
  return (
    <Tabs
      defaultValue={samples[0].id}
      className="min-w-0 gap-0 overflow-hidden rounded-2xl border bg-code shadow-lg shadow-foreground/5"
    >
      <div className="flex items-center overflow-x-auto border-b bg-card px-2 py-1.5">
        <TabsList variant="line">
          {samples.map((sample) => (
            <TabsTrigger key={sample.id} value={sample.id} className="px-2.5 text-[0.8rem]">
              {sample.title}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {samples.map((sample) => (
        <TabsContent key={sample.id} value={sample.id} className="relative">
          <div className="h-[27.5rem] overflow-auto p-5 font-mono text-[0.8rem] leading-6">
            {code[sample.id]}
          </div>
          <ButtonLink
            href={`/playground.html#example=${sample.id}`}
            size="sm"
            className="absolute right-3 bottom-3"
          >
            <PlayIcon />
            Run it
          </ButtonLink>
        </TabsContent>
      ))}
    </Tabs>
  );
}
