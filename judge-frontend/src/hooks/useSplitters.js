import { useEffect, useRef, useState } from "react";

export function useSplitters(initialLeft = 42, initialHeight = 60) {
  const [leftWidth, setLeftWidth] = useState(initialLeft);
  const [editorHeight, setEditorHeight] = useState(initialHeight);
  const isDraggingH = useRef(false);
  const isDraggingV = useRef(false);
  const containerRef = useRef(null);
  const rightPaneRef = useRef(null);

  useEffect(() => {
    const onMove = (e) => {
      if (isDraggingH.current && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        if (pct > 18 && pct < 72) setLeftWidth(pct);
      }
      if (isDraggingV.current && rightPaneRef.current) {
        const rect = rightPaneRef.current.getBoundingClientRect();
        const pct = ((e.clientY - rect.top) / rect.height) * 100;
        if (pct > 20 && pct < 85) setEditorHeight(pct);
      }
    };
    const onUp = () => {
      isDraggingH.current = false;
      isDraggingV.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const startDragH = () => {
    isDraggingH.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  const startDragV = () => {
    isDraggingV.current = true;
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
  };

  return {
    leftWidth,
    editorHeight,
    containerRef,
    rightPaneRef,
    startDragH,
    startDragV,
  };
}
