import { processSystemJob } from "./queues.js";

describe("processSystemJob", () => {
  it("responde pong a un ping", async () => {
    const result = await processSystemJob({
      name: "ping",
      data: { sentAt: new Date().toISOString() },
    });
    expect(result.pong).toBe(true);
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("rechaza jobs desconocidos", async () => {
    await expect(
      processSystemJob({ name: "otro", data: { sentAt: new Date().toISOString() } }),
    ).rejects.toThrow("Job desconocido");
  });
});
