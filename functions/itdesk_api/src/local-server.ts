import { createApp } from './app';
import { InMemoryDataStore } from './datastore/store';

const port = Number(process.env.PORT || 3001);
const store = new InMemoryDataStore();
const app = createApp(store);

app.listen(port, () => {
  console.log(`ITDeskpro local Catalyst-compatible API listening on http://localhost:${port}`);
});
