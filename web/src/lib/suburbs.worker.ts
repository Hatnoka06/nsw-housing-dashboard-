// Reads and checks suburbs.json away from the main thread, so the page stays responsive.
import { DataError, readSuburbs, type WorkerReply } from './parse';

const reply = (message: WorkerReply) => self.postMessage(message);

self.onmessage = (e: MessageEvent<ArrayBuffer>) => {
  try {
    reply({ rows: readSuburbs(e.data) });
  } catch (error) {
    const known = error instanceof DataError;
    reply({ message: known ? error.message : 'Something went wrong while reading the data.', details: known ? error.details : [String(error)] });
  }
};
