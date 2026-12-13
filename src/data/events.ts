/**
 * Monthly events (trekking, cricket, badminton, challenges, webinars, attendance contests).
 * Owner-managed in /admin → Events (Supabase table `events`), else the built-in list below.
 */
import { remote } from './remote'

export interface GymEvent {
  id: string
  title: string
  description: string | null
  icon: string | null
}

const builtIn: GymEvent[] = [
  { id: 'trekking',            title: 'Trekking',                          description: 'Quarterly group treks around Sangli for a change of scenery, cardio, teamwork and recovery.', icon: 'Mountains' },
  { id: 'cricket',             title: 'Cricket',                           description: 'Friendly gym cricket matches: conditioning dressed up as a weekend game.',                  icon: 'Baseball' },
  { id: 'badminton',           title: 'Badminton',                         description: 'Court sessions for agility, reflex and cross-training.',                                     icon: 'Shuttlecock' },
  { id: 'fitness-challenges',  title: 'Fitness Challenges',                description: 'Monthly challenges (plank, push-up, step counts and more) with small prizes.',             icon: 'Trophy' },
  { id: 'guest-sessions',      title: 'Guest Sessions & Fitness Webinars', description: 'Guest coaches, nutritionists and doctors drop in for live sessions and online webinars.',    icon: 'ChalkboardTeacher' },
  { id: 'attendance-comp',     title: 'Attendance Competitions',           description: 'Show up and win: top attendance each month earns gym gifts.',                               icon: 'Medal' },
]

export const events: GymEvent[] = remote.events?.length
  ? remote.events.map((e) => ({ id: e.id, title: e.title, description: e.description, icon: e.icon }))
  : builtIn
