# Measures RAM and GPU use of one app and all its child processes, first visible, then minimized.
#   .\benchmarks\measure.ps1 -Exe .\target\release\youtube-player.exe
#   .\benchmarks\measure.ps1 -Exe "C:\path\brave.exe" -Arguments '--user-data-dir=C:\tmp\brave-test','https://music.youtube.com/watch?v=...'
# This script opens the app. Play the same song or video in each app during the setup time.
param(
    [Parameter(Mandatory)] [string] $Exe,
    [string[]] $Arguments = @(),
    [int] $SetupSeconds = 30,
    [int] $Samples = 6
)
Add-Type -Namespace Win -Name Api -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(System.IntPtr h, int c);'

# Children older than their parent are skipped: Windows reuses process ids.
function Get-Tree([int] $Root) {
    $all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, CreationDate
    $tree = @($all | Where-Object ProcessId -eq $Root)
    do {
        $n = $tree.Count
        foreach ($p in @($tree)) {
            $tree += @($all | Where-Object { $_.ParentProcessId -eq $p.ProcessId -and $_.CreationDate -ge $p.CreationDate -and $tree.ProcessId -notcontains $_.ProcessId })
        }
    } while ($tree.Count -gt $n)
    $tree | ForEach-Object { [int] $_.ProcessId }
}

function Measure-App([string] $State, [int] $Root) {
    $ids = @(Get-Tree $Root)
    $gpu = @{ d3 = 0.0; video = 0.0 }
    $counters = Get-Counter '\GPU Engine(*)\Utilization Percentage' -SampleInterval 1 -MaxSamples $Samples -ErrorAction SilentlyContinue
    foreach ($c in $counters.CounterSamples) {
        if ($c.InstanceName -match '^pid_(\d+)_.*engtype_(.+)$' -and $ids -contains [int] $matches[1]) {
            if ($matches[2] -match 'video') { $gpu.video += $c.CookedValue } elseif ($matches[2] -match '^3d') { $gpu.d3 += $c.CookedValue }
        }
    }
    $private = (Get-Process -Id $ids -ErrorAction SilentlyContinue | Measure-Object PrivateMemorySize64 -Sum).Sum
    $taskManager = (Get-CimInstance Win32_PerfRawData_PerfProc_Process | Where-Object { $ids -contains [int] $_.IDProcess } | Measure-Object WorkingSetPrivate -Sum).Sum
    [pscustomobject]@{
        state = $State; processes = $ids.Count
        private_mb = [int] ($private / 1MB); task_manager_mb = [int] ($taskManager / 1MB)
        gpu_3d_percent = [math]::Round($gpu.d3 / $Samples, 1); gpu_video_percent = [math]::Round($gpu.video / $Samples, 1)
    }
}

$start = @{ FilePath = $Exe; PassThru = $true }
if ($Arguments) { $start.ArgumentList = $Arguments }
$app = Start-Process @start
Start-Sleep $SetupSeconds
$app.Refresh()
if ($app.HasExited -or $app.MainWindowHandle -eq 0) { throw 'App window not found. Close any running copy of the app first.' }
Measure-App 'visible' $app.Id
[void] [Win.Api]::ShowWindow($app.MainWindowHandle, 6)
Start-Sleep 12
Measure-App 'minimize' $app.Id
[void] [Win.Api]::ShowWindow($app.MainWindowHandle, 9)
[void] $app.CloseMainWindow()
