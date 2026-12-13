import { lookup } from "node:dns/promises";
import { get } from "node:https";
import { BlockList } from "node:net";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { s3Client } from "@/server/storage/minio";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const publicIPv6 = new BlockList();
publicIPv6.addSubnet("2000::", 3, "ipv6");
const privateAddresses = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) privateAddresses.addSubnet(address, prefix);
privateAddresses.addSubnet("2001::", 23, "ipv6");
privateAddresses.addSubnet("2002::", 16, "ipv6");

function imageType(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "image/png";
  if (bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) return "image/jpeg";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  throw new Error("The reference must be a PNG, JPEG or WebP image.");
}

async function collectImage(stream: AsyncIterable<Uint8Array>) {
  let length = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    length += chunk.byteLength;
    if (length > MAX_IMAGE_BYTES) throw new Error("A reference image exceeds 10 MB.");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function downloadPublicImage(url: URL, redirects = 0): Promise<Buffer> {
  if (url.protocol !== "https:" || url.username || url.password || url.port || redirects > 3) {
    throw new Error("External reference images require a public HTTPS URL.");
  }
  const addresses = await lookup(url.hostname.replace(/^\[|\]$/g, ""), { all: true });
  const target = addresses.find(({ address, family }) => family === 4
    ? !privateAddresses.check(address)
    : publicIPv6.check(address, "ipv6") && !privateAddresses.check(address, "ipv6"));
  if (!target) throw new Error("External reference images require a public HTTPS URL.");

  return new Promise((resolve, reject) => {
    get(url, {
      agent: false,
      family: target.family,
      lookup: (_hostname, _options, callback) => callback(null, target.address, target.family),
      signal: AbortSignal.timeout(20_000),
    }, (response) => {
      const location = response.headers.location;
      if ([301, 302, 303, 307, 308].includes(response.statusCode ?? 0) && location) {
        response.destroy();
        return resolve(Promise.resolve().then(() => downloadPublicImage(new URL(location, url), redirects + 1)));
      }
      if (response.statusCode !== 200) {
        response.destroy();
        return reject(new Error(`Reference image download failed (HTTP ${response.statusCode}).`));
      }
      resolve(collectImage(response));
    }).on("error", reject);
  });
}

export function imageFileType(bytes: Buffer) {
  const contentType = imageType(bytes);
  const extension = contentType.slice("image/".length);
  return { contentType, extension };
}

export async function loadReferenceImage(value: string) {
  const url = new URL(value);
  const endpoint = new URL(process.env.S3_PUBLIC_ENDPOINT || process.env.S3_ENDPOINT || "http://localhost:9000");
  const bucket = process.env.S3_BUCKET || "open-director";
  const bucketPath = `${endpoint.pathname.replace(/\/$/, "")}/${bucket}/`;
  let bytes: Buffer;
  if (url.origin === endpoint.origin && url.pathname.startsWith(bucketPath)) {
    const key = decodeURIComponent(url.pathname.slice(bucketPath.length));
    const result = await s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: key }), {
      abortSignal: AbortSignal.timeout(20_000),
    });
    if (!result.Body) throw new Error("The reference image is missing from storage.");
    bytes = await collectImage(result.Body as AsyncIterable<Uint8Array>);
  } else {
    bytes = await downloadPublicImage(url);
  }
  const { contentType, extension } = imageFileType(bytes);
  return { blob: new Blob([Uint8Array.from(bytes)], { type: contentType }), extension };
}
