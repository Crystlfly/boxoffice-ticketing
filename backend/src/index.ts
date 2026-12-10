import "dotenv/config";
import { app } from "./app.js";
import { getPort } from "./config/env.js";

const port = getPort();

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
