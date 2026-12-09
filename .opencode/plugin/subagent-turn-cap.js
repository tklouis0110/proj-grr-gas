// OpenCode plugin: bound tool calls per subagent.
//
// STATUS: OBSERVE-ONLY ON OPENCODE. Counts and observes; does not block.
//
// What the SDK actually gives us (@opencode-ai/plugin 1.18.18, read from its
// own index.d.ts on 2026-09-13):
//   "tool.execute.before"(input: {tool, sessionID, callID}, output: {args})  -> Promise<void>
//   "permission.ask"(input: Permission, output: {status: "ask"|"deny"|"allow"}) -> Promise<void>
// tool.execute.before CANNOT deny - it only returns void and may mutate args.
// Denying has to happen in permission.ask by setting output.status = "deny".
//
// tool.execute.before carries NO subagent identifier, only sessionID. Measured on
// 2026-09-22: a subagent gets its own sessionID, linked to the parent by
// session.parent_id in the DB. So sessionID is the discriminator, and the parent
// link comes from the SDK: PluginInput.client.session.get({ path: { id } })
// returns { data: Session, error } where Session.parentID?: string
// (@opencode-ai/sdk 1.18.18, dist/gen/sdk.gen.d.ts + dist/gen/types.gen.d.ts).
//
// Counters: c-<sessionID> = child (has parentID), s-<sessionID> = top-level session,
// u-<sessionID> = lookup failed (recorded in observed.json). Blocks nothing until
// ENFORCE is flipped after observing real c-/s- files.
//
// Loaded from ~/.config/opencode/plugin/ (global, every cwd) — this repo copy is the master.

import fs from "node:fs"
import path from "node:path"
import os from "node:os"

const DIR = path.join(os.tmpdir(), "opencode-subagent-cap")
const ENFORCE = false        // flip only after observed.json shows a real discriminator
const CAP = 250
const SESSION_CAP = 5000

const bump = (name) => {
  fs.mkdirSync(DIR, { recursive: true })
  const f = path.join(DIR, name)
  const n = (fs.existsSync(f) ? parseInt(fs.readFileSync(f, "utf8"), 10) || 0 : 0) + 1
  fs.writeFileSync(f, String(n))
  return n
}

const readObserved = (obs) => {
  try {
    const v = JSON.parse(fs.readFileSync(obs, "utf8"))
    return Array.isArray(v) ? { inputKeys: v } : (v && typeof v === "object" ? v : {})   // pre-2026-09-22 files were a bare key array
  } catch { return {} }
}

export const SubagentTurnCap = async ({ client }) => {
  const kind = new Map()   // sessionID -> "s" | "c" | "u"
  const lookup = async (sessionID, obs) => {
    if (kind.has(sessionID)) return kind.get(sessionID)
    let k = "u"
    let why = "client.session.get unavailable"
    try {
      const r = await client.session.get({ path: { id: sessionID } })
      if (r && r.data) { k = r.data.parentID ? "c" : "s"; why = null }
      else why = r && r.error ? JSON.stringify(r.error) : "no data"
    } catch (e) { why = String(e && e.message || e) }
    kind.set(sessionID, k)
    if (why) {
      const o = readObserved(obs)
      o.lookupFailures = o.lookupFailures || {}
      o.lookupFailures[sessionID] = why
      fs.writeFileSync(obs, JSON.stringify(o, null, 2))
    }
    return k
  }
  return {
    "tool.execute.before": async (input) => {
      fs.mkdirSync(DIR, { recursive: true })
      const obs = path.join(DIR, "observed.json")
      if (!fs.existsSync(obs)) fs.writeFileSync(obs, JSON.stringify({ inputKeys: Object.keys(input) }, null, 2))
      const k = await lookup(input.sessionID, obs)
      const n = bump(k + "-" + input.sessionID)
      const limit = k === "c" ? CAP : SESSION_CAP
      if (n > limit) fs.writeFileSync(path.join(DIR, "over-" + input.sessionID), String(n))
    },
    "permission.ask": async (_input, output) => {
      if (!ENFORCE) return
      const over = fs.existsSync(DIR) && fs.readdirSync(DIR).some((f) => f.startsWith("over-"))
      if (over) output.status = "deny"
    },
  }
}
