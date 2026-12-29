"use client";

import { useEffect, useRef } from "react";

interface SecurityGuardProps {
  onTamperDetected?: (reason: string) => void;
}

export default function SecurityGuard({ onTamperDetected }: SecurityGuardProps) {
  const alertedRef = useRef(false);

  useEffect(() => {
    const triggerTamper = (reason: string) => {
      if (alertedRef.current) return;
      alertedRef.current = true;

      // 1. Send alert to Discord via backend API
      try {
        fetch("/api/security/tamper-alert", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ reason }),
        }).catch(() => {});
      } catch {}

      // 2. Notify parent component (e.g. to lock or sign out)
      onTamperDetected?.(reason);

      // 3. Immediately replace document and redirect to OpenLibrary
      try {
        if (typeof window !== "undefined") {
          document.body.innerHTML =
            '<div style="background:#111;color:#aaa;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;">Redirecting to secure library catalog...</div>';
          window.location.replace("https://openlibrary.org");
        }
      } catch {}
    };

    // 1. Disable Right-Click Context Menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };

    // 2. Disable DevTools Shortcuts
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrMeta = e.ctrlKey || e.metaKey;
      const isShift = e.shiftKey;
      const isAlt = e.altKey;
      const key = (e.key || "").toUpperCase();

      // F12
      if (e.key === "F12") {
        e.preventDefault();
        e.stopPropagation();
        triggerTamper("F12 pressed");
        return false;
      }

      // Ctrl+Shift+I / J / C / K / E (Inspect, Console, Element, Network)
      if (isCtrlOrMeta && isShift && ["I", "J", "C", "K", "E"].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerTamper(`DevTools shortcut: Ctrl+Shift+${key}`);
        return false;
      }

      // Mac Cmd+Option+I / J / C / K / U
      if (isCtrlOrMeta && isAlt && ["I", "J", "C", "K", "U"].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerTamper(`DevTools shortcut: Cmd+Option+${key}`);
        return false;
      }

      // Ctrl+U (View Source)
      if (isCtrlOrMeta && key === "U") {
        e.preventDefault();
        e.stopPropagation();
        triggerTamper("Ctrl+U (View Source) pressed");
        return false;
      }

      // Ctrl+S (Save Page)
      if (isCtrlOrMeta && key === "S") {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    // 3. Disable Dragging & Copying
    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
      return false;
    };

    const handleSelectStart = (e: Event) => {
      const target = e.target as HTMLElement | null;
      // Allow selection inside normal text/password inputs
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return true;
      }
      e.preventDefault();
      return false;
    };

    window.addEventListener("contextmenu", handleContextMenu, { capture: true });
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    window.addEventListener("dragstart", handleDragStart, { capture: true });
    document.addEventListener("selectstart", handleSelectStart, { capture: true });

    // 4. Sterilize and Trap Console
    try {
      const noop = () => {};
      console.log = noop;
      console.warn = noop;
      console.error = noop;
      console.info = noop;
      console.debug = noop;
      console.table = noop;
      console.clear = noop;
      console.dir = noop;
    } catch {}

    // 5. Detect DevTools via Window Dimension Differential
    const checkDimensions = () => {
      if (alertedRef.current) return;
      const widthDiff = window.outerWidth - window.innerWidth;
      const heightDiff = window.outerHeight - window.innerHeight;
      // Normal browser chrome is rarely > 160px unless docked DevTools is open
      if (widthDiff > 160 || heightDiff > 160) {
        triggerTamper("DevTools docked window detected");
      }
    };

    // 6. Anti-Debugger / Timing Trap Loop
    const debuggerInterval = setInterval(() => {
      if (alertedRef.current) return;
      checkDimensions();

      const start = performance.now();
      try {
        // Trigger debugger statement
        Function("debugger")();
      } catch {}
      const elapsed = performance.now() - start;

      // If DevTools is open, the debugger halts execution, making elapsed > 100ms
      if (elapsed > 100) {
        triggerTamper("Debugger breakpoint halted execution (DevTools active)");
      }
    }, 1200);

    return () => {
      window.removeEventListener("contextmenu", handleContextMenu, { capture: true });
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
      window.removeEventListener("dragstart", handleDragStart, { capture: true });
      document.removeEventListener("selectstart", handleSelectStart, { capture: true });
      clearInterval(debuggerInterval);
    };
  }, [onTamperDetected]);

  return null;
}
