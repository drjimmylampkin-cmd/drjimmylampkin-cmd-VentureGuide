import * as React from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /**
   * Pre-rendered badge node, OR a string that will be wrapped in a
   * secondary Badge for the common case.
   */
  badge?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  align?: "left" | "center";
  /** Size scale — controls H1 sizing. Defaults to "default". */
  size?: "default" | "lg" | "sm";
  actions?: React.ReactNode;
}

const TITLE_SIZE: Record<NonNullable<PageHeaderProps["size"]>, string> = {
  sm: "text-2xl md:text-3xl",
  default: "text-3xl md:text-4xl",
  lg: "text-4xl md:text-5xl",
};

export function PageHeader({
  badge,
  title,
  subtitle,
  align = "center",
  size = "default",
  actions,
  className,
  ...props
}: PageHeaderProps) {
  const alignClass =
    align === "center" ? "text-center items-center" : "text-left items-start";
  return (
    <div
      className={cn("flex flex-col gap-3", alignClass, className)}
      {...props}
    >
      {badge && (
        typeof badge === "string" ? (
          <Badge variant="secondary" className="font-medium">
            {badge}
          </Badge>
        ) : (
          badge
        )
      )}
      <h1
        className={cn(
          "font-heading font-bold tracking-tight text-foreground",
          TITLE_SIZE[size],
        )}
      >
        {title}
      </h1>
      {subtitle && (
        <p className="text-lg text-muted-foreground max-w-2xl">{subtitle}</p>
      )}
      {actions && <div className="flex flex-wrap gap-3 mt-2">{actions}</div>}
    </div>
  );
}
