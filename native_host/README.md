Native host install (Windows)

1) Edit host-manifest.json.template:
   - Set "path" to the absolute path of node.exe (or your bundled exe) and
     the path to host.js via a wrapper script if necessary.
   - Replace "your-extension-id-here" with your extension ID (or the
     extension's published ID).

2) Install the host manifest for Chrome/Chromium by creating a registry key:
   - Example registry key (powershell as admin):

     $manifest = Get-Content -Raw .\host-manifest.json.template
     $manifest | Set-Content C:\temp\com.example.scanner.json
     New-Item -Path HKCU:\SOFTWARE\Google\Chrome\NativeMessagingHosts -Name com.example.scanner -Force
     Set-ItemProperty -Path HKCU:\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.example.scanner -Name "" -Value "C:\\temp\\com.example.scanner.json"

3) Make sure node and host.js are reachable. For production you should
   build a bundled executable and set the "path" to it.

4) Reload the extension in developer mode and test the flow.

Testing using node directly (not via extension):
  echo -n "\x12\x00\x00\x00{\"action\":\"startScan\"}" | node host.js | xxd -p

Note: This is a simple test host. Replace the mock response with calls to
WIA/TWAIN or a CLI scanner tool to perform a real scan and return the
file path or base64 data to the extension.
