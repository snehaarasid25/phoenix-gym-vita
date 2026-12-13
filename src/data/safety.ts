/**
 * Safety & technology features (CCTV, first-aid, app, sanitisation, music & ambience).
 * Owner-managed in /admin → Safety (Supabase table `safety_features`), else the built-in list below.
 */
import { remote } from './remote'

export interface SafetyFeature {
  id: string
  title: string
  icon: string | null
}

const builtIn: SafetyFeature[] = [
  { id: 'cctv',           title: '24×7 CCTV Surveillance',                 icon: 'VideoCamera' },
  { id: 'first-aid',      title: 'First-Aid Kit & Emergency Medical Kit',  icon: 'FirstAid' },
  { id: 'gym-app',        title: 'Gym Application & Mobile App Facility',  icon: 'DeviceMobile' },
  { id: 'sanitisation',   title: 'Weekly Sanitization of Gym Equipment',   icon: 'SprayBottle' },
  { id: 'music-ambience', title: 'Premium Music & Ambience',               icon: 'MusicNote' },
]

export const safety: SafetyFeature[] = remote.safety?.length
  ? remote.safety.map((s) => ({ id: s.id, title: s.title, icon: s.icon }))
  : builtIn
