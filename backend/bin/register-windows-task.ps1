# Registers an unattended Windows Task Scheduler daily backup task for AQOONLEARN (runs even when logged out / browser closed)
param(
    [string]$TaskName = "AQOONLEARN_Daily_Backup",
    [string]$PhpExe = "A:\xampp\php\php.exe",
    [string]$RunnerScript = "A:\xampp\htdocs\AQoonL_LEarning\backend\bin\run-scheduled-backups.php",
    [string]$RunAt = "02:00"
)

$action = New-ScheduledTaskAction -Execute $PhpExe -Argument "`"$RunnerScript`" --force"
$trigger = New-ScheduledTaskTrigger -Daily -At $RunAt
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Description "AQOONLEARN Enterprise Daily Automated Encrypted Database & Media Backup" -Force
Write-Host "Scheduled Task '$TaskName' registered to run daily at $RunAt via $PhpExe."
