' Czasomierz - uruchamia serwer bez czarnego okna i otwiera okno aplikacji.
' Z parametrem /tlo tylko startuje serwer (tak uruchamia go autostart Windows).
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
sh.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)

' jesli serwer juz dziala, drugi sam sie zamknie
sh.Run "node server.js", 0, False

If WScript.Arguments.Count = 0 Then
  WScript.Sleep 1500
  sh.Run "msedge --app=http://localhost:4322 --window-size=420,720", 1, False
End If
