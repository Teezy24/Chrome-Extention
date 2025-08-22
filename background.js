// Copyright 2023 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({
    url: './printers.html'
  });
});

// Handle requests from extension pages. Use action names to perform
// printing operations from the service worker so privileged calls live
// in a single, inspectable context.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.action) return;
  const a = message.action;
  if (a === 'getPrinters') {
    if (!chrome.printing || typeof chrome.printing.getPrinters !== 'function') return sendResponse({ error: 'printing_unavailable' });
    chrome.printing.getPrinters().then((p) => sendResponse({ printers: p })).catch((e) => sendResponse({ error: e && e.message }));
    return true;
  }
  if (a === 'getPrinterInfo') {
    chrome.printing.getPrinterInfo(message.printerId).then((info) => sendResponse({ info })).catch((e) => sendResponse({ error: e && e.message }));
    return true;
  }
  if (a === 'submitJob') {
    chrome.printing.submitJob(message.request).then((resp) => sendResponse({ response: resp })).catch((e) => sendResponse({ error: e && e.message }));
    return true;
  }
  if (a === 'cancelJob') {
    chrome.printing.cancelJob(message.jobId).then((resp) => sendResponse({ response: resp })).catch((e) => sendResponse({ error: e && e.message }));
    return true;
  }
  if (a === 'startScan') {
    // Forward scan request to a native messaging host named 'com.example.scanner'
    if (!chrome.runtime.sendNativeMessage) return sendResponse({ error: 'native_messaging_unavailable' });
    const hostName = 'com.example.scanner';
    chrome.runtime.sendNativeMessage(hostName, { action: 'startScan', options: message.options || {} }, (response) => {
      if (chrome.runtime.lastError) {
        sendResponse({ error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ response });
      }
    });
    return true;
  }
});

// If the real API provides job status events, listen and forward them.
if (chrome.printing && chrome.printing.onJobStatusChanged && typeof chrome.printing.onJobStatusChanged.addListener === 'function') {
  chrome.printing.onJobStatusChanged.addListener((jobId, status) => {
    chrome.runtime.sendMessage({ type: 'jobStatusChanged', jobId, status });
  });
}
