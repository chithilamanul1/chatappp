"use client";

import { useEffect } from "react";

interface SecurityGuardProps {
  onTamperDetected?: () => void;
}

export default function SecurityGuard({ onTamperDetected }: SecurityGuardProps) {
  useEffect(() => {
    // 1. Disable Right-Click Context Menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      return false;
    };

    // 2. Disable DevTools and Source Viewing Keyboard Shortcuts
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrMeta = e.ctrlKey || e.metaKey;
      const isShift = e.shiftKey;
      const isAlt = e.altKey;
      const key = e.key.toUpperCase();

      // F12
      if (e.key === "F12") {
        e.preventDefault();
        e.stopPropagation();
        onTamperDetected?.();
        return false;
      }

      // Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C (Inspect, Console, Element Picker)
      // Mac equivalents: Cmd+Option+I, Cmd+Option+J, Cmd+Option+C
      if (
        (isCtrlOrMeta && isShift && (key === "I" || key === "J" || key === "C")) ||
        (isCtrlOrMeta && isAlt && (key === "I" || key === "J" || key === "C"))
      ) {
        e.preventDefault();
        e.stopPropagation();
        onTamperDetected?.();
        return false;
      }

      // Ctrl+U (View Source)
      if (isCtrlOrMeta && key === "U") {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Ctrl+S (Save Page)
      if (isCtrlOrMeta && key === "S") {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    // 3. Disable Dragging of any elements
    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
      return false;
    };

    window.addEventListener("contextmenu", handleContextMenu, { capture: true });
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    window.addEventListener("dragstart", handleDragStart, { capture: true });

    // 4. Console Sterilization
    const originalConsole = {
      log: console.log,
      warn: console.warn,
      error: console.error,
      info: console.info,
      debug: console.debug,
      table: console.table,
      clear: console.clear,
    };

    try {
      const noop = () => {};
      console.log = noop;
      console.warn = noop;
      console.error = noop;
      console.info = noop;
      console.debug = noop;
      console.table = noop;
      console.clear = noop;
    } catch {
      // Ignore if browser restricts console overriding
    }

    // 5. Anti-Debugger / DevTools Detection Loop
    let devToolsAlerted = false;
    const checkDevTools = () => {
      if (devToolsAlerted) return;

      // Threshold check for docked DevTools
      const widthThreshold = window.outerWidth - window.innerWidth > 160;
      const heightThreshold = window.outerHeight - window.innerHeight > 160;

      if (widthThreshold || heightThreshold) {
        devToolsAlerted = true;
        onTamperDetected?.();
        return;
      }

      // Timing check with debugger statement
      const start = performance.now();
      try {
        // Trigger debugger evaluation without throwing syntax errors
        Function("debugger")();
      } catch {
        // Ignore
      }
      const duration = performance.now() - start;
      if (duration > 100) {
        // DevTools paused execution via debugger
        devToolsAlerted = true;
        onTamperDetected?.();
      }
    };

    const interval = setInterval(checkDevTools, 2000);

    return () => {
      window.removeEventListener("contextmenu", handleContextMenu, { capture: true });
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
      window.removeEventListener("dragstart", handleDragStart, { capture: true });
      clearInterval(interval);

      // Restore console on unmount
      try {
        console.log = originalConsole.log;
        console.warn = originalConsole.warn;
        console.error = originalConsole.error;
        console.info = originalConsole.info;
        console.debug = originalConsole.debug;
        console.table = originalConsole.table;
        console.clear = originalConsole.clear;
      } catch {
        // Ignore
      }
    };
  }, [onTamperDetected]);

  return null;
}
