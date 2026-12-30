import { createGameServer } from './app';

const port = Number(process.env.PORT) || 3001;
const game = createGameServer();

game.httpServer.listen(port, () => {
  console.log(`Тихое бинго: сервер запущен на http://localhost:${port}`);
});

let closing = false;
async function shutdown(signal: string): Promise<void> {
  if (closing) return;
  closing = true;
  console.log(`\n${signal}: закрываем сервер…`);
  await game.close();
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
