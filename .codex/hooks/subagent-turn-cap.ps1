# subagent-turn-cap.ps1 - Codex PreToolUse guard: bound tool calls per subagent.
# ASCII-only on purpose (Windows PowerShell 5.1 reads .ps1 in the system codepage).
#
# STATUS: VERIFIED FIRING ON CODEX (codex-cli 0.154.0, 2026-09-23). The payload inside a
# spawn_agent child carries agent_id and agent_type; the parent's payload has neither.
# Counting is verified (a-<agent_id>; s-<session_id>-<agent_id> since v4.4). The block path (exit 2 at the cap)
# has not been exercised yet -- no child has been driven to 250 calls on purpose.
#
# Codex contract (confirmed 2026-09-13 from .codex/hooks/*.ps1 in SQL_production-db-kit):
#   deny  = write a message to stderr and `exit 2`
#   allow = `exit 0`
# Codex ALSO requires each hook to be trusted by hash in ~/.codex/config.toml
# ([hooks.state]."<hooks.json path>:pre_tool_use:<i>:<j>"). An untrusted hook is
# silently skipped -- shipping this file is NOT enough. See README.md next to it.

$Enforce     = $true    # 2026-09-23: observed-keys.txt showed agent_id inside spawn_agent children (see README ②)
$Cap         = 250
$SessionCap  = 5000
$Grace       = 3

$raw = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($raw)) { exit 0 }
try { $j = $raw | ConvertFrom-Json } catch { exit 0 }

$dir = Join-Path $env:TEMP 'codex-subagent-cap'
New-Item -ItemType Directory -Force -Path $dir | Out-Null

# One-time observation: record the payload's top-level keys so the discriminator
# can be chosen from evidence instead of guessed. This is the whole point of the
# scaffold -- a hook that cannot discriminate must SAY SO, not pass silently.
$obs = Join-Path $dir 'observed-keys.txt'
if (-not (Test-Path $obs)) {
    $keys = ($j.PSObject.Properties | ForEach-Object { $_.Name }) -join ', '
    Set-Content -Path $obs -Value $keys -Encoding UTF8
}

# Candidate discriminators, in order. Claude Code uses agent_id.
$agent = $null
foreach ($k in 'agent_id','subagent_id','agentId','sub_session_id') {
    if ($j.PSObject.Properties.Name -contains $k -and $j.$k) { $agent = [string]$j.$k; break }
}
if (-not $agent) { exit 0 }   # main session, or discriminator not present yet

$session = if ($j.session_id) { [string]$j.session_id } else { 'unknown' }
function Bump([string]$name) {
    $f = Join-Path $dir $name
    $n = 0
    if (Test-Path $f) { $n = [int](Get-Content -Raw $f) }
    $n = $n + 1
    Set-Content -Path $f -Value $n -Encoding ASCII
    return $n
}
$n = Bump ("a-" + $agent)
# Session total = sum of per-child files. Each child writes only its own file; a shared file
# read-modified-written by concurrent children loses counts (v4.4). An empty file reads as 0.
# Anomalies (own file not written, a file that is not a number) go to anomaly.log every time,
# and to stderr once per child.
function Anomaly([string]$why) {
    try { Add-Content -Path (Join-Path $dir 'anomaly.log') -Value ((Get-Date -Format s) + " $session $agent $why") -Encoding ASCII -ErrorAction Stop } catch { }
    $x = Join-Path $dir ("x-" + $agent)
    if (-not (Test-Path $x)) {
        try { New-Item -ItemType File -Path $x -ErrorAction Stop | Out-Null } catch { }
        [Console]::Error.WriteLine("[subagent-turn-cap] anomaly ($why). See " + (Join-Path $dir 'anomaly.log'))
    }
}
$own = Join-Path $dir ("s-" + $session + "-" + $agent)
$tmp = Join-Path $dir (".w-" + $agent + "." + $PID)
# Only persistent faults are anomalies: the own path is a directory (checked before writing), or the
# folder cannot be written (the temp file cannot be created). Move-Item -Force is delete-then-move in
# pwsh, so a parallel tool call of the same child can make the rename fail for a moment; that write is
# dropped silently (the a- race, not a fault) (v4.4).
# The own path counts as a directory only if it is one before writing AND after summing (below).
$isDir = Test-Path -Path $own -PathType Container
if (-not $isDir) {
    $wrote = $false
    try { Set-Content -Path $tmp -Value $n -Encoding ASCII -ErrorAction Stop; $wrote = $true }
    catch {
        Anomaly ("cannot write s-" + $session + "-" + $agent)
        if (Test-Path -Path $tmp -PathType Leaf) { Remove-Item -Path $tmp -Force -ErrorAction SilentlyContinue }
    }
    if ($wrote) {
        try { Move-Item -Path $tmp -Destination $own -Force -ErrorAction Stop }
        catch { Remove-Item -Path $tmp -Force -ErrorAction SilentlyContinue }
    }
}
$m = 0
foreach ($f in Get-ChildItem -Path $dir -Filter ("s-" + $session + "-*") -File) {
    # A file being replaced by another call at this moment cannot be read: count it as 0, not an anomaly.
    $txt = ''
    try { $txt = ([string](Get-Content -Raw -ErrorAction Stop $f.FullName)).Trim() } catch { $txt = '' }
    $v = 0
    if ($txt -ne '' -and -not [int]::TryParse($txt, [ref]$v)) { Anomaly ("not a number in " + $f.Name); $v = 0 }
    $m += $v
}
if ($isDir -and (Test-Path -Path $own -PathType Container)) { Anomaly ("cannot write s-" + $session + "-" + $agent) }

if ($n -le $Cap -and $m -le $SessionCap) { exit 0 }
$why = if ($n -gt $Cap) { "subagent tool calls hit the cap of $Cap (now $n)" }
       else { "session subagent total hit the cap of $SessionCap (now $m)" }
$msg = "BLOCKED by subagent-turn-cap: $why. Stop retrying. Report what you know, what you tried and what is unresolved to the parent agent, then finish."
if ($Enforce) { [Console]::Error.WriteLine($msg); exit 2 }
[Console]::Error.WriteLine("[observe-only] $msg")
exit 0
