# Backend

HTTPS API and synchronization service. Provider selection is tracked in the architecture spec.

[Implementation specification](https://github.com/deors/todo/issues/2)

## Build and smoke test

Use Node.js 22 and its bundled npm. Run from backend/.

    npm ci
    npm run build
    npm test

The smoke test calls the compiled Fetch handler for GET /health in memory. No cloud account or listening server is required.

[Domain and contract tests](domain.md) | [OpenAPI 3.1](openapi.json)
