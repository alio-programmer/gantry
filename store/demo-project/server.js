const flag = process.argv.indexOf('--port')
const port = flag > -1 ? Number(process.argv[flag + 1]) : 3000

require('http')
  .createServer((req, res) => res.end('Hello from the Gantry demo project'))
  .listen(port, () => console.log(`Demo server ready on http://localhost:${port}`))
