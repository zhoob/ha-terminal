// The health check card's options (user 2026-11-18), set in its card window and saved on the card (opts.doctor).
// "Only what needs a look" stays in the line (doctor -q), so typing still works.
import type { Limits } from './doctorChecks'

export type DoctorOpts = {
  /** Sections left out (by title: home assistant, backups, z-wave, batteries, your devices, network). */
  hide?: string[]
  /** One summary line ("✗ 3 problems · 2 warnings"), for a dock; default the full list. */
  summary?: boolean
  /** The hint under a check (default shown). */
  hints?: boolean
  /** Your own limits; anything not set uses the defaults. */
  limits?: Partial<Pick<Limits, 'batteryWarn' | 'minDiskGiB' | 'backupMaxAgeHours' | 'minDownMbps'>>
}

export const LIMIT_CHOICES: { k: keyof NonNullable<DoctorOpts['limits']>; label: string; unit: string; values: number[] }[] = [
  { k: 'batteryWarn', label: 'Low battery below', unit: '%', values: [10, 20, 30, 50] },
  { k: 'minDiskGiB', label: 'Low disk below', unit: ' GiB', values: [5, 10, 20, 50] },
  { k: 'backupMaxAgeHours', label: 'Backup too old after', unit: 'h', values: [24, 48, 72, 168] },
  { k: 'minDownMbps', label: 'Slow internet below', unit: ' Mbps', values: [10, 20, 50, 100] },
]
