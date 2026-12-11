import app from "./app.js";
import { prisma } from "./config/prisma.js";

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

function shutdown(): void {
  server.close(() => {
    void prisma.$disconnect().then(() => {
      process.exitCode = 0;
    });
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);