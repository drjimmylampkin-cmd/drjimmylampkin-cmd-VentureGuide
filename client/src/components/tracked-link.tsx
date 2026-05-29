import React, {
  type AnchorHTMLAttributes,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import {
  buildOutboundUrl,
  trackAction,
  type ActionType,
  type TargetType,
} from "@/lib/actions";

// See tracked-button.tsx for why the React namespace import is kept.
void React;

export interface TrackedLinkProps
  extends AnchorHTMLAttributes<HTMLAnchorElement> {
  actionType?: ActionType;
  targetType?: TargetType;
  targetId?: string | number;
  href: string;
  /**
   * When true, the rendered href routes through /api/actions/outbound so
   * the redirect is logged + safety-checked server-side. Defaults to
   * false for internal navigation.
   */
  external?: boolean;
  source?: string;
  placement?: string;
  campaign?: string;
  metadata?: Record<string, unknown>;
  children?: ReactNode;
}

export function TrackedLink({
  actionType = "link_click",
  targetType = "link",
  targetId,
  href,
  external = false,
  source,
  placement,
  campaign,
  metadata,
  onClick,
  children,
  ...rest
}: TrackedLinkProps) {
  const finalHref = external
    ? buildOutboundUrl({
        targetType,
        targetId,
        url: href,
        placement,
        campaign,
        source,
      })
    : href;

  const handleClick = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    void trackAction({
      actionType,
      targetType,
      targetId: targetId === undefined ? undefined : String(targetId),
      source,
      placement,
      campaign,
      metadata: {
        ...metadata,
        href,
        external,
      },
    });
    onClick?.(event);
  };

  return (
    <a {...rest} href={finalHref} onClick={handleClick}>
      {children}
    </a>
  );
}
