"use client";

import { useState } from "react";
import { PlanningPanel, type PlanningPanelProps } from "./PlanningPanel";
import { TrackingPanel, type TrackingPanelProps } from "./TrackingPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Controlled (not `defaultValue`-only) specifically so Acompanhar's empty
// state can jump to Planear via a plain callback — a bare TabsTrigger
// rendered outside TabsList throws (Radix's RovingFocusGroup.Item requires
// a RovingFocusGroup.Root ancestor, which only TabsList provides), so that
// jump can't be another TabsTrigger and needs real lifted state instead.
export function PlaneamentoTabs({
  initialTab,
  planningProps,
  trackingProps,
}: {
  initialTab: "planear" | "acompanhar";
  planningProps: PlanningPanelProps;
  trackingProps: Omit<TrackingPanelProps, "onGoToPlanear">;
}) {
  const [tab, setTab] = useState<"planear" | "acompanhar">(initialTab);

  return (
    <Tabs value={tab} onValueChange={(value) => setTab(value as "planear" | "acompanhar")}>
      <TabsList>
        <TabsTrigger value="acompanhar">Acompanhar</TabsTrigger>
        <TabsTrigger value="planear">Planear</TabsTrigger>
      </TabsList>
      <TabsContent value="planear">
        <PlanningPanel {...planningProps} />
      </TabsContent>
      <TabsContent value="acompanhar">
        <TrackingPanel {...trackingProps} onGoToPlanear={() => setTab("planear")} />
      </TabsContent>
    </Tabs>
  );
}
