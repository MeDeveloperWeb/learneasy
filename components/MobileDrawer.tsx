"use client";

import { SplitScreenContent } from "./SplitScreenContent";
import { useSplitScreen } from "./SplitScreenProvider";
import { useState, useEffect, useRef } from "react";

// Marker stored in history.state for the entry pushed when the drawer opens.
const DRAWER_HISTORY_KEY = "__learneasyDrawer";

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  contentType: 'iframe' | 'pdf' | 'image' | 'text' | null;
  iframeUrl: string | null;
  originalUrl: string | null;
  readerUrl: string | null;
  textContent: string | null;
  textTitle: string | null;
  geminiActive?: boolean;
  switchToReaderMode: () => void;
}

export function MobileDrawer({
  isOpen,
  onClose,
  contentType,
  iframeUrl,
  originalUrl,
  readerUrl,
  textContent,
  textTitle,
  geminiActive = false,
  switchToReaderMode,
}: MobileDrawerProps) {
  const [isClosing, setIsClosing] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const startX = useRef<number>(0);
  const currentX = useRef<number>(0);
  const isDragging = useRef<boolean>(false);
  // On the drawing board, horizontal swipes are pen strokes and Escape is an
  // Excalidraw shortcut, so neither should close the drawer.
  const { drawing } = useSplitScreen();
  const gesturesDisabled = drawing !== null;

  // Handle escape key to close drawer
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !gesturesDisabled) {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // Lock body scroll when drawer is open
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, gesturesDisabled]);

  // Focus trap
  useEffect(() => {
    if (!isOpen || !drawerRef.current) return;

    const drawer = drawerRef.current;
    const focusableElements = drawer.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );

    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey && document.activeElement === firstElement) {
        e.preventDefault();
        lastElement?.focus();
      } else if (!e.shiftKey && document.activeElement === lastElement) {
        e.preventDefault();
        firstElement?.focus();
      }
    };

    document.addEventListener('keydown', handleTab);
    return () => document.removeEventListener('keydown', handleTab);
  }, [isOpen]);

  // Animate out, then tell the parent to clear the content. Guarded so the
  // popstate fired by our own history.back() can't schedule a second close.
  const closingRef = useRef(false);
  const animateClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
      closingRef.current = false;
    }, 250); // Match animation duration
  };

  // UI-initiated close (X button, Escape, backdrop, swipe): also drop the
  // history entry pushed on open so the next back press doesn't land on it.
  const handleClose = () => {
    if (window.history.state?.[DRAWER_HISTORY_KEY]) {
      window.history.back();
    }
    animateClose();
  };

  const animateCloseRef = useRef(animateClose);
  animateCloseRef.current = animateClose;

  // The drawer covers the whole screen, so the phone's back button should
  // close it rather than navigate the page underneath. Push a marker entry on
  // open; pressing back pops it and we close instead of leaving the page.
  useEffect(() => {
    if (!isOpen) return;

    // Skip if the marker is already current (Strict Mode re-mount, or the
    // user went forward onto an old marker entry).
    if (!window.history.state?.[DRAWER_HISTORY_KEY]) {
      window.history.pushState({ [DRAWER_HISTORY_KEY]: true }, "");
    }

    const handlePopState = () => {
      if (!window.history.state?.[DRAWER_HISTORY_KEY]) {
        animateCloseRef.current();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isOpen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (gesturesDisabled) return;
    startX.current = e.touches[0].clientX;
    isDragging.current = true;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging.current || !drawerRef.current) return;

    currentX.current = e.touches[0].clientX;
    const diff = currentX.current - startX.current;

    // Only allow swiping right (positive diff)
    if (diff > 0) {
      drawerRef.current.style.transform = `translateX(${diff}px)`;
      drawerRef.current.style.transition = 'none';
    }
  };

  const handleTouchEnd = () => {
    if (!isDragging.current || !drawerRef.current) return;

    const diff = currentX.current - startX.current;

    // Threshold: dismiss if swiped > 100px or > 30% of width
    const threshold = Math.max(100, window.innerWidth * 0.3);

    if (diff > threshold) {
      // Trigger close
      drawerRef.current.style.transition = '';
      handleClose();
    } else {
      // Snap back
      drawerRef.current.style.transform = 'translateX(0)';
      drawerRef.current.style.transition = '';
    }

    isDragging.current = false;
    startX.current = 0;
    currentX.current = 0;
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/40 z-40 ${
          isClosing ? 'opacity-0' : 'animate-fade-in'
        }`}
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className={`fixed top-0 right-0 bottom-0 w-full z-50 bg-white ${
          isClosing ? 'animate-slide-out-right' : 'animate-slide-in-right'
        }`}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Screen reader title */}
        <h2 id="drawer-title" className="sr-only">
          {contentType === 'text' ? textTitle : 'Split screen content'}
        </h2>

        {/* Live region for state changes */}
        <div role="status" aria-live="polite" className="sr-only">
          {isOpen ? 'Split screen drawer opened' : 'Split screen drawer closed'}
        </div>

        {/* Content */}
        <SplitScreenContent
          isMobile={true}
          contentType={contentType}
          iframeUrl={iframeUrl}
          originalUrl={originalUrl}
          readerUrl={readerUrl}
          textContent={textContent}
          textTitle={textTitle}
          geminiActive={geminiActive}
          onClose={handleClose}
          switchToReaderMode={switchToReaderMode}
        />
      </div>
    </>
  );
}
