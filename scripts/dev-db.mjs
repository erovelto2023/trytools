// Starts a local MongoDB instance for development, storing data in ./.mongo-data.
// Production should point MONGODB_URI at MongoDB Atlas (or any hosted MongoDB).
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";

const port = Number(process.env.DEV_DB_PORT || 27017);

const server = await MongoMemoryServer.create({
  instance: {
    port,
    dbName: "trytools",
    dbPath: path.resolve(".mongo-data"),
    storageEngine: "wiredTiger",
  },
});

console.log(`[dev-db] MongoDB running at ${server.getUri()}`);

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`\n[dev-db] ${signal} received, stopping MongoDB…`);
  await server.stop();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

await new Promise(() => {});
