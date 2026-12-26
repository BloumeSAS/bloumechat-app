// ---------------------------------------------------------------------------
// Windows: address bar of a browser window, through UI Automation. Run once per new page title
// (see browser-url.ts) and it exits right away — nothing stays in memory.
// ---------------------------------------------------------------------------
export const BROWSER_URL_CMD = `
[Console]::OutputEncoding=[System.Text.Encoding]::UTF8
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$urlPattern='^(https?://[^\\s]+|[a-zA-Z0-9][a-zA-Z0-9.-]*\\.[a-zA-Z]{2,}(/[^\\s]*)?)$'
function Get-BrowserUrl([IntPtr]$h) {
  try {
    $root=[System.Windows.Automation.AutomationElement]::FromHandle($h)
    if (-not $root) { return '' }
    $walker=[System.Windows.Automation.TreeWalker]::ContentViewWalker
    $stack=New-Object System.Collections.Generic.Stack[System.Windows.Automation.AutomationElement]
    $stack.Push($root)
    $visited=0
    while ($stack.Count -gt 0 -and $visited -lt 600) {
      $node=$stack.Pop()
      $visited++
      try {
        if ($node.Current.ControlType -eq [System.Windows.Automation.ControlType]::Edit) {
          $vp=$null
          if ($node.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$vp)) {
            $val=([System.Windows.Automation.ValuePattern]$vp).Current.Value
            if ($val -and $val -match $urlPattern) { return $val.Trim() }
          }
        }
      } catch {}
      try {
        $child=$walker.GetFirstChild($node)
        while ($child) {
          $stack.Push($child)
          $child=$walker.GetNextSibling($child)
        }
      } catch {}
    }
  } catch {}
  return ''
}
Get-BrowserUrl ([IntPtr][long]__HWND__)
`;

// ---------------------------------------------------------------------------
// macOS osascript — gets foreground process name + window title (+ active
// tab URL for browsers that expose one via AppleScript — Chromium-family
// and Safari; Firefox has no scripting dictionary for tab URLs, so it stays
// title-only).
// Returns name, title, url and application path, separated by the "unit separator" character:
// unlike "|", it never appears in a title.
// ---------------------------------------------------------------------------
export const MACOS_CMD = `
set pn to ""
set wt to ""
set ap to ""
set sep to character id 31
tell application "System Events"
  set fp to first application process whose frontmost is true
  set pn to name of fp
  try
    set wt to title of first window of fp
  end try
  try
    set ap to POSIX path of (application file of fp)
  end try
end tell
set urlStr to ""
try
  if pn is in {"Google Chrome", "Google Chrome Canary", "Microsoft Edge", "Brave Browser", "Vivaldi", "Opera"} then
    tell application pn to set urlStr to URL of active tab of front window
  else if pn is "Safari" then
    tell application "Safari" to set urlStr to URL of front document
  end if
end try
return pn & sep & wt & sep & urlStr & sep & ap`;

// ---------------------------------------------------------------------------
// Blocklist — processes we should never broadcast as activity
