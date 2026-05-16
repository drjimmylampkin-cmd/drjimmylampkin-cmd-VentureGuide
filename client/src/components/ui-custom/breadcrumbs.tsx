import { Link } from "wouter";
import { Home } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export interface BreadcrumbCrumb {
  /** Visible label. */
  label: string;
  /**
   * Destination href. If omitted, the crumb renders as the current page
   * (non-interactive, `aria-current="page"`).
   */
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbCrumb[];
  /**
   * Whether to prepend a Home crumb pointing at `/`. Defaults to true.
   */
  includeHome?: boolean;
  className?: string;
}

/**
 * Wouter-aware wrapper around the shadcn Breadcrumb primitives.
 *
 * Pass the trail of crumbs in display order. The last crumb is rendered
 * as the current page automatically when its `href` is omitted; pass
 * `href` on every crumb if you want them all linkable.
 */
export function Breadcrumbs({
  items,
  includeHome = true,
  className,
}: BreadcrumbsProps) {
  const trail: BreadcrumbCrumb[] = includeHome
    ? [{ label: "Home", href: "/" }, ...items]
    : items;

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        {trail.map((crumb, index) => {
          const isLast = index === trail.length - 1;
          const isHomeFirst = includeHome && index === 0;
          return (
            <BreadcrumbItem key={`${crumb.label}-${index}`}>
              {isLast || !crumb.href ? (
                <BreadcrumbPage>
                  {isHomeFirst ? (
                    <span className="inline-flex items-center gap-1">
                      <Home className="h-3.5 w-3.5" />
                      {crumb.label}
                    </span>
                  ) : (
                    crumb.label
                  )}
                </BreadcrumbPage>
              ) : (
                <>
                  <BreadcrumbLink asChild>
                    <Link href={crumb.href}>
                      {isHomeFirst ? (
                        <span className="inline-flex items-center gap-1">
                          <Home className="h-3.5 w-3.5" />
                          {crumb.label}
                        </span>
                      ) : (
                        crumb.label
                      )}
                    </Link>
                  </BreadcrumbLink>
                  <BreadcrumbSeparator />
                </>
              )}
            </BreadcrumbItem>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
