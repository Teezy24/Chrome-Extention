/*
Simple Node native messaging host for testing scan workflow.
This host reads a JSON message from stdin and responds on stdout.
This example returns a fake scanned file path. Replace the scan logic
with calls to your scanner SDK (WIA/TWAIN) or a CLI tool.

Run with: node host.js
But to connect to the extension, install a host manifest in the registry
(see README in this folder).
*/

function readMessage() {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    let sizeBuffer = Buffer.alloc(4);
    stdin.read(0);
    stdin.once('readable', () => {
      const lenBuf = stdin.read(4);
      if (!lenBuf) return resolve(null);
      const msgLen = lenBuf.readUInt32LE(0);
      const msgBuf = stdin.read(msgLen);
      if (!msgBuf) return resolve(null);
      try {
        const msg = JSON.parse(msgBuf.toString());
        resolve(msg);
      } catch (e) { resolve(null); }
    });
  });
}

function sendMessage(msg) {
  const s = JSON.stringify(msg);
  const b = Buffer.alloc(4 + Buffer.byteLength(s));
  b.writeUInt32LE(Buffer.byteLength(s), 0);
  b.write(s, 4);
  process.stdout.write(b);
}

(async function main() {
  while (true) {
    const msg = await readMessage();
    if (!msg) break;
    // For testing, accept startScan and return a fake file path and base64 data.
    if (msg.action === 'startScan') {
      // TODO: Replace with real scanning code that saves to a file and returns
      // path or base64-encoded image/PDF.
      const fakePath = 'C:/temp/scanned-test.pdf';
      sendMessage({ status: 'OK', file: fakePath, info: { note: 'This is a fake test response. Replace host.js with real scanner logic.' } });
    } else {
      sendMessage({ status: 'ERROR', error: 'unknown_action' });
    }
  }
})();
