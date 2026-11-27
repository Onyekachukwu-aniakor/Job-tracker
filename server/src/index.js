// Main server file: builds the Express app and wires config, middleware,
// routes and error handling together.
//
// Locally (`npm run dev`) it listens on PORT. On Vercel, the default export
// is used as a serverless function and listen() is skipped.
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();

app.set('trust proxy', 1); // Vercel sits in front: needed for secure cookies
app.disable('x-powered-by');

// In normal use the React app calls /api on its own origin (Vite proxy in
// development, Vercel rewrite in production), so CORS rarely applies. It's
// kept for direct calls from CLIENT_URL; credentials: true allows the cookie.
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use('/api', routes);

app.use(notFoundHandler);
app.use(errorHandler);

if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`API listening on http://localhost:${env.PORT}/api`);
  });
}

export default app;
