import { createApp } from './app.js';
import { loadEnvFile, readConfig } from './config.js';
import { openDb } from './db.js';
import { startScheduler } from './scheduler.js';

loadEnvFile();
const config = readConfig();
const db = openDb(config.dbPath);
const log = (msg: string) => console.log(`${new Date().toISOString()} ${msg}`);

createApp(db, config.apiToken).listen(config.port, '127.0.0.1', () => log(`self-server mendengar di 127.0.0.1:${config.port}`));
startScheduler(db, config, log);
