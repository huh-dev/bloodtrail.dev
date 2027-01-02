'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import { identify, start, stop, type RecorderOptions } from './recorder.ts';
import { mountDashboard, type Dashboard } from './ui/dashboard.ts';
import { mountPlayer, type Player } from './ui/player.ts';
import type { Theme } from './ui/shared.ts';
import type { Recording } from './types.ts';

export interface BloodtrailRecorderProps extends RecorderOptions {
  /** False records nothing, and stops a recording that is going on. Use it for consent. Default true. */
  enabled?: boolean;
}

let stopping: ReturnType<typeof setTimeout> | undefined;

/** Records this browser tab. Render it once, in the layout around the pages you want recorded. */
export function BloodtrailRecorder({ enabled = true, endpoint, user, ask, record, share, atLeast, console: logs }: BloodtrailRecorderProps): null {
  const latest = useRef({ user, record });
  latest.current = { user, record };
  // Written in place, it is another object every time.
  const how = JSON.stringify(record);
  useEffect(() => {
    clearTimeout(stopping);
    if (!enabled) { stop(); return; }
    start({ endpoint, ask, share, atLeast, console: logs, ...latest.current });
    // Not at once: React takes effects down and puts them back while developing, and that is not the end of a visit.
    return () => { stopping = setTimeout(stop, 0); };
  }, [enabled, endpoint, ask, how, share, atLeast, logs]);
  useEffect(() => identify(user), [user]);
  return null;
}

interface Placed { endpoint?: string; theme?: Theme; className?: string; style?: CSSProperties }

export interface ReplayPlayerProps extends Placed {
  /** The id of the visit to play. */
  visit?: string | null;
  /** Or the recording itself, if you already have it. */
  recording?: Recording | null;
}

/** Plays one visit. It fills its height, and is at least 480px high. */
export function ReplayPlayer({ visit = null, recording = null, endpoint, theme = 'auto', className, style }: ReplayPlayerProps) {
  const host = useRef<HTMLDivElement>(null), player = useRef<Player>(null);
  useEffect(() => {
    const mounted = player.current = mountPlayer(host.current!, { endpoint });
    return () => { mounted.destroy(); player.current = null; };
  }, [endpoint]);
  useEffect(() => player.current?.show(recording ?? visit), [recording, visit, endpoint]);
  useEffect(() => player.current?.setTheme(theme), [theme, endpoint]);
  return <div ref={host} className={className} style={style} />;
}

export interface ReplayDashboardProps extends Placed {
  /** The visit to open. Without one it starts at the overview. */
  visit?: string | null;
  /** Called when another visit opens, or none is open any more, for example to keep it in the address. */
  onVisitChange?: (id: string | null) => void;
  /** Where the back button leads, such as `/admin`. Without it there is none. */
  back?: string;
}

/** Every visit, with a player. It fills its height, and is at least 480px high. */
export function ReplayDashboard({ visit = null, onVisitChange, back, endpoint, theme = 'auto', className, style }: ReplayDashboardProps) {
  const host = useRef<HTMLDivElement>(null), dashboard = useRef<Dashboard>(null);
  const latest = useRef({ visit, onVisitChange });
  latest.current = { visit, onVisitChange };
  useEffect(() => {
    const mounted = dashboard.current = mountDashboard(host.current!, { endpoint, back, visit: latest.current.visit, onVisitChange: id => latest.current.onVisitChange?.(id) });
    return () => { mounted.destroy(); dashboard.current = null; };
  }, [endpoint, back]);
  useEffect(() => { if (visit) dashboard.current?.open(visit); }, [visit]);
  useEffect(() => dashboard.current?.setTheme(theme), [theme, endpoint, back]);
  return <div ref={host} className={className} style={style} />;
}
