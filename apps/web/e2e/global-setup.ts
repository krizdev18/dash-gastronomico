import { execSync } from "node:child_process";

// Deja el local demo como recién creado. Los tests del panel trabajan sobre él.
export default function globalSetup() {
  execSync("pnpm --filter @dash/db db:seed", { stdio: "ignore" });
}
