"use client";

import { Fragment, useMemo, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from "@/lib/gsap/motion";
import { cn } from "@/lib/utils/cn";
import type { P2PDocumentType, P2PStageBucket } from "@/types/sap-tracer";

interface MilestoneProgressProps {
  stages: P2PStageBucket[];
  traceVersion: number;
}

type MilestoneState = "completed" | "in_progress" | "skipped";

interface ComputedMilestone {
  docType: P2PDocumentType;
  stepNumber: number;
  shortLabel: string;
  state: MilestoneState;
  stateLabel: string;
  docCount: number;
}

const SHORT_LABELS: Record<P2PDocumentType, string> = {
  PR: "PR",
  PO: "PO",
  GRPO: "GRPO",
  AP_INVOICE: "A/P Invoice",
};

export function MilestoneProgress({
  stages,
  traceVersion,
}: MilestoneProgressProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const { milestones, summaryText } = useMemo(() => {
    const items: ComputedMilestone[] = stages.map((stage, idx) => {
      const activeDocs = stage.documents.filter((d) => d.status !== "canceled");
      const hasOpen = activeDocs.some((d) => d.status === "open");
      const hasClosed = activeDocs.some((d) => d.status === "closed");
      const canceledOnly =
        stage.documents.length > 0 && activeDocs.length === 0;

      let state: MilestoneState = "skipped";
      let stateLabel = canceledOnly ? "Dibatalkan" : "Dilewati";

      if (hasOpen) {
        state = "in_progress";
        stateLabel = "Terbuka";
      } else if (hasClosed) {
        state = "completed";
        stateLabel = "Selesai";
      }

      return {
        docType: stage.docType,
        stepNumber: idx + 1,
        shortLabel: SHORT_LABELS[stage.docType],
        state,
        stateLabel,
        docCount: stage.documents.length,
      };
    });

    const filledStages = items.filter((m) => m.state !== "skipped");
    const filledCount = filledStages.length;
    const totalStages = items.length;
    const lastFilled = filledStages[filledStages.length - 1];

    let text = `Status Alur: Belum ada dokumen aktif (0/${totalStages} Tahap Terisi)`;
    if (lastFilled) {
      const actionVerb =
        lastFilled.state === "in_progress"
          ? "Sedang Berjalan"
          : lastFilled.docType === "AP_INVOICE"
            ? "Selesai"
            : "Tercatat";
      text = `Status Alur: ${actionVerb} di ${lastFilled.shortLabel} (${filledCount}/${totalStages} Tahap Terisi)`;
    }

    return { milestones: items, summaryText: text };
  }, [stages]);

  useGSAP(
    () => {
      const scope = containerRef.current;
      if (!scope || prefersReducedMotion()) return;

      const nodes = scope.querySelectorAll<HTMLElement>(
        '[data-gsap="milestone-node"]'
      );
      const connectors = scope.querySelectorAll<HTMLElement>(
        '[data-gsap="milestone-connector"]'
      );

      if (nodes.length > 0) {
        gsap.fromTo(
          nodes,
          { opacity: 0, y: 6 },
          {
            opacity: 1,
            y: 0,
            duration: MOTION_DURATION.base,
            ease: MOTION_EASE.enter,
            stagger: MOTION_STAGGER.normal,
            clearProps: "transform,opacity",
          }
        );
      }

      if (connectors.length > 0) {
        gsap.fromTo(
          connectors,
          { scaleX: 0, transformOrigin: "left center" },
          {
            scaleX: 1,
            duration: MOTION_DURATION.base,
            ease: MOTION_EASE.snappy,
            stagger: MOTION_STAGGER.normal,
            clearProps: "transform",
          }
        );
      }
    },
    { scope: containerRef, dependencies: [traceVersion] }
  );

  return (
    <div
      ref={containerRef}
      className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white px-5 py-3.5 dark:border-white/[0.06] dark:bg-zinc-900/50 lg:flex-row lg:items-center lg:justify-between"
    >
      {/* Stepper Horizontal */}
      <div className="flex flex-1 items-center overflow-x-auto pb-1 lg:pb-0">
        <div className="flex min-w-[520px] flex-1 items-center">
          {milestones.map((item, idx) => {
            const nextItem = milestones[idx + 1];
            const connectorFilled =
              item.state !== "skipped" &&
              nextItem &&
              nextItem.state !== "skipped";

            return (
              <Fragment key={item.docType}>
                <div
                  data-gsap="milestone-node"
                  className="flex shrink-0 items-center gap-2.5"
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      item.state === "completed" && "bg-emerald-500",
                      item.state === "in_progress" && "bg-sky-500",
                      item.state === "skipped" &&
                        "bg-zinc-300 dark:bg-zinc-700"
                    )}
                  />
                  <div className="flex items-baseline gap-1.5 text-xs">
                    <span className="font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                      {item.stepNumber}. {item.shortLabel}
                    </span>
                    <span
                      className={cn(
                        "text-[11px] tabular-nums",
                        item.state === "completed" &&
                          "text-emerald-600 dark:text-emerald-400",
                        item.state === "in_progress" &&
                          "text-sky-600 dark:text-sky-400",
                        item.state === "skipped" &&
                          "text-zinc-400 dark:text-zinc-500"
                      )}
                    >
                      {item.stateLabel}
                      {item.docCount > 0 ? ` · ${item.docCount}` : ""}
                    </span>
                  </div>
                </div>

                {idx < milestones.length - 1 && (
                  <div className="mx-3 h-px flex-1 bg-zinc-200 dark:bg-white/[0.06]">
                    <div
                      data-gsap="milestone-connector"
                      className={cn(
                        "h-full w-full",
                        connectorFilled
                          ? "bg-zinc-400 dark:bg-zinc-500"
                          : "bg-transparent"
                      )}
                    />
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Ringkasan Progres */}
      <div className="shrink-0 border-t border-zinc-200 pt-2 text-xs tabular-nums text-zinc-500 dark:border-white/[0.06] dark:text-zinc-400 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
        {summaryText}
      </div>
    </div>
  );
}
