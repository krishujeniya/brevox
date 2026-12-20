; Brevox NSIS installer hooks.
; Registers brevox.exe under App Paths so Win+R / ShellExecute resolves
; "brevox" without requiring PATH changes. HKCU only — no admin rights.
; Wired via bundle.windows.nsis.installerHooks in tauri.conf.json.

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\App Paths\brevox.exe" "" "$INSTDIR\brevox.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\App Paths\brevox.exe" "Path" "$INSTDIR"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\App Paths\brevox.exe"
!macroend
