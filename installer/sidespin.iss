; Build the app first: cargo build --release
; Then compile this file with Inno Setup 6.3 or later: ISCC installer\sidespin.iss
; Output: target\installer\Sidespin-Setup.exe

#define AppName "Sidespin"
#define AppExe "sidespin.exe"
#define AppVersion "0.6.1.1"

[Setup]
; Never change AppId: Windows uses it to recognise updates.
AppId={{6B0E4A53-3C1D-4F0B-9E57-2D8A7C41F6E9}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=ekslimau
AppPublisherURL=https://github.com/ekslimau/Sidespin
DefaultDirName={autopf}\{#AppName}
DisableProgramGroupPage=yes
DisableDirPage=yes
; Installs for the current user, so no administrator prompt appears.
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
SetupIconFile=..\assets\app.ico
UninstallDisplayIcon={app}\{#AppExe}
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
CloseApplications=yes
OutputDir=..\target\installer
OutputBaseFilename=Sidespin-Setup

; The app was called YouTube Player up to version 0.4.0.
[InstallDelete]
Type: files; Name: "{app}\youtube-player.exe"
Type: files; Name: "{autodesktop}\YouTube Player.lnk"
Type: files; Name: "{autoprograms}\YouTube Player.lnk"

[Files]
Source: "..\target\release\{#AppExe}"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\assets\THIRD_PARTY_NOTICES.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\LICENSES\*"; DestDir: "{app}\LICENSES"; Flags: ignoreversion

[Icons]
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExe}"

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent
; The app's own Update button installs silently and expects the new version to open.
Filename: "{app}\{#AppExe}"; Flags: nowait; Check: Relaunch

[Code]
const
  WebView2Key = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function HasWebView2: Boolean;
var
  V: String;
begin
  Result :=
    (RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\' + WebView2Key, 'pv', V) and (V <> '') and (V <> '0.0.0.0')) or
    (RegQueryStringValue(HKCU, 'Software\' + WebView2Key, 'pv', V) and (V <> '') and (V <> '0.0.0.0'));
end;

function Relaunch: Boolean;
begin
  Result := WizardSilent and (ExpandConstant('{param:RELAUNCH|0}') = '1');
end;

function InitializeSetup: Boolean;
var
  Code: Integer;
begin
  Result := HasWebView2;
  if not Result then
    if SuppressibleMsgBox('Sidespin needs the Microsoft Edge WebView2 Runtime, which is missing on this PC.' + #13#10#13#10 +
      'Open the Microsoft download page now? Run this installer again afterwards.', mbConfirmation, MB_YESNO, IDNO) = IDYES then
      ShellExec('open', 'https://developer.microsoft.com/microsoft-edge/webview2/', '', '', SW_SHOWNORMAL, ewNoWait, Code);
end;
