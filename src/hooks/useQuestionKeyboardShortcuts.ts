import { useEffect, useRef, type RefObject } from "react";

export type KeyboardNextTrigger = "enter" | "arrow_right";

interface UseQuestionKeyboardShortcutsOptions {
  enabled: boolean;
  containerRef?: RefObject<HTMLElement | null>;
  onSelectDigit?: (digit: number) => boolean | void;
  onPrevious?: () => void;
  onNext?: (trigger: KeyboardNextTrigger) => void;
  onToggleAnswer?: () => void;
  onToggleBookmark?: () => void;
}

const EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';
const INTERACTIVE_ENTER_SELECTOR = 'a[href], summary, [role="link"], button, [role="button"]';
const SELECTED_SOLVE_CHOICE_SELECTOR = 'button.app-study-option[aria-pressed="true"]';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return Boolean(target.closest(EDITABLE_SELECTOR));
}

function shouldIgnoreEnterTarget(target: EventTarget | null): boolean {
  const element = target instanceof HTMLElement
    ? target
    : document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  if (!element) return false;
  const interactive = element.closest(INTERACTIVE_ENTER_SELECTOR);
  if (!interactive) return false;
  if (interactive.matches(SELECTED_SOLVE_CHOICE_SELECTOR)) {
    return false;
  }
  return true;
}

function blurFocusedButton() {
  const active = document.activeElement;
  if (active instanceof HTMLButtonElement) {
    active.blur();
  }
}

export function useQuestionKeyboardShortcuts({
  enabled,
  containerRef,
  onSelectDigit,
  onPrevious,
  onNext,
  onToggleAnswer,
  onToggleBookmark,
}: UseQuestionKeyboardShortcutsOptions) {
  const handlersRef = useRef({ onSelectDigit, onPrevious, onNext, onToggleAnswer, onToggleBookmark });
  handlersRef.current = { onSelectDigit, onPrevious, onNext, onToggleAnswer, onToggleBookmark };

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (containerRef?.current?.closest("[inert]")) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (isEditableElement(event.target) || isEditableElement(document.activeElement)) return;

      const {
        onSelectDigit: selectDigit,
        onPrevious: goPrevious,
        onNext: goNext,
        onToggleAnswer: toggleAnswer,
        onToggleBookmark: toggleBookmark,
      } = handlersRef.current;

      if (/^[1-5]$/.test(event.key)) {
        if (event.repeat || !selectDigit) return;
        const handled = selectDigit(Number(event.key));
        if (handled !== false) {
          event.preventDefault();
          blurFocusedButton();
        }
        return;
      }

      if (event.code === "KeyQ" || event.key.toLowerCase() === "q") {
        if (event.repeat || !toggleAnswer) return;
        event.preventDefault();
        blurFocusedButton();
        toggleAnswer();
        return;
      }

      if (event.code === "KeyW" || event.key.toLowerCase() === "w") {
        if (event.repeat || !toggleBookmark) return;
        event.preventDefault();
        blurFocusedButton();
        toggleBookmark();
        return;
      }

      if (event.key === "ArrowLeft") {
        if (!goPrevious) return;
        event.preventDefault();
        blurFocusedButton();
        goPrevious();
        return;
      }

      if (event.key === "ArrowRight") {
        if (!goNext) return;
        event.preventDefault();
        blurFocusedButton();
        goNext("arrow_right");
        return;
      }

      if (event.key === "Enter") {
        if (event.repeat || !goNext || shouldIgnoreEnterTarget(event.target)) return;
        event.preventDefault();
        blurFocusedButton();
        goNext("enter");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled, containerRef]);
}
