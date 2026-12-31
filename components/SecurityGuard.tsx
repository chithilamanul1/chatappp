"use client";

import { useEffect, useRef } from "react";

export default function SecurityGuard() {
  const alertedRef = useRef(false);

  useEffect(() => {
    const triggerTamper = (reason: string) => {
      if (alertedRef.current) return;
      alertedRef.current = true;

      let redirected = false;
      const doRedirect = (target: string) => {
        if (redirected) return;
        redirected = true;
        try {
          document.body.innerHTML = "";
          window.location.replace(target);
        } catch {}
      };

      // Immediately blank the screen before the server responds
      try {
        document.body.innerHTML = "";
      } catch {}

      // Fallback redirect if network request hangs
      const timer = window.setTimeout(() => doRedirect("about:blank"), 600);

      try {
        fetch("/api/security/tamper-alert", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ reason }),
        })
          .then((r) => r.json())
          .then((data) => {
            window.clearTimeout(timer);
            const target =
              typeof data?.redirect === "string" && data.redirect.startsWith("https://")
                ? data.redirect
                : "about:blank";
            doRedirect(target);
          })
          .catch(() => {
            window.clearTimeout(timer);
            doRedirect("about:blank");
          });
      } catch {
        window.clearTimeout(timer);
        doRedirect("about:blank");
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrMeta = e.ctrlKey || e.metaKey;
      const isShift = e.shiftKey;
      const isAlt = e.altKey;
      const key = (e.key || "").toUpperCase();

      if (e.key === "F12") {
        e.preventDefault();
        e.stopPropagation();
        triggerTamper("F12 pressed");
        return false;
      }

      if (isCtrlOrMeta && isShift && ["I", "J", "C", "K", "E"].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerTamper(`Shortcut: Ctrl+Shift+${key}`);
        return false;
      }

      if (isCtrlOrMeta && isAlt && ["I", "J", "C", "K", "U"].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerTamper(`Shortcut: Cmd+Option+${key}`);
        return false;
      }

      if (isCtrlOrMeta && key === "U") {
        e.preventDefault();
        e.stopPropagation();
        triggerTamper("Ctrl+U pressed");
        return false;
      }

      if (isCtrlOrMeta && key === "S") {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
      return false;
    };

    const handleSelectStart = (e: Event) => {
      const target = e.target as HTMLElement | null;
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

    const checkDimensions = () => {
      if (alertedRef.current) return;
      const widthDiff = window.outerWidth - window.innerWidth;
      const heightDiff = window.outerHeight - window.innerHeight;
      if (widthDiff > 160 || heightDiff > 160) {
        triggerTamper("Docked window differential detected");
      }
    };

    const trapInterval = setInterval(() => {
      if (alertedRef.current) return;
      checkDimensions();

      const start = performance.now();
      try {
        Function("debugger")();
      } catch {}
      const elapsed = performance.now() - start;

      if (elapsed > 100) {
        triggerTamper("Runtime inspection pause detected");
      }
    }, 1200);

    return () => {
      window.removeEventListener("contextmenu", handleContextMenu, { capture: true });
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
      window.removeEventListener("dragstart", handleDragStart, { capture: true });
      document.removeEventListener("selectstart", handleSelectStart, { capture: true });
      clearInterval(trapInterval);
    };
  }, []);

  return null;
}
