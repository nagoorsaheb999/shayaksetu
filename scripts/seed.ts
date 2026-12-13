import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { ResourceRecordSchema } from "../src/lib/validation/schemas";
import { ResourceModel } from "../src/models/Resource";
import { AuditLogModel } from "../src/models/AuditLog";

if (typeof dns.setServers === "function") {
  try {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  } catch {
    // Ignore if environment disallows overriding DNS servers
  }
}

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadEnvFile();
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is missing in environment or .env");
  }

  const dataPath = path.resolve(process.cwd(), "data", "resources.in.json");
  const raw = JSON.parse(fs.readFileSync(dataPath, "utf8")) as unknown[];
  const records = raw.map((entry) => ResourceRecordSchema.parse(entry));

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });

  let upserted = 0;
  for (const record of records) {
    await ResourceModel.findOneAndUpdate(
      { phone: record.phone, name: record.name },
      { $set: record },
      { upsert: true, returnDocument: "after" }
    );
    upserted += 1;
  }

  await AuditLogModel.create({
    action: "seed_resources",
    actor: "system",
    details: { count: upserted },
  });

  console.log(`Seeded ${upserted} verified resources into MongoDB.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
