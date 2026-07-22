import swaggerJSDoc from 'swagger-jsdoc';

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Enterprise User Management Portal (EUMP) API',
      version: '1.0.0',
      description:
        'Production-grade RESTful API documentation for authentication, registration, task management, projects, and user operations. Fully compliant with DPDP Act 2023.',
      contact: {
        name: 'EUMP Engineering Team',
      },
    },
    servers: [
      {
        url: 'http://localhost:5000',
        description: 'Development Server (Port 5000)',
      },
      {
        url: 'http://localhost:5001',
        description: 'Alternative Server (Port 5001)',
      },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'accessToken',
          description: 'HttpOnly Access Token cookie',
        },
      },
    },
    security: [
      {
        cookieAuth: [],
      },
    ],
  },
  apis: ['./src/routes/*.ts', './src/models/*.ts', './src/app.ts'],
};

export const swaggerSpec = swaggerJSDoc(options);
