Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "Порядок"
OutFile "shipping/Poryadok-2.1.1-Setup.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\ZamiselPoryadok"
SetCompressor /SOLID zlib
!define MUI_ICON "des/orbit.ico"
!define MUI_UNICON "des/orbit.ico"
!define MUI_WELCOMEPAGE_TEXT "Версия 2.1.1 для Windows x64.$\r$\n$\r$\nПрограмма установится для текущего пользователя. На рабочем столе появится ярлык.$\r$\n$\r$\nПеред установкой закройте прежнее окно приложения. Данные версии 2.0.0 откроются автоматически. Для перехода с браузерной версии подготовьте JSON."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\current\Poryadok.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"
VIProductVersion "2.1.1.0"
VIAddVersionKey "ProductName" "Порядок"
VIAddVersionKey "FileDescription" "Установка Порядок"
VIAddVersionKey "FileVersion" "2.1.1"
VIAddVersionKey "LegalCopyright" "Electron and Chromium licenses included"
Function .onInit
 ${IfNot} ${RunningX64}
 MessageBox MB_OK "Нужна Windows x64."
 Abort
 ${EndIf}
FunctionEnd
Section
 SetShellVarContext current
 StrCpy $INSTDIR "$LOCALAPPDATA\Programs\ZamiselPoryadok"
 SetOutPath "$INSTDIR\stage"
 File /x electron.exe /x Zamisel.exe "win/*.*"
 SetOutPath "$INSTDIR\stage\resources"
 File "win/resources/app.asar"
 SetOutPath "$INSTDIR\stage\locales"
 File "win/locales/ru.pak"
 File "win/locales/en-US.pak"
 SetOutPath "$INSTDIR"
 IfFileExists "$INSTDIR\current\Poryadok.exe" upgrade
 IfFileExists "$INSTDIR\current\Zamisel.exe" 0 activate
 upgrade:
 RMDir /r "$INSTDIR\previous"
 StrCpy $0 0
 retry:
 ClearErrors
 Rename "$INSTDIR\current" "$INSTDIR\previous"
 IfErrors 0 activate
 Sleep 500
 IntOp $0 $0 + 1
 IntCmp $0 20 busy retry busy
 busy:
 MessageBox MB_OK "Закройте приложение и повторите установку."
 Abort
 activate:
 ClearErrors
 Rename "$INSTDIR\stage" "$INSTDIR\current"
 IfErrors 0 ready
 Rename "$INSTDIR\previous" "$INSTDIR\current"
 MessageBox MB_OK "Установка не завершена. Проверьте свободное место."
 Abort
 ready:
 Delete "$DESKTOP\Замысел + Порядок.lnk"
 Delete "$SMPROGRAMS\Замысел + Порядок.lnk"
 SetOutPath "$INSTDIR\current"
 CreateShortcut "$DESKTOP\Порядок.lnk" "$INSTDIR\current\Poryadok.exe"
 CreateShortcut "$SMPROGRAMS\Порядок.lnk" "$INSTDIR\current\Poryadok.exe"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ZamiselPoryadok" "DisplayName" "Порядок"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ZamiselPoryadok" "DisplayVersion" "2.1.1"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ZamiselPoryadok" "DisplayIcon" "$INSTDIR\current\Poryadok.exe"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ZamiselPoryadok" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 IfSilent 0 finish
 Exec '"$INSTDIR\current\Poryadok.exe"'
 finish:
SectionEnd
Section "Uninstall"
 SetShellVarContext current
 StrCpy $INSTDIR "$LOCALAPPDATA\Programs\ZamiselPoryadok"
 Delete "$DESKTOP\Порядок.lnk"
 Delete "$SMPROGRAMS\Порядок.lnk"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ZamiselPoryadok"
 RMDir /r "$INSTDIR\current"
 RMDir /r "$INSTDIR\previous"
 RMDir /r "$INSTDIR\stage"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
