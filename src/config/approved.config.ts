// Devices this install may control from the start, by service, without ticking them in Settings → Permissions.
// Empty for a new install: everyone approves their own devices in Settings → Permissions. Your own list can live in
// src/config.local/approved.config.ts (private, never shared), which wins over this file.
// Example: { 'light.turn_on': ['light.kitchen'], 'light.turn_off': ['light.kitchen'] }
export const approved: Record<string, readonly string[]> = {}
