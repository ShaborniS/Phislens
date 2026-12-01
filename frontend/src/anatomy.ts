/** Local, text-only anatomy of an address. It never fetches anything and is NOT the model's verdict:
 * it only shows the reader which part of the text is decoration and which part decides where a link goes. */

export type Flag = { id: string; text: string; level: 'warn' | 'info' }
export type Anatomy = {
  scheme: string
  userinfo: string
  sub: string[]
  name: string
  tld: string
  port: string
  path: string
  isIp: boolean
  decoyBrand: boolean
  flags: Flag[]
}

export const LURES = [
  'login', 'log-in', 'signin', 'sign-in', 'verify', 'verification', 'secure', 'security', 'update', 'account', 'kyc', 'otp',
  'password', 'confirm', 'suspend', 'unlock', 'billing', 'wallet', 'bonus', 'airdrop', 'free', 'gift', 'claim',
]
const BRANDS = ['paypal', 'google', 'amazon', 'apple', 'microsoft', 'netflix', 'facebook', 'instagram', 'whatsapp', 'sbi', 'hdfc', 'icici', 'paytm', 'kiit']
const TWO_LEVEL = new Set(['co', 'com', 'org', 'net', 'ac', 'gov', 'edu', 'nic'])
const ODD_TLDS = new Set(['xyz', 'top', 'icu', 'click', 'online', 'site', 'tk', 'ml', 'ga', 'cf', 'gq', 'rest', 'cfd', 'sbs', 'zip'])

const unleet = (s: string) => s.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's')

export function lureWordsIn(text: string): string[] {
  const t = text.toLowerCase()
  return LURES.filter((w) => t.includes(w))
}

export function anatomize(raw: string): Anatomy | null {
  const input = raw.trim()
  if (!input) return null
  const m = input.match(/^([a-z][a-z0-9+.-]*):\/\/(.*)$/i)
  const scheme = m ? m[1].toLowerCase() : ''
  const rest = m ? m[2] : input
  const cut = rest.search(/[/?#]/)
  let hostport = cut === -1 ? rest : rest.slice(0, cut)
  const path = cut === -1 ? '' : rest.slice(cut)

  let userinfo = ''
  const at = hostport.lastIndexOf('@')
  if (at !== -1) {
    userinfo = hostport.slice(0, at)
    hostport = hostport.slice(at + 1)
  }
  const portMatch = hostport.match(/:(\d{1,5})$/)
  const port = portMatch ? portMatch[1] : ''
  const host = (portMatch ? hostport.slice(0, -portMatch[0].length) : hostport).toLowerCase()
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
  const labels = host.split('.').filter(Boolean)

  let tldLen = 1
  if (labels.length >= 3 && labels[labels.length - 1].length === 2 && TWO_LEVEL.has(labels[labels.length - 2])) tldLen = 2
  const tldLabels = labels.slice(labels.length - tldLen)
  const nameIdx = labels.length - tldLen - 1
  const name = nameIdx >= 0 ? labels[nameIdx] : ''
  const sub = nameIdx > 0 ? labels.slice(0, nameIdx) : []
  const tld = tldLabels.length && nameIdx >= 0 ? tldLabels.join('.') : ''

  const flags: Flag[] = []
  const lower = input.toLowerCase()
  const outsideDomain = `${sub.join('.')} ${path}`.toLowerCase()
  const brandOutside = BRANDS.find((b) => outsideDomain.includes(b) && !name.includes(b))
  const brandInside = BRANDS.find((b) => name.includes(b) && name !== b)
  const lookalike = BRANDS.find((b) => labels.some((l) => !l.includes(b) && unleet(l).includes(b)))

  if (scheme === 'http') flags.push({ id: 'http', text: 'Plain http: the connection is not encrypted.', level: 'info' })
  if (userinfo) flags.push({ id: 'at', text: 'Text before an @ sign can hide where the link really goes.', level: 'warn' })
  if (isIp) flags.push({ id: 'ip', text: 'A raw IP address stands in for a host name.', level: 'warn' })
  if (brandOutside) flags.push({ id: 'brand', text: `The brand “${brandOutside}” is placed outside the domain you would actually visit.`, level: 'warn' })
  if (brandInside) flags.push({ id: 'brand-in', text: `The brand “${brandInside}” is padded with extra words in the domain name.`, level: 'warn' })
  if (lookalike) flags.push({ id: 'look', text: `A look-alike spelling of “${lookalike}” (digits swapped for letters).`, level: 'warn' })
  if (host.includes('xn--')) flags.push({ id: 'puny', text: 'Punycode host: it can imitate letters from other alphabets.', level: 'warn' })
  const lures = lureWordsIn(lower)
  if (lures.length) flags.push({ id: 'lure', text: `Lure words: ${lures.slice(0, 5).join(', ')}.`, level: 'info' })
  if ((host.match(/-/g) ?? []).length >= 3) flags.push({ id: 'hyph', text: 'Many hyphens in the host, a common look-alike trick.', level: 'info' })
  if (sub.length >= 3) flags.push({ id: 'deep', text: 'Many sub-domain levels push the real domain out of sight.', level: 'info' })
  if (ODD_TLDS.has(tldLabels[tldLabels.length - 1] ?? '')) flags.push({ id: 'tld', text: `“.${tldLabels[tldLabels.length - 1]}” is a cheap ending that throwaway sites often use.`, level: 'info' })
  if (input.length > 75) flags.push({ id: 'long', text: 'A very long address can bury the part that matters.', level: 'info' })

  return { scheme, userinfo, sub, name, tld, port, path, isIp, decoyBrand: Boolean(brandOutside), flags }
}

export const SAMPLE_URL = 'paypal.com.secure-verify.xyz/signin'

/** Pressure cues for the email page's live scan. Plain word lists, shown as hints only. */
export const CUES: { id: string; label: string; words: RegExp }[] = [
  { id: 'urgency', label: 'Urgency', words: /\b(urgent|immediately|within \d+ hours?|act now|final notice|expires?|today only|last chance)\b/gi },
  { id: 'credentials', label: 'Credentials', words: /\b(password|verify|log ?in|sign ?in|otp|one-time|pin|kyc|ssn|cvv)\b/gi },
  { id: 'threat', label: 'Threat', words: /\b(suspended|locked|closed|unusual activity|unauthori[sz]ed|blocked|terminated)\b/gi },
  { id: 'reward', label: 'Reward', words: /\b(prize|airdrop|gift|winner|free|bonus|reward|lottery)\b/gi },
  { id: 'payment', label: 'Payment', words: /\b(invoice|payment|refund|wire|bitcoin|crypto|gift card|bank details)\b/gi },
]

export function scanEmail(text: string) {
  const cues = CUES.map((c) => ({ id: c.id, label: c.label, count: (text.match(c.words) ?? []).length })).filter((c) => c.count > 0)
  const links = (text.match(/\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi) ?? []).length
  return { cues, links }
}

export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  if (!pw) return { score: 0, label: '' }
  let s = 0
  if (pw.length >= 8) s++
  if (pw.length >= 12) s++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++
  const score = Math.min(4, Math.max(pw.length < 8 ? 1 : s, 1)) as 1 | 2 | 3 | 4
  return { score, label: ['', 'weak', 'fair', 'good', 'strong'][score] }
}
