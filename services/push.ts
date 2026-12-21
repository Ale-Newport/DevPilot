import { connect } from "node:http2";
import { sign } from "node:crypto";
import { readFileSync } from "node:fs";
let jwt = "",
  until = 0;
export async function push(token: string, id: string, status: string) {
  const { APNS_KEY, APNS_KID, APNS_TEAM, APNS_TOPIC, APNS_DEV } = process.env;
  if (!APNS_KEY || !APNS_KID || !APNS_TEAM || !APNS_TOPIC) return;
  if (until < Date.now()) {
    const enc = (x: object) =>
      Buffer.from(JSON.stringify(x)).toString("base64url");
    const part =
      enc({ alg: "ES256", kid: APNS_KID }) +
      "." +
      enc({ iss: APNS_TEAM, iat: Math.floor(Date.now() / 1000) });
    jwt =
      part +
      "." +
      sign("sha256", Buffer.from(part), {
        key: readFileSync(APNS_KEY),
        dsaEncoding: "ieee-p1363",
      }).toString("base64url");
    until = Date.now() + 2400000;
  }
  await new Promise<void>((ok, fail) => {
    const c = connect(
      APNS_DEV === "1"
        ? "https://api.sandbox.push.apple.com"
        : "https://api.push.apple.com",
    );
    c.on("error", fail);
    c.setTimeout(15000, () => c.destroy(Error("timeout")));
    const req = c.request({
      ":method": "POST",
      ":path": "/3/device/" + token,
      "apns-topic": APNS_TOPIC,
      "apns-push-type": "alert",
      authorization: "bearer " + jwt,
    });
    req.on("response", (h) => {
      c.close();
      if (h[":status"] === 200) ok();
      else fail(Error("APNs"));
    });
    req.on("error", fail);
    req.resume();
    req.end(
      JSON.stringify({
        aps: {
          alert: {
            title: "DevPilot",
            body:
              status === "waiting"
                ? "Se necesita tu autorización."
                : status === "completed"
                  ? "Tarea completada."
                  : "Revisa la actividad.",
          },
          sound: "default",
        },
        id,
      }),
    );
  });
}
