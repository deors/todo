# Backend

HTTPS API and synchronization service. The selected architecture uses TypeScript on AWS Lambda, DynamoDB on demand and Amazon Cognito.

[Implementation specification](https://github.com/deors/todo/issues/2)

## Build and smoke test

Use Node.js 22 and its bundled npm. Run from backend/.

    npm ci
    npm run build
    npm test

The smoke test calls the compiled Fetch handler for GET /health in memory. No cloud account or listening server is required.

[Domain and contract tests](domain.md) | [OpenAPI 3.1](openapi.json)

[Serverless decision, costs and atomicity tests](feasibility/README.md)
