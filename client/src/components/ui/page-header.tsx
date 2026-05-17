import * as React from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  badge?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  align?: "left" | "center";
  actions?: React.ReactNode;
}

export function PageHeader({
  badge,
  title,
  subtitle,
  align = "center",
  actions,
  className,
  ...props
}: PageHeaderProps) {
  const alignClass = align === "center" ? "text-center items-center" : "text-left items-start";
  return (
    <div className={cn("flex flex-col gap-4", alignClass, className)} {...props}>
      {badge && (
        typeof badge === "string" ? (
          <Badge variant="secondary" className="font-medium">
            {badge}
          </Badge>
        ) : (
          badge
        )
      )}
      <h1 className="text-4xl md:text-5xl font-heading font-bold tracking-tight text-foreground">
        {title}
      </h1>
      {subtitle && (
        <p className="text-lg text-muted-foreground max-w-2xl">{subtitle}</p>
      )}
      {actions && <div className="flex flex-wrap gap-3 mt-2">{actions}</div>}
    </div>
  );
}
