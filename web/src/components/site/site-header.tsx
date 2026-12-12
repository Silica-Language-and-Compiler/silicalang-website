import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowUpRightIcon, MenuIcon, SearchIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { DOCS, GITHUB, isExternal, LEARN, PROJECTS, type NavLink } from "@/data/site";
import { cn } from "@/lib/utils";
import type { SearchGroup } from "./search-dialog";
import { useModKey } from "./use-mod-key";

// cmdk and the dialog load the first time someone opens the search.
const SearchDialog = lazy(() => import("./search-dialog"));

interface Props {
  pathname: string;
  extensions: NavLink[];
  search: SearchGroup[];
}

function MenuLink({ link }: { link: NavLink }) {
  return (
    <li>
      <NavigationMenuLink href={link.href} className="flex-col items-start gap-0.5 p-2.5">
        <span className="flex items-center gap-1 font-medium">
          {link.title}
          {isExternal(link.href) && <ArrowUpRightIcon className="size-3 text-muted-foreground" />}
        </span>
        <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {link.description}
        </span>
      </NavigationMenuLink>
    </li>
  );
}

function Dropdown({ label, links, active }: { label: string; links: NavLink[]; active?: boolean }) {
  return (
    <NavigationMenuItem>
      <NavigationMenuTrigger className={cn("bg-transparent", active && "text-primary")}>
        {label}
      </NavigationMenuTrigger>
      <NavigationMenuContent>
        <ul className="grid w-[34rem] grid-cols-2 gap-1">
          {links.map((link) => (
            <MenuLink key={link.title} link={link} />
          ))}
        </ul>
      </NavigationMenuContent>
    </NavigationMenuItem>
  );
}

function MobileSection({ label, links }: { label: string; links: NavLink[] }) {
  return (
    <section>
      <h2 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{label}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.title}>
            <a
              href={link.href}
              className="flex items-center justify-between rounded-lg px-2 py-2 text-sm font-medium hover:bg-muted"
            >
              {link.title}
              {isExternal(link.href) && (
                <ArrowUpRightIcon className="size-3.5 text-muted-foreground" />
              )}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SiteHeader({ pathname, extensions, search }: Props) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoaded, setSearchLoaded] = useState(false);
  const mod = useModKey();

  const openSearch = () => {
    setSearchLoaded(true);
    setSearchOpen(true);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onPlayground = pathname.startsWith("/playground");
  const onStatus = pathname.startsWith("/project-status");
  const topLevel: NavLink[] = [
    { title: "Playground", href: "/playground.html", description: "" },
    { title: "Project status", href: "/project-status/", description: "" },
    { title: "Documentation", href: `${DOCS}/`, description: "" },
    { title: "GitHub", href: GITHUB, description: "" },
  ];

  return (
    <div
      className={cn(
        "flex h-14 items-center gap-2 px-4 sm:px-6",
        onPlayground ? "w-full" : "mx-auto max-w-6xl",
      )}
    >
      <a href="/" className="mr-2 flex items-center gap-2 rounded-md font-semibold tracking-tight">
        <img src="/silica_icon_emoji.png" alt="" width={106} height={56} className="h-5 w-auto" />
        Silica
      </a>

      <nav aria-label="Site" className="hidden md:block">
        <NavigationMenu>
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuLink
                href="/playground.html"
                aria-current={onPlayground ? "page" : undefined}
                className={cn(navigationMenuTriggerStyle(), "bg-transparent", onPlayground && "text-primary")}
              >
                Playground
              </NavigationMenuLink>
            </NavigationMenuItem>
            <Dropdown label="Learn" links={LEARN} />
            <Dropdown
              label="Extensions"
              links={[
                { title: "All extensions", href: "/extensions/", description: "What they are and how to install one" },
                ...extensions,
              ]}
              active={pathname.startsWith("/extensions")}
            />
            <Dropdown label="Projects" links={PROJECTS} />
            <NavigationMenuItem>
              <NavigationMenuLink
                href="/project-status/"
                aria-current={onStatus ? "page" : undefined}
                className={cn(navigationMenuTriggerStyle(), "bg-transparent", onStatus && "text-primary")}
              >
                Status
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="outline"
          onClick={openSearch}
          aria-label="Search the site"
          className="text-muted-foreground max-lg:size-8 max-lg:px-0 lg:w-52 lg:justify-start"
        >
          <SearchIcon />
          <span className="hidden lg:inline">Search…</span>
          <Kbd className="ml-auto hidden lg:inline-flex">{mod}K</Kbd>
        </Button>
        <a
          href={GITHUB}
          className={cn(buttonVariants({ variant: "ghost" }), "hidden md:inline-flex")}
        >
          GitHub
          <ArrowUpRightIcon className="text-muted-foreground" />
        </a>

        <Sheet>
          <SheetTrigger
            render={<Button variant="ghost" size="icon" aria-label="Open the menu" className="md:hidden" />}
          >
            <MenuIcon />
          </SheetTrigger>
          <SheetContent className="overflow-y-auto">
            <SheetHeader className="pb-0">
              <SheetTitle>Silica</SheetTitle>
              <SheetDescription className="sr-only">Site menu</SheetDescription>
            </SheetHeader>
            <nav aria-label="Mobile" className="space-y-5 px-2 pb-6">
              <MobileSection label="Site" links={topLevel} />
              <MobileSection label="Learn" links={LEARN} />
              <MobileSection
                label="Extensions"
                links={[{ title: "All extensions", href: "/extensions/", description: "" }, ...extensions]}
              />
              <MobileSection label="Projects" links={PROJECTS} />
            </nav>
          </SheetContent>
        </Sheet>
      </div>

      {searchLoaded && (
        <Suspense fallback={null}>
          <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} groups={search} />
        </Suspense>
      )}
    </div>
  );
}
