// Copyright 2020 The Chromium Authors. All rights reserved.
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

let listOfPrinters = [];
let filename;

// Helper to update job status rows in the UI. This is used by the
// runtime.onMessage handler which receives job status broadcasts from
// the service worker.
function updateJobStatus(jobId, status) {
  console.log(`jobId: ${jobId}, status: ${status}`);
  let jobTr = document.getElementById(jobId);
  if (jobTr == undefined) {
    jobTr = document.createElement('tr');
    jobTr.setAttribute('id', jobId);

    const cancelTd = addCell(jobTr);
    let cancelBtn = createButton('Cancel', () => {
      onCancelButtonClicked(jobId);
    });
    cancelBtn.setAttribute('id', `id ${jobId}-cancelBtn`);
    cancelTd.appendChild(cancelBtn);

    const jobIdTd = addCell(jobTr);
    jobIdTd.appendChild(document.createTextNode(jobId));

    let jobStatusTd = addCell(jobTr);
    jobStatusTd.id = `${jobId}-status`;
    jobStatusTd.appendChild(document.createTextNode(status));

    document.getElementById('printJobTbody').appendChild(jobTr);
  } else {
    document.getElementById(`${jobId}-status`).innerText = status;
    if (status !== 'PENDING' && status !== 'IN_PROGRESS') {
      jobTr.remove();
    }
  }
}

function rollPrintingEnabled() {
  return document.getElementById('rollPrinters').checked;
}

function onPrintButtonClicked(printerId, dpi, performTrim) {
  let ticket = {
    version: '1.0',
    print: {
      color: { type: 'STANDARD_MONOCHROME' },
      duplex: { type: 'NO_DUPLEX' },
      page_orientation: { type: 'LANDSCAPE' },
      copies: { copies: 1 },
      dpi: {
        horizontal_dpi: dpi.horizontal_dpi,
        vertical_dpi: dpi.vertical_dpi
      },
      collate: { collate: false }
    }
  };

  if (rollPrintingEnabled()) {
    filename = 'test-rollprinting.pdf';
    ticket.print.media_size = {
      width_microns: 72320,
      // Note that this value needs to be between min_height_microns and
      // max_height_microns.  Usually this matches the height of the document
      // being printed.
      height_microns: 110000
    };
    // This only makese sense to specify if the printer supports the trim
    // option.
    if (performTrim) {
      ticket.print.vendor_ticket_item = [{ id: 'finishings', value: 'trim' }];
    }
  } else {
    filename = 'test.pdf';
    ticket.print.media_size = {
      width_microns: 210000,
      height_microns: 297000,
      vendor_id: 'iso_a4_210x297mm'
    };
  }

  fetch(filename)
    .then((response) => response.arrayBuffer())
    .then((arrayBuffer) => {
      const request = {
        job: {
          printerId: printerId,
          title: 'test job',
          ticket: ticket,
          contentType: 'application/pdf',
          document: new Blob([new Uint8Array(arrayBuffer)], {
            type: 'application/pdf'
          })
        }
      };
      chrome.runtime.sendMessage({ action: 'submitJob', request }, (r) => {
        if (!r || r.error) return console.warn('submitJob failed', r && r.error);
        if (r.response !== undefined) console.log(r.response.status || r.response);
        window.scrollTo(0, document.body.scrollHeight);
      });
    });
}

function onCancelButtonClicked(jobId) {
  chrome.runtime.sendMessage({ action: 'cancelJob', jobId }, (r) => {
    if (!r || r.error) return console.warn('cancelJob failed', r && r.error);
    if (r.response !== undefined) console.log(r.response.status || r.response);
  });
}

function createButton(label, onClicked) {
  const button = document.createElement('button');
  button.innerHTML = label;
  button.onclick = onClicked;
  return button;
}

function addCell(parent) {
  const newCell = document.createElement('td');
  parent.appendChild(newCell);
  return newCell;
}

function supportsRollPrinting(printerInfo) {
  // If any of the media size options support continuous feed, return true.
  return printerInfo.capabilities.printer.media_size.option.find(
    (option) => option.is_continuous_feed
  );
}

