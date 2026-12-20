' Pencere acmadan calistirir (Gorev Zamanlayici bunu cagirir)
Set fso = CreateObject("Scripting.FileSystemObject")
klasor = fso.GetParentFolderName(WScript.ScriptFullName)
WScript.Quit CreateObject("WScript.Shell").Run("""C:\Program Files\nodejs\node.exe"" """ & klasor & "\guncelle.mjs""", 0, True)
