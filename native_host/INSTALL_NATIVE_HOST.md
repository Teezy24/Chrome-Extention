# Native Host — Installation & Test Guide

This document collects the exact steps you ran and the recommended commands to register and test the native messaging host used by this extension. Follow the sections in order.

## Overview
The extension uses a native messaging host to access local hardware (scanners/printers). The host is a small program that communicates with the extension over stdin/stdout using JSON messages. Chrome/Opera finds the host by reading a manifest (JSON) referenced from the Windows registry.

Files in this project
- `native_host/host.js` — Node test host (reads length-prefixed JSON from stdin, writes JSON to stdout).
- `native_host/host.exe` — Packaged executable produced with `pkg` (created in your run).
- `native_host/host-manifest.json.template` — A template manifest; replace `path` and `allowed_extensions` before registering.
- `native_host/README.md` — Additional notes (already present).
- `native_host/INSTALL_NATIVE_HOST.md` — (this file) installation & verification steps.

## Quick summary of what you already did
1. Packaged `host.js` into `native_host/host.exe`:
   ```powershell
   npx pkg .\native_host\host.js --target node18-win-x64 --output ".\native_host\host.exe"
   ```
2. Copied the manifest template to a working manifest and edited it:
   ```powershell
   Copy-Item .\native_host\host-manifest.json.template C:\temp\com.example.scanner.json
   notepad C:\temp\com.example.scanner.json
   # inside the JSON: set "path" to the absolute host.exe path and "allowed_extensions" to your extension ID
   ```
   Example `path` value to use:
   ```json
   "path": "C:\\Users\\monte\\Documents\\VS Code Projects\\Chrome-Extention\\native_host\\host.exe"
   ```
3. Created the registry key for the native messaging host and registered the manifest path:
   ```powershell
   New-Item -Path 'HKCU:\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.example.scanner' -Force
   reg add "HKCU\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.example.scanner" /ve /t REG_SZ /d "C:\temp\com.example.scanner.json" /f
   ```
4. Verified the registry entry:
   ```powershell
   reg query "HKCU\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.example.scanner" /ve
   # Expected output:
   # (Default)    REG_SZ    C:\temp\com.example.scanner.json
   ```

## Why each step is required (plain language)
- `host.js` / native host: Chrome cannot directly call OS drivers from extensions. The native host runs with the user’s permission and can call OS APIs (WIA/TWAIN or CLI tools) to access the scanner.
- Packaging to `host.exe`: Chrome launches the executable named in the manifest's `path`. Packaging ensures a single executable is launched reliably (no need for wrapper scripts).
- `host-manifest.json`: tells Chrome the host name (logical), where the executable lives (`path`), the communication type (`stdio`), and which extensions are allowed to talk to it (`allowed_extensions`). The manifest is machine-specific (absolute path and extension id), so we keep a repo template and create an edited copy for registration.
- Registry key under `HKCU\SOFTWARE\Google\Chrome\NativeMessagingHosts\<name>`: Chrome loads the manifest path from this registry key when the extension calls `chrome.runtime.sendNativeMessage('<name>', ...)`.

## Exact commands to reproduce (PowerShell)
Run from the project root where `native_host` folder sits.

1) Verify prerequisites
```powershell
node --version
npm --version
npx pkg --version
```

2) Package host (if you haven't already)
```powershell
npx pkg .\native_host\host.js --target node18-win-x64 --output ".\native_host\host.exe"
```
If `npx pkg` fails, try `node16` target or `npm install -g pkg` then `pkg`.

3) Prepare the manifest copy and edit it
```powershell
Copy-Item .\native_host\host-manifest.json.template C:\temp\com.example.scanner.json
notepad C:\temp\com.example.scanner.json
# In Notepad:
#  - Set "path" to the absolute path of host.exe (example below)
#  - Replace the value in "allowed_extensions" with your extension ID
```
Example `path` (use this exact path if you used pkg in this project):
```
C:\Users\monte\Documents\VS Code Projects\Chrome-Extention\native_host\host.exe
```

4) Register the manifest in the registry (HKCU)
```powershell
New-Item -Path 'HKCU:\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.example.scanner' -Force
reg add "HKCU\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.example.scanner" /ve /t REG_SZ /d "C:\temp\com.example.scanner.json" /f
```

5) Verify registration
```powershell
reg query "HKCU\SOFTWARE\Google\Chrome\NativeMessagingHosts\com.example.scanner" /ve
# Should show the manifest path in the (Default) value
```

6) Test the extension flow
- Open `opera://extensions` (or `chrome://extensions`) and enable Developer mode.
- Load unpacked extension (select this project folder) or reload it if already loaded.
- Open the extension page (`printers.html`) and click "Start Scan".
- Check consoles:
  - Page console for `startScanResult` messages.
  - Service worker console (Extensions → Inspect service worker) for any `chrome.runtime.lastError` messages.

## What success looks like
- When you click "Start Scan" the extension background will call `chrome.runtime.sendNativeMessage('com.example.scanner', ...)`.
- Chrome launches the executable at the manifest `path` and sends the JSON request to the host via stdin.
- The host responds on stdout; Chrome forwards that response back into the extension callback.
- The page receives the `startScanResult` message and displays the response.

## Troubleshooting
- If Chrome reports `Failed to connect to native messaging host`:
  - Confirm manifest path exists and points to an executable.
  - Confirm the registry (Default) value points to the correct manifest JSON path.
  - Confirm manifest JSON `path` points to the executable and `allowed_extensions` contains the correct extension ID.
- If `pkg` packaging errors: try a different Node target (`node18`/`node16`) or run `npx pkg` to avoid global install issues.
- If the host executable fails immediately, run it manually with Node for debugging:
```powershell
node .\native_host\host.js
```
(But for native messaging, Chrome must run the packaged exe.)

## Next recommended steps
- Replace the stub logic in `host.js` with real scanner integration (call WIA/TWAIN APIs or use a command-line tool such as NAPS2).
- Consider packaging the host with `pkg` or `nexe` into a signed installer for distribution.
- For production, bundle and sign the native host and provide a documented installer that registers the manifest on customer machines.

---

If you want I can now:
- A) Update `native_host/host-manifest.json.template` in the repo to include the absolute `host.exe` path you used, and also write a ready manifest to `C:\temp\com.example.scanner.json` (I will not set `allowed_extensions` to your extension ID — you must supply it or confirm it) — I can do that now.
- B) Implement a simple NAPS2-based scan command in `host.js` so it performs a real scan (you will need NAPS2 installed).
- C) Walk through verifying the response after you click "Start Scan" and help debug any runtime errors you see.

Which option do you want next? If A, paste your extension ID and I will update the manifest file and copy it to C:\temp for you.
