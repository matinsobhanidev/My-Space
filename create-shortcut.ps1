# Creates "My Space" shortcuts on the Desktop and in the Start menu (no admin rights needed).
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sh = New-Object -ComObject WScript.Shell
foreach ($target in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $lnk = $sh.CreateShortcut((Join-Path $target 'My Space.lnk'))
  $lnk.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
  $lnk.Arguments = '"' + (Join-Path $dir 'My Space.vbs') + '"'
  $lnk.WorkingDirectory = $dir
  $lnk.IconLocation = (Join-Path $dir 'build\icon.ico')
  $lnk.Description = 'My Space'
  $lnk.Save()
}
Write-Host 'Shortcuts created on the Desktop and in the Start menu.'
