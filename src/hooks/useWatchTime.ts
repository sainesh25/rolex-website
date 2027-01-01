"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";

export interface WatchTimeAngles {
  /** Radians, clockwise from 12 o'clock. */
  hour: number;
  minute: number;
  second: number;
  /** Day of month (1-31) shown in the date window. */
  date: number;
  hours24: number;
  minutes: number;
  seconds: number;
}

const TWO_PI = Math.PI * 2;

/**
 * Mechanical sweep: 28,800 vph = 8 beats per second, so the seconds hand
 * advances in 1/8 s increments like a real calibre instead of a quartz tick.
 */
export function computeWatchAngles(time: Date, sweeping = true): WatchTimeAngles {
  const seconds = time.getSeconds();
  const ms = time.getMilliseconds();
  const secFloat = seconds + ms / 1000;
  const secondValue = sweeping ? Math.floor(secFloat * 8) / 8 : Math.floor(secFloat);
  const minutes = time.getMinutes();
  const hours = time.getHours();

  const secondAngle = (secondValue / 60) * TWO_PI;
  const minuteAngle = ((minutes + secFloat / 60) / 60) * TWO_PI;
  const hourAngle = (((hours % 12) + minutes / 60 + secFloat / 3600) / 12) * TWO_PI;

  return {
    hour: hourAngle,
    minute: minuteAngle,
    second: secondAngle,
    date: time.getDate(),
    hours24: hours,
    minutes,
    seconds,
  };
}

/**
 * Live watch time driven by the browser Date API and R3F's useFrame.
 * `offsetMinutes` shifts the displayed time (interactive time-setting mode).
 */
export function useWatchTime(
  offsetMinutes: number,
  options: { sweeping?: boolean; onTick?: (angles: WatchTimeAngles) => void } = {},
) {
  const angles = useRef<WatchTimeAngles>(computeWatchAngles(new Date(), true));
  const opts = useRef(options);
  opts.current = options;
  const offsetRef = useRef(offsetMinutes);
  offsetRef.current = offsetMinutes;

  useFrame(() => {
    const now = new Date(Date.now() + offsetRef.current * 60000);
    const next = computeWatchAngles(now, opts.current.sweeping ?? true);
    angles.current = next;
    opts.current.onTick?.(next);
  });

  return angles;
}

/** Non-animated snapshot for UI readouts (updates once per second). */
export function useWatchTimeSnapshot(offsetMinutes: number, tick: number): WatchTimeAngles {
  return useMemo(() => {
    void tick;
    return computeWatchAngles(new Date(Date.now() + offsetMinutes * 60000), false);
  }, [offsetMinutes, tick]);
}
