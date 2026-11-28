import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SettingsState {
  hasCompletedOnboarding: boolean
  voicePlaybackEnabled: boolean
  completeOnboarding: () => void
  resetOnboarding: () => void
  setVoicePlayback: (enabled: boolean) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      hasCompletedOnboarding: false,
      voicePlaybackEnabled: true,
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),
      resetOnboarding: () => set({ hasCompletedOnboarding: false }),
      setVoicePlayback: (enabled) => set({ voicePlaybackEnabled: enabled }),
    }),
    {
      name: 'nammavoice:settings:v1',
    },
  ),
)
