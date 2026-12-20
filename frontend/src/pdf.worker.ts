// The worker runs in a separate JS realm, so it needs its own polyfill.
import "core-js/actual/promise/with-resolvers";
import "pdfjs-dist/legacy/build/pdf.worker.mjs";
