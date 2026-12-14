import { useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { field, supabase } from './client'
import { Field, Panel, SaveBtn, type Notify } from './ContentEditors'

/** Supabase's own wording → plain English for the owner. */
function friendly(message: string) {
  const m = message.toLowerCase()
  if (m.includes('rate limit') || m.includes('security purposes')) return 'Too many emails were sent recently. Please wait a while (up to an hour) and try again.'
  if (m.includes('different from the old')) return 'Choose a password different from the current one.'
  if (m.includes('already') && m.includes('registered')) return 'That email is already used by another account.'
  if (m.includes('invalid') && m.includes('email')) return 'That email address doesn’t look right.'
  if (m.includes('weak') || m.includes('at least')) return `That password is too weak: ${message}`
  return message
}

/** Account: change the admin sign-in password and email (the same account keeps its admin access). */
export function AccountEditor({ notify }: { notify: Notify }) {
  const [user, setUser] = useState<User | null>(null)
  useEffect(() => {
    supabase!.auth.getUser().then(({ data }) => setUser(data.user))
    const { data } = supabase!.auth.onAuthStateChange((_e, s) => s && setUser(s.user))
    return () => data.subscription.unsubscribe()
  }, [])

  /* ── Password ── */
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (next.length < 8) return notify('Use at least 8 characters for the new password.', true)
    if (next !== again) return notify('The two new passwords don’t match.', true)
    setPwBusy(true)
    // Re-check the current password first, so an unattended signed-in device can't be used to take over the account
    const check = await supabase!.auth.signInWithPassword({ email: user!.email!, password: current })
    if (check.error) {
      setPwBusy(false)
      return notify('Your current password is incorrect.', true)
    }
    const { error } = await supabase!.auth.updateUser({ password: next })
    setPwBusy(false)
    if (error) return notify(friendly(error.message), true)
    setCurrent('')
    setNext('')
    setAgain('')
    notify('Password changed. Use the new password next time you sign in.')
  }

  /* ── Email ── */
  const [email, setEmail] = useState('')
  const [emailPw, setEmailPw] = useState('')
  const [emBusy, setEmBusy] = useState(false)
  const changeEmail = async (e: FormEvent) => {
    e.preventDefault()
    const to = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return notify('Enter a valid email address.', true)
    if (to === user?.email?.toLowerCase()) return notify('That’s already your sign-in email.', true)
    setEmBusy(true)
    const check = await supabase!.auth.signInWithPassword({ email: user!.email!, password: emailPw })
    if (check.error) {
      setEmBusy(false)
      return notify('Your current password is incorrect.', true)
    }
    const { data, error } = await supabase!.auth.updateUser({ email: to }, { emailRedirectTo: `${window.location.origin}/admin` })
    setEmBusy(false)
    if (error) return notify(friendly(error.message), true)
    setEmailPw('')
    if (data.user) setUser(data.user)
    notify(data.user?.email?.toLowerCase() === to ? 'Email changed. Sign in with the new email from now on.' : 'Almost done: open the confirmation link sent by email (see the note below).')
  }

  if (!user) return <p className="text-sm text-ash-400">Loading…</p>
  return (
    <div className="space-y-4">
      <Panel>
        <p className="text-sm text-ash-400">Signed in as</p>
        <p className="mt-1 text-lg font-semibold break-all text-bone">{user.email}</p>
        {user.new_email && (
          <p className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-100">
            Waiting for confirmation to change to <strong className="break-all">{user.new_email}</strong>. Open the confirmation link sent to that inbox
            {` `}(and to {user.email}, if one arrived there too). Until then, keep signing in with {user.email}.
          </p>
        )}
      </Panel>

      <Panel>
        <h2 className="font-display text-2xl uppercase">Change password</h2>
        <form onSubmit={changePassword} className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Current password" className="sm:col-span-2">
            <input type="password" required autoComplete="current-password" className={field} value={current} onChange={(e) => setCurrent(e.target.value)} />
          </Field>
          <Field label="New password (8+ characters)">
            <input type="password" required minLength={8} autoComplete="new-password" className={field} value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="New password again">
            <input type="password" required autoComplete="new-password" className={field} value={again} onChange={(e) => setAgain(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <SaveBtn onClick={() => undefined} busy={pwBusy} submit>
              Change password
            </SaveBtn>
          </div>
        </form>
      </Panel>

      <Panel>
        <h2 className="font-display text-2xl uppercase">Change sign-in email</h2>
        <p className="mt-2 text-sm text-ash-400">
          Your admin access moves with you to the new email. For safety, Supabase emails a confirmation link before the change happens; open it, then sign in
          with the new email.
        </p>
        <form onSubmit={changeEmail} className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="New email">
            <input type="email" required autoComplete="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
          </Field>
          <Field label="Current password">
            <input type="password" required autoComplete="current-password" className={field} value={emailPw} onChange={(e) => setEmailPw(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <SaveBtn onClick={() => undefined} busy={emBusy} submit>
              Change email
            </SaveBtn>
          </div>
        </form>
      </Panel>
    </div>
  )
}
