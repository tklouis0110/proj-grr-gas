<#
.SYNOPSIS
  verify.ps1 — 受入判定の実体（VERIFIER / PROCESS §9.2）。人が Windows の PowerShell で対話実行する入口。
  サブエージェントの既定入口は verify.sh（Git Bash）。plan の Run: が入口を固定する。
.DESCRIPTION
  登録した実体検査を上から順に実行し、
    - 全て成功   -> exit 0
    - 1つでも失敗 -> 非0（最初の失敗で止める）
  にする。出力は失敗箇所のみ。スタックトレース全体は出さない。

  破壊的コマンド（Remove-Item -Recurse / git reset --hard / db drop /
  マイグレーション巻き戻し）とネットワーク書き込み（デプロイ・外部API書き込み）
  は入れない。
#>

$ErrorActionPreference = 'Continue'

# --- 実体検査（controller が登録する。入口 verify.sh / verify.ps1 自身をここに書かない） ---
# 例:
#   'pytest tests/ -q'
#   'ruff check src/'
#   'mypy src/'
#   'npm test --silent'
#   'npm run lint --silent'
#   'npx tsc --noEmit'
$Checks = @(
  'Remove-Item Env:UPDATE_FORMULA_GOLDEN -ErrorAction SilentlyContinue; .venv\Scripts\python.exe -m pytest -q -p no:cacheprovider',
  '.venv\Scripts\ruff.exe check src tests tools',
  '.venv\Scripts\ruff.exe format --check src tests tools'
)

if ($Checks.Count -eq 0) {
  Write-Error 'verify: 受入コマンドが未設定です（scripts/verify.ps1 の $Checks を埋めてください）'
  exit 2
}

# --- 行数の ratchet（任意。PROCESS §9.2・§7「ファイルの行数の上限」） ---
# $MaxLines: 1 ファイルの行数の上限。0 なら何もしない（雛形は 0。値はプロジェクトが決めて書く）。
# $RatchetPaths: 見る範囲（git の pathspec）。git が追跡しているファイルと、追跡していないが ignore されていないファイルを見る。
# 基準の一覧 scripts/verify-oversize.txt に載っているファイルは超えたままでも通し、画面に出さず .verify/oversize.txt に書く。
# Windows PowerShell 5.1 でも動くよう、git に空の文字列の引数と '--' を渡さない。そのため $RatchetPaths に作業ツリーに無いパスを
#   書くと git grep が止まり FAIL する（verify.sh は '--' を渡すので通る）。在るパスだけを書く。
$MaxLines = 0
$RatchetPaths = @('.')

function Invoke-Ratchet {
  # git の出力（作業ツリーのパスも）を UTF-8 で受ける。rev-parse の前に切り替え、最後に戻す
  $prev = [Console]::OutputEncoding
  [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
  $top = $null
  $rc = 0
  $listing = @()
  try {
    try { $top = (& git rev-parse --show-toplevel 2>$null); if ($LASTEXITCODE -ne 0) { $top = $null } } catch { $top = $null }
    if ($MaxLines -le 0) {   # 何もしない。作業ツリーなら古い候補のファイルだけ消す（作業ツリーでなくても git が無くても静かに通す）
      if ($top) { Remove-Item -LiteralPath (Join-Path $top '.verify/oversize.txt') -ErrorAction SilentlyContinue }
      return $true
    }
    if (-not $top) { Write-Host 'FAIL: 行数の ratchet — git の作業ツリーではない'; return $false }
    Push-Location $top
    try {
      $listing = @(& git -c core.quotePath=false grep --no-color -I -c --untracked -e '^' @RatchetPaths)
      $rc = $LASTEXITCODE
    } finally {
      Pop-Location
    }
  } finally {
    [Console]::OutputEncoding = $prev
  }
  $base = Join-Path $top 'scripts/verify-oversize.txt'
  $outDir = Join-Path $top '.verify'
  $out = Join-Path $outDir 'oversize.txt'
  if ($rc -gt 1) { Write-Host "FAIL: 行数の ratchet — git grep が失敗した (exit $rc)"; return $false }
  $baseList = @()
  if (Test-Path -LiteralPath $base) {
    $baseList = @(Get-Content -LiteralPath $base -Encoding UTF8 | ForEach-Object { $_.TrimEnd("`r") } | Where-Object { $_.Trim() -and -not $_.StartsWith('#') })
  }
  $baseSet = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
  foreach ($b in $baseList) { [void]$baseSet.Add($b) }
  $overSet = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
  $rows = New-Object 'System.Collections.Generic.List[string]'
  $new = New-Object 'System.Collections.Generic.List[string]'
  foreach ($line in $listing) {
    if (-not $line) { continue }
    $i = $line.LastIndexOf(':')
    if ($i -lt 1) { continue }
    $f = $line.Substring(0, $i)
    $ns = $line.Substring($i + 1)
    if ($ns -notmatch '^[0-9]+$') { Write-Host "FAIL: 行数の ratchet — git grep の出力が読めない（$line）"; return $false }   # 数でなければ飛ばさず止める
    $n = [int]$ns
    if ($n -le $MaxLines) { continue }
    if ($baseSet.Contains($f)) { $rows.Add("over`t$n`t$f"); [void]$overSet.Add($f) } else { $new.Add("  $f（$n 行）") }
  }
  foreach ($b in $baseList) { if (-not $overSet.Contains($b)) { $rows.Add("gone`t-`t$b") } }
  New-Item -ItemType Directory -Force -Path $outDir | Out-Null
  $text = (@("# verify $(Get-Date -Format 'yyyy-MM-dd HH:mm') 上限 $MaxLines") + $rows) -join "`n"
  [IO.File]::WriteAllText($out, $text + "`n", (New-Object System.Text.UTF8Encoding $false))
  if ($new.Count -gt 0) {
    Write-Host "FAIL: 行数の ratchet — 新しく $MaxLines 行を超えたファイル:"
    foreach ($x in $new) { Write-Host $x }
    Write-Host '  分けて直す。意図して残すなら scripts/verify-oversize.txt に足す（controller の Ruling）'
    return $false
  }
  return $true
}
if (-not (Invoke-Ratchet)) { exit 1 }

foreach ($cmd in $Checks) {
  $out = & cmd /c $cmd 2>&1
  $code = $LASTEXITCODE
  if ($code -ne 0) {
    Write-Host "FAIL: $cmd  (exit $code)"
    # 失敗の核心だけを出す（末尾20行に丸める。全トレースは貼らない）
    $out | Select-Object -Last 20 | ForEach-Object { Write-Host $_ }
    Write-Host '---'
    exit 1
  }
}

Write-Host "PASS: $($Checks.Count) checks"
exit 0
