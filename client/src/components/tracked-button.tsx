import React, {
  type ButtonHTMLAttributes,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { trackAction, type ActionType, type TargetType } from "@/lib/actions";

// Keep the namespace import resolved so the classic JSX transform used
// in the test environment can find React at runtime.
void React;

export interface TrackedButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  actionType?: ActionType;
  targetType?: TargetType;
  targetId?: string | number;
  source?: string;
  placement?: string;
  campaign?: string;
  metadata?: Record<string, unknown>;
  children?: ReactNode;
}

/**
 * Drop-in replacement for a native button that emits a click action
 * event before invoking the user's onClick. Tracking is fire-and-forget
 * so a failed track call cannot block the primary action.
 */
export function TrackedButton({
  actionType = "button_click",
  targetType = "button",
  targetId,
  source,
  placement,
  campaign,
  metadata,
  onClick,
  children,
  ...rest
}: TrackedButtonProps) {
  const handleClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    void trackAction({
      actionType,
      targetType,
      targetId: targetId === undefined ? undefined : String(targetId),
      source,
      placement,
      campaign,
      metadata,
    });
    onClick?.(event);
  };

  return (
    <button {...rest} onClick={handleClick}>
      {children}
    </button>
  );
}
