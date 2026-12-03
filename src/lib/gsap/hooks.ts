"use client";

import { type RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from "./motion";

gsap.registerPlugin(useGSAP);

/**
 * Animasi masuk halaman yang halus (y: 6 -> 0, opacity: 0 -> 1, 0.25s power2.out).
 */
export function usePageEntrance(
  scopeRef: RefObject<HTMLElement | null>,
  dependencies: unknown[] = []
) {
  useGSAP(
    () => {
      const scope = scopeRef.current;
      if (!scope || prefersReducedMotion()) return;

      const targets = scope.querySelectorAll<HTMLElement>('[data-gsap="enter"]');
      const animTargets = targets.length > 0 ? targets : [scope];

      gsap.fromTo(
        animTargets,
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: MOTION_DURATION.base,
          ease: MOTION_EASE.enter,
          stagger: targets.length > 1 ? MOTION_STAGGER.tight : 0,
          clearProps: "transform,opacity",
        }
      );
    },
    { scope: scopeRef, dependencies }
  );
}

/**
 * Animasi stagger ringan untuk daftar, node timeline, atau flowchart.
 */
export function useStaggerList(
  scopeRef: RefObject<HTMLElement | null>,
  selector = '[data-gsap="stagger-item"]',
  dependencies: unknown[] = []
) {
  useGSAP(
    () => {
      const scope = scopeRef.current;
      if (!scope || prefersReducedMotion()) return;

      const items = scope.querySelectorAll<HTMLElement>(selector);
      if (items.length === 0) return;

      gsap.fromTo(
        items,
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: MOTION_DURATION.base,
          ease: MOTION_EASE.snappy,
          stagger: MOTION_STAGGER.normal,
          clearProps: "transform,opacity",
        }
      );
    },
    { scope: scopeRef, dependencies }
  );
}

/**
 * Animasi slide-over drawer yang tenang dan responsif.
 */
export function useDrawerReveal(
  panelRef: RefObject<HTMLElement | null>,
  backdropRef: RefObject<HTMLElement | null>,
  isOpen: boolean
) {
  useGSAP(
    () => {
      if (!isOpen || prefersReducedMotion()) return;

      if (backdropRef.current) {
        gsap.fromTo(
          backdropRef.current,
          { opacity: 0 },
          {
            opacity: 1,
            duration: MOTION_DURATION.fast,
            ease: MOTION_EASE.snappy,
            clearProps: "opacity",
          }
        );
      }

      if (panelRef.current) {
        gsap.fromTo(
          panelRef.current,
          { x: 16, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: MOTION_DURATION.base,
            ease: MOTION_EASE.enter,
            clearProps: "transform,opacity",
          }
        );
      }
    },
    { dependencies: [isOpen] }
  );
}

/**
 * Animasi modal halus tanpa lonjakan skala berlebihan.
 */
export function useModalReveal(
  dialogRef: RefObject<HTMLElement | null>,
  backdropRef: RefObject<HTMLElement | null>,
  isOpen: boolean
) {
  useGSAP(
    () => {
      if (!isOpen || prefersReducedMotion()) return;

      if (backdropRef.current) {
        gsap.fromTo(
          backdropRef.current,
          { opacity: 0 },
          {
            opacity: 1,
            duration: MOTION_DURATION.fast,
            ease: MOTION_EASE.snappy,
            clearProps: "opacity",
          }
        );
      }

      if (dialogRef.current) {
        gsap.fromTo(
          dialogRef.current,
          { opacity: 0, y: 6 },
          {
            opacity: 1,
            y: 0,
            duration: MOTION_DURATION.base,
            ease: MOTION_EASE.enter,
            clearProps: "transform,opacity",
          }
        );
      }
    },
    { dependencies: [isOpen] }
  );
}
