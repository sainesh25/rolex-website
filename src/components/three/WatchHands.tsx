"use client";

import { useFrame } from "@react-three/fiber";
import { useWatchTime } from "@/hooks/useWatchTime";
import { useExperienceState } from "@/lib/store";
import type { WatchNodes } from "./RolexModel";

const TWO_PI = Math.PI * 2;

/**
 * Drives the hour, minute, seconds hands and the date disc from the user's
 * local time (plus the optional time-setting offset). Logic-only component.
 */
export function WatchHands({ nodes }: { nodes: WatchNodes }) {
  const offsetMinutes = useExperienceState((s) => s.timeOffsetMinutes);
  const angles = useWatchTime(offsetMinutes, { sweeping: true });

  useFrame(() => {
    const a = angles.current;
    if (nodes.hourHand) nodes.hourHand.rotation.z = -a.hour;
    if (nodes.minuteHand) nodes.minuteHand.rotation.z = -a.minute;
    if (nodes.secondHand) nodes.secondHand.rotation.z = -a.second;
    if (nodes.dateWheel) {
      nodes.dateWheel.rotation.z = ((a.date - 1) / 31) * TWO_PI - Math.PI / 2;
    }
  });

  return null;
}
