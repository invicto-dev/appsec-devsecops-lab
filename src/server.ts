import { createApp } from './app.ts';

const port = Number(process.env.PORT ?? 3000);
const app = createApp(process.env.DB_PATH ?? ':memory:');

app.listen(port, () => {
  console.log(`Identity & Config API listening on http://localhost:${port}`);
});
