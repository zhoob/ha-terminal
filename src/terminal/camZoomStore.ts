// Which camera is open full size (CamZoom.tsx draws it).
import { create } from 'zustand'

type Zoom = { stream: string; fallback: string; label: string }
export const useCamZoom = create<{ zoom: Zoom | null; open: (z: Zoom) => void; close: () => void }>((set) => ({
  zoom: null,
  open: (zoom) => set({ zoom }),
  close: () => set({ zoom: null }),
}))
