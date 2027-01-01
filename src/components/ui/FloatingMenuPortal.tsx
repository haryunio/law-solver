import { useLayoutEffect, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useStandardUiScope } from "./StandardUiScope";

interface FloatingMenuPortalProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  menuRef: RefObject<HTMLElement | null>;
  align?: "left" | "right";
  matchWidth?: boolean;
  offset?: number;
  maxHeight?: number;
  children: ReactNode;
}

const VIEWPORT_MARGIN = 8;

export function FloatingMenuPortal({
  open,
  anchorRef,
  menuRef,
  align = "left",
  matchWidth = false,
  offset = 8,
  maxHeight,
  children,
}: FloatingMenuPortalProps) {
  const standardUi = useStandardUiScope();
  const [layout, setLayout] = useState<{ style: CSSProperties; inFocusPage: boolean } | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setLayout(null);
      return;
    }

    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom - offset - VIEWPORT_MARGIN;
      const spaceAbove = rect.top - offset - VIEWPORT_MARGIN;
      const measuredHeight = menuRef.current?.scrollHeight || maxHeight || 180;
      const targetHeight = maxHeight ? Math.min(measuredHeight, maxHeight) : measuredHeight;
      const openUpward = spaceBelow < targetHeight && spaceAbove > spaceBelow;

      const style: CSSProperties = {};
      if (matchWidth) {
        const clampedWidth = Math.min(rect.width, Math.max(0, viewportWidth - VIEWPORT_MARGIN * 2));
        style.width = clampedWidth;
        style.left = Math.max(
          VIEWPORT_MARGIN,
          Math.min(rect.left, viewportWidth - clampedWidth - VIEWPORT_MARGIN),
        );
      } else if (align === "right") {
        style.right = Math.max(VIEWPORT_MARGIN, viewportWidth - rect.right);
      } else {
        style.left = Math.max(VIEWPORT_MARGIN, rect.left);
      }

      if (openUpward) {
        style.bottom = Math.max(VIEWPORT_MARGIN, viewportHeight - rect.top + offset);
        if (maxHeight) {
          style.maxHeight = Math.min(maxHeight, Math.max(80, spaceAbove));
        }
      } else {
        style.top = Math.max(VIEWPORT_MARGIN, rect.bottom + offset);
        if (maxHeight) {
          style.maxHeight = Math.min(maxHeight, Math.max(80, spaceBelow));
        }
      }

      setLayout({
        style,
        inFocusPage: Boolean(anchor.closest(".app-focus-page")),
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, { capture: true, passive: true });
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, anchorRef, menuRef, align, matchWidth, offset, maxHeight]);

  if (!open || typeof document === "undefined") return null;

  const classes = [
    standardUi ? "app-standard-ui" : "",
    layout?.inFocusPage ? "app-focus-page" : "",
    "fixed z-[110] flex flex-col",
  ].filter(Boolean).join(" ");

  const portalTarget = anchorRef.current?.closest<HTMLElement>('[role="dialog"]') ?? document.body;

  return createPortal(
    <div
      data-floating-layer="true"
      className={classes}
      style={layout ? layout.style : { top: -9999, left: -9999, visibility: "hidden" }}
    >
      {children}
    </div>,
    portalTarget,
  );
}