function createPrintersTable() {
  // Reset this so the table can be rebuilt with either all printers or just
  // printers capable of roll printing.
  let tbody = document.getElementById('tbody');
  while (tbody.firstChild) {
    tbody.removeChild(tbody.firstChild);
  }

  listOfPrinters.forEach((printer) => {
    if (!rollPrintingEnabled() || supportsRollPrinting(printer.info)) {
      // The printer needs to support this specific vendor capability if the
      // print job ticket is going to specify the trim option.
      const supportsTrim =
        printer.info.capabilities.printer.vendor_capability.some(
          (capability) => capability.display_name == 'finishings/11'
        );
      const columnValues = [
        printer.data.id,
        printer.data.name,
        printer.data.description,
        printer.data.uri,
        printer.data.source,
        printer.data.isDefault,
        printer.data.recentlyUsedRank,
        JSON.stringify(printer.info.capabilities),
        supportsTrim,
        printer.info.status
      ];

      let tr = document.createElement('tr');
      const printTd = document.createElement('td');
      printTd.appendChild(
        createButton('Print', () => {
          onPrintButtonClicked(
            printer.data.id,
            printer.info.capabilities.printer.dpi.option[0],
            supportsTrim
          );
        })
      );

      tr.appendChild(printTd);

      for (const columnValue of columnValues) {
        const td = document.createElement('td');
        td.appendChild(document.createTextNode(columnValue));
        td.setAttribute('align', 'center');
        tr.appendChild(td);
      }

      tbody.appendChild(tr);
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || message.type !== 'jobStatusChanged') return;
    updateJobStatus(message.jobId, message.status);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  // Ask the service worker for printers. The SW will either call the real
  // chrome.printing API (if available) or its mock implementation.
  chrome.runtime.sendMessage({ action: 'getPrinters' }, (resp) => {
    if (!resp || resp.error) {
      console.warn('getPrinters error', resp && resp.error);
      let statusEl = document.getElementById('printing-status');
      if (!statusEl) {
        statusEl = document.createElement('div');
        statusEl.id = 'printing-status';
        statusEl.style.color = 'crimson';
        statusEl.style.margin = '12px';
        statusEl.style.fontWeight = '600';
        statusEl.appendChild(document.createTextNode('The printing API is not available on this platform.'));
        document.body.insertBefore(statusEl, document.body.firstChild);
      }
      const checkbox = document.getElementById('rollPrinters');
      if (checkbox) checkbox.disabled = true;
      return;
    }
    resp.printers.forEach((printer) => {
      chrome.runtime.sendMessage({ action: 'getPrinterInfo', printerId: printer.id }, (r) => {
        const info = (r && r.info) || { capabilities: {}, status: 'UNKNOWN' };
        listOfPrinters.push({ data: printer, info: info });
        createPrintersTable();
      });
    });
  });

  let checkbox = document.getElementById('rollPrinters');
  checkbox.addEventListener('change', function () {
    createPrintersTable();
  });

  // Wire up scan UI
  const scanBtn = document.getElementById('scanButton');
  const scanStatus = document.getElementById('scanStatus');
  if (scanBtn) {
    scanBtn.addEventListener('click', () => {
      scanStatus.innerText = 'Scanning...';
      // Use the content-script's window.postMessage bridge
      window.startExtensionScan({});
    });

    window.addEventListener('message', (event) => {
      if (!event.data || event.source !== window) return;
      if (event.data.type === 'startScanResult') {
        const res = event.data.result;
        if (!res || res.error) {
          scanStatus.innerText = 'Scan failed: ' + (res && res.error ? res.error : 'unknown');
        } else if (res.response) {
          // host returned a response object
          scanStatus.innerText = 'Scan ok: ' + JSON.stringify(res.response);
        } else {
          scanStatus.innerText = 'Scan response: ' + JSON.stringify(res);
        }
        setTimeout(() => { scanStatus.innerText = ''; }, 8000);
      }
    });
  }
});
