import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { isExternal } from "@/data/site";
import { ArrowUpRightIcon } from "lucide-react";

export interface SearchGroup {
  label: string;
  items: { title: string; href: string; hint?: string }[];
}

/**
 * Every typed word has to appear, and titles rank above descriptions. cmdk's own fuzzy match also
 * finds scattered letters, which puts unrelated long descriptions first.
 */
function score(value: string, query: string): number {
  const text = value.toLowerCase();
  const title = text.split("\n")[0];
  const wanted = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!wanted.every((word) => text.includes(word))) return 0;
  if (title.startsWith(wanted.join(" "))) return 1;
  return wanted.every((word) => title.includes(word)) ? 0.8 : 0.3;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: SearchGroup[];
}

export default function SearchDialog({ open, onOpenChange, groups }: Props) {
  const go = (href: string) => {
    onOpenChange(false);
    window.location.href = href;
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search"
      description="Jump to a page, an extension, a project or a playground example"
      className="sm:max-w-xl"
    >
      <Command filter={score}>
        <CommandInput placeholder="Search pages, extensions, examples…" />
        <CommandList className="max-h-96">
          <CommandEmpty>Nothing matches.</CommandEmpty>
          {groups.map((group) => (
            <CommandGroup key={group.label} heading={group.label}>
              {group.items.map((item) => (
                <CommandItem
                  key={item.href + item.title}
                  value={`${item.title}\n${group.label}\n${item.hint ?? ""}`}
                  onSelect={() => go(item.href)}
                >
                  <span className="shrink-0">{item.title}</span>
                  {isExternal(item.href) && (
                    <ArrowUpRightIcon className="size-3! text-muted-foreground" />
                  )}
                  <span className="truncate text-xs text-muted-foreground">{item.hint}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
