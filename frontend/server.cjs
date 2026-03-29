const http = require("http");
const next = require("next");

const dev = true;
const hostname = "127.0.0.1";
const port = 3000;

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    http
      .createServer((req, res) => handle(req, res))
      .listen(port, hostname, () => {
        console.log(`Frontend ready at http://${hostname}:${port}`);
      });
  })
  .catch((error) => {
    console.error("Failed to start custom Next server", error);
    process.exit(1);
  });
