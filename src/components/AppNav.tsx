"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavLink = { href: string; label: string };

// Active-state needs the current pathname, which Server Components in a
// shared layout can't read directly — hence this one small client island
// rather than making the whole nav (or the whole layout) client-rendered.
export function AppNavLinks({ links, className }: { links: NavLink[]; className?: string }) {
  const pathname = usePathname();

  return (
    <nav className={cn("flex items-center gap-0.5 text-sm", className)}>
      {links.map((link) => {
        const isActive = pathname === link.href || pathname?.startsWith(link.href + "/");
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "relative rounded-lg px-3 py-1.5 font-medium transition-colors duration-150",
              isActive ? "text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {link.label}
            {isActive && (
              <span className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-primary" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
