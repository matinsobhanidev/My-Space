' Starts My Space without a console window; the server quits by itself when the app window is closed.
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
sh.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)
If sh.Run("cmd /c where node", 0, True) <> 0 Then
  MsgBox "Node.js was not found. Install it from https://nodejs.org (LTS) and try again.", 16, "My Space"
  WScript.Quit 1
End If
sh.Run "cmd /c node server.js --autoexit", 0, False
