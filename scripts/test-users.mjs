// Create (or reset) the test accounts used for manual checking.
//
//   npm run test-users            create the accounts, or reset their passwords
//   npm run test-users -- --delete   remove them
//
// Accounts (emails can be overridden in .env.local):
//   TEST_CUSTOMER_EMAIL  role "customer" — for shopping and checkout
//   TEST_ADMIN_EMAIL     role "admin"    — for the admin pages
//
// Passwords: if TEST_CUSTOMER_PASSWORD / TEST_ADMIN_PASSWORD are missing from
// .env.local, a random one is generated and appended there. Passwords are
// never printed. .env.local is git-ignored; never put them in .env.example.
//
// Uses SUPABASE_SERVICE_ROLE_KEY, so this talks to the project in
// .env.local — currently the live one. Run only from a trusted machine.

import { readFileSync, appendFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { parseEnv } from 'node:util'
import { createClient } from '@supabase/supabase-js'

const ENV_FILE = new URL('../.env.local', import.meta.url)

// util.parseEnv follows dotenv rules (quotes, inline "# comments"), like Next.js.
function readEnv() {
  return parseEnv(readFileSync(ENV_FILE, 'utf8'))
}

function ensureEnv(env, key, makeValue) {
  if (env[key]) return env[key]
  const value = makeValue()
  const raw = readFileSync(ENV_FILE, 'utf8')
  appendFileSync(ENV_FILE, `${raw.endsWith('\n') ? '' : '\n'}${key}=${value}\n`)
  env[key] = value
  console.log(`  added ${key} to .env.local`)
  return value
}

const newPassword = () => randomBytes(18).toString('base64url') // 24 chars

const env = readEnv()
const url = env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local')
  process.exit(1)
}
const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })

const ACCOUNTS = [
  { role: 'customer', name: 'Test Customer', emailKey: 'TEST_CUSTOMER_EMAIL', passwordKey: 'TEST_CUSTOMER_PASSWORD', defaultEmail: 'test-customer@herbixe.test' },
  { role: 'admin',    name: 'Test Admin',    emailKey: 'TEST_ADMIN_EMAIL',    passwordKey: 'TEST_ADMIN_PASSWORD',    defaultEmail: 'test-admin@herbixe.test' },
]

async function findUserByEmail(email) {
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    const user = data.users.find(u => u.email?.toLowerCase() === email.toLowerCase())
    if (user) return user
    if (data.users.length < 1000) return null
  }
}

async function upsertAccount(account) {
  const email = ensureEnv(env, account.emailKey, () => account.defaultEmail)
  const password = ensureEnv(env, account.passwordKey, newPassword)

  let user = await findUserByEmail(email)
  if (user) {
    const { error } = await db.auth.admin.updateUserById(user.id, { password, email_confirm: true })
    if (error) throw error
    console.log(`  ${email}: exists, password reset to the .env.local value`)
  } else {
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name: account.name },
    })
    if (error) throw error
    user = data.user
    console.log(`  ${email}: created`)
  }

  // The sign-up trigger creates profiles with role 'customer'; set the role.
  const { error: profileError } = await db.from('profiles')
    .upsert({ id: user.id, email, role: account.role }, { onConflict: 'id' })
  if (profileError) throw profileError

  // Create the customers row now so the first sign-in doesn't send a
  // welcome email to the test address.
  const { error: customerError } = await db.from('customers')
    .upsert({ id: user.id, name: account.name }, { onConflict: 'id', ignoreDuplicates: true })
  if (customerError) throw customerError

  console.log(`  ${email}: role = ${account.role}`)
}

async function deleteAccount(account) {
  const email = env[account.emailKey] || account.defaultEmail
  const user = await findUserByEmail(email)
  if (!user) { console.log(`  ${email}: not found`); return }
  // profiles, customers and addresses are removed with the user (on delete
  // cascade). orders and reviews are not: if the test user has any, the
  // delete fails until those rows are removed or detached.
  const { error } = await db.auth.admin.deleteUser(user.id)
  if (error) {
    throw new Error(`${email}: ${error.message} (if this user has orders or reviews, remove those first)`)
  }
  console.log(`  ${email}: deleted`)
}

const remove = process.argv.includes('--delete')
console.log(`${remove ? 'Deleting' : 'Creating'} test users on ${new URL(url).host}`)
try {
  for (const account of ACCOUNTS) await (remove ? deleteAccount(account) : upsertAccount(account))
  console.log('Done.')
} catch (err) {
  console.error('Failed:', err.message ?? err)
  process.exit(1)
}
