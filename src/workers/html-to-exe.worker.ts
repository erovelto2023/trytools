/**
 * Packs the website files into the ZIP in the background, so the page stays
 * smooth while a big folder is compressed. Progress is sent back to the page.
 */
import { buildSiteZip, type AppConfig, type SiteFile } from "../lib/html-to-exe";

type Request = { files: SiteFile[]; config: AppConfig };

type Scope = {
  addEventListener(type: "message", handler: (event: MessageEvent<Request>) => void): void;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

const scope = self as unknown as Scope;

scope.addEventListener("message", (event) => {
  const { files, config } = event.data;
  buildSiteZip(files, {
    config,
    onProgress: (percent) => scope.postMessage({ type: "progress", percent }),
  })
    .then((zip) => {
      const buffer = zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) as ArrayBuffer;
      scope.postMessage({ type: "done", zip: new Uint8Array(buffer) }, [buffer]);
    })
    .catch((cause) => {
      scope.postMessage({
        type: "error",
        message: cause instanceof Error ? cause.message : "Could not pack your files.",
      });
    });
});
