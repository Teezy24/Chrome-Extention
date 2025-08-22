// Content script: listens for page requests to start a scan and forwards them
window.addEventListener('message', (event) => {
  if (!event.data || event.source !== window) return;
  if (event.data.type === 'startScan') {
    // Forward to background
    chrome.runtime.sendMessage({ action: 'startScan', options: event.data.options }, (resp) => {
      window.postMessage({ type: 'startScanResult', result: resp }, '*');
    });
  }
});

// Provide a small API to the page via window.postMessage
window.startExtensionScan = function (options) {
  window.postMessage({ type: 'startScan', options: options || {} }, '*');
};
