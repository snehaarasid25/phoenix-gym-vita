/**
 * Gym house rules (shown on About / FAQ).
 * Owner-managed in /admin → Rules (Supabase table `gym_rules`), else the built-in list below.
 */
import { remote } from './remote'

export interface GymRule {
  id: string
  text: string
  icon: string | null
}

const builtIn: GymRule[] = [
  { id: 'clean-shoes',    text: 'Separate clean shoes are a must',                                      icon: 'Sneaker' },
  { id: 'napkin',         text: 'Always use a napkin',                                                  icon: 'HandWaving' },
  { id: 'rerack-weights', text: 'Put weights back where you picked them from',                         icon: 'Barbell' },
  { id: 'no-smoking',     text: 'No smoking or tobacco',                                               icon: 'Prohibit' },
  { id: 'no-steroids',    text: 'No steroids allowed',                                                 icon: 'Pill' },
  { id: 'respect-women',  text: 'Any misbehaviour, especially with women, leads to suspension or termination of membership', icon: 'ShieldWarning' },
]

export const rules: GymRule[] = remote.rules?.length
  ? remote.rules.map((r) => ({ id: r.id, text: r.text, icon: r.icon }))
  : builtIn
