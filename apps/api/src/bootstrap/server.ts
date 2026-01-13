import Fastify from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUI from '@fastify/swagger-ui';
import { loadEnv } from '../config/env.js';
import { SupabaseService } from '../infra/supabase/client.js';
import { sessionRoutes } from '../http/routes/sessions.js';
import { recallRoutes } from '../http/routes/recall.js';

const env = loadEnv();
const supabaseService = new SupabaseService(env);

async function buildServer() {
  const fastify = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport: env.NODE_ENV === 'development' ? {
        target: 'pino-pretty',
        options: {
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname',
        },
      } : undefined,
    },
  });

  // Register plugins
  await fastify.register(cors, {
    origin: true,
    credentials: true,
  });

  await fastify.register(swagger, {
    openapi: {
      openapi: '3.0.0',
      info: {
        title: 'StuDex API',
        description: 'A purpose-built, system-level study platform API',
        version: '1.0.0',
      },
      servers: [
        {
          url: `http://localhost:${env.PORT}`,
          description: 'Development server',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
      tags: [
        { name: 'sessions', description: 'Study session management' },
        { name: 'recall', description: 'Recall practice and attempts' },
      ],
    },
  });

  await fastify.register(swaggerUI, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: false,
    },
    staticCSP: true,
    transformStaticCSP: (header) => header,
  });

  // Health check
  fastify.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  // Database health check
  fastify.get('/health/db', async (request, reply) => {
    const isConnected = await supabaseService.testConnection();
    if (!isConnected) {
      return reply.code(503).send({
        status: 'error',
        message: 'Database connection failed',
      });
    }
    return {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  });

  // Register routes with dependency injection
  await fastify.register(sessionRoutes, {
    prefix: '/v1/sessions',
    supabaseService,
  });
  
  await fastify.register(recallRoutes, {
    prefix: '/v1',
    supabaseService,
  });

  // Error handler
  fastify.setErrorHandler((error, request, reply) => {
    fastify.log.error(error);

    if (error.validation) {
      return reply.code(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request data',
          details: error.validation,
        },
      });
    }

    return reply.code(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An internal error occurred',
      },
    });
  });

  return fastify;
}

// Start server
async function start() {
  try {
    // Test database connection on startup
    console.log('Testing database connection...');
    const isConnected = await supabaseService.testConnection();
    if (!isConnected) {
      console.error('Failed to connect to database. Please check your SUPABASE_URL and keys.');
      process.exit(1);
    }
    console.log('Database connection successful');

    const fastify = await buildServer();
    await fastify.listen({ port: env.PORT, host: '0.0.0.0' });
    fastify.log.info(`Server listening on http://0.0.0.0:${env.PORT}`);
    fastify.log.info(`API docs available at http://localhost:${env.PORT}/docs`);
    fastify.log.info(`Database health check: http://localhost:${env.PORT}/health/db`);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

start();
