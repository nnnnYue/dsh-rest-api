import type { RestApiConfig } from './types.ts'

/** Compact OpenAPI 3.1 description served at `/openapi.json` (auth-exempt). */
export function openapiDocument(config: RestApiConfig): Record<string, unknown> {
  const p = config.prefix
  const errorRef = () => ({ $ref: '#/components/schemas/Error' })
  return {
    openapi: '3.1.0',
    info: {
      title: 'DeepSeek Harness REST API',
      version: '0.2.0',
      description: 'RESTful control surface provided by the dsh-rest-api plugin. All non-public endpoints accept `Authorization: Bearer <apiKey>`; without a configured apiKey only loopback callers are admitted.',
    },
    servers: [{ url: p }],
    paths: {
      '/health': {
        get: { summary: 'Liveness probe (ok, healthy, dsh version, prefix, auth mode)', operationId: 'health', responses: { '200': { description: 'OK' } } },
      },
      '/openapi.json': {
        get: { summary: 'This document', operationId: 'openapi', responses: { '200': { description: 'OK' } } },
      },
      '/models': {
        get: { summary: 'List live provider routes and their models (each with its adapter-declared reasoning efforts when available)', operationId: 'listModels', responses: { '200': { description: 'OK' }, '401': errorRef() } },
      },
      '/models/default': {
        get: { summary: 'Current default model selection', operationId: 'getDefaultModel', responses: { '200': { description: 'OK' } } },
        put: {
          summary: 'Set the default model selection',
          operationId: 'setDefaultModel',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', required: ['provider', 'model'], properties: { provider: { type: 'string' }, model: { type: 'string' }, reasoningEffort: { type: 'string' } } } } },
          },
          responses: { '200': { description: 'OK' }, '400': errorRef() },
        },
      },
      '/models/providers': {
        get: { summary: 'List configured custom providers (gateway plugin settings)', operationId: 'listCustomProviders', responses: { '200': { description: 'OK' }, '503': { description: 'No llm gateway namespace composed' } } },
        post: {
          summary: 'Add a custom OpenAI-compatible provider',
          operationId: 'createCustomProvider',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', required: ['name'], properties: {
              name: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*$' },
              displayName: { type: 'string' },
              api: { type: 'string', enum: ['openai-completions', 'openai-responses', 'anthropic-messages', 'google-generative-ai'] },
              baseURL: { type: 'string' },
              apiKeyEnv: { type: 'string', description: 'Credential reference (env-var name); set the value via POST /credentials' },
              models: { type: 'array', items: { type: 'object', required: ['id'], properties: { id: { type: 'string' }, name: { type: 'string' }, input: { type: 'array', items: { type: 'string' } }, description: { type: 'string' } } } },
            } } } },
          },
          responses: { '201': { description: 'Created' }, '409': errorRef(), '400': errorRef() },
        },
      },
      '/models/providers/{name}': {
        get: { summary: 'Read one configured provider', operationId: 'getCustomProvider', parameters: [nameParam], responses: { '200': { description: 'OK' }, '404': errorRef() } },
        patch: {
          summary: 'Update one configured provider (merge patch)',
          operationId: 'updateCustomProvider',
          parameters: [nameParam],
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { '200': { description: 'OK' }, '404': errorRef() },
        },
        delete: { summary: 'Remove one configured provider', operationId: 'deleteCustomProvider', parameters: [nameParam], responses: { '200': { description: 'OK' }, '404': errorRef() } },
      },
      '/credentials': {
        post: {
          summary: 'Store a credential value (API key) under a reference name',
          operationId: 'setCredential',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['ref', 'value'], properties: { ref: { type: 'string', pattern: '^[A-Za-z_][A-Za-z0-9_]*$' }, value: { type: 'string' } } } } } },
          responses: { '201': { description: 'Created' }, '400': errorRef() },
        },
      },
      '/credentials/{ref}': {
        get: { summary: 'Describe a credential (masked, never the value)', operationId: 'describeCredential', parameters: [refParam], responses: { '200': { description: 'OK' } } },
        delete: { summary: 'Remove a stored credential', operationId: 'deleteCredential', parameters: [refParam], responses: { '200': { description: 'OK' } } },
      },
      '/projects': {
        get: { summary: 'List projects (workspaces)', operationId: 'listProjects', responses: { '200': { description: 'OK' } } },
        post: {
          summary: 'Register a project directory (idempotent per canonical path)',
          operationId: 'createProject',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['path'], properties: { path: { type: 'string' }, title: { type: 'string' } } } } } },
          responses: { '201': { description: 'Created' }, '200': { description: 'Already registered' }, '400': errorRef() },
        },
      },
      '/projects/{id}': {
        get: { summary: 'Project details', operationId: 'getProject', parameters: [idParam], responses: { '200': { description: 'OK' }, '404': errorRef() } },
        patch: { summary: 'Rename a project', operationId: 'renameProject', parameters: [idParam], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['title'], properties: { title: { type: 'string' } } } } } }, responses: { '200': { description: 'OK' }, '404': errorRef() } },
        delete: { summary: 'Unregister a project (session logs kept)', operationId: 'deleteProject', parameters: [idParam], responses: { '200': { description: 'OK' }, '404': errorRef() } },
      },
      '/projects/{id}/sessions': {
        get: { summary: 'Sessions of a project, ordered as in the WebUI', operationId: 'listProjectSessions', parameters: [idParam], responses: { '200': { description: 'OK' }, '404': errorRef() } },
        post: {
          summary: 'Create a session inside a project, optionally pinning its model and reasoning effort',
          operationId: 'createSession',
          parameters: [idParam],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { sessionId: { type: 'string', description: 'Adopt a named blank session' }, agentPreset: { type: 'string' }, title: { type: 'string' }, provider: { type: 'string', description: 'Provider route for body.model; inferred when omitted and unambiguous' }, model: { type: 'string', description: 'Model for this session; defaults are inherited when omitted' }, reasoningEffort: { type: 'string', description: 'Adapter-declared effort (e.g. off | low | high | max); omitted fields inherit the session current selection' } } } } } },
          responses: { '201': { description: 'Created (body.model carries the effective selection)' }, '400': errorRef(), '404': errorRef() },
        },
      },
      '/sessions': {
        get: { summary: 'All visible sessions with project association', operationId: 'listSessions', responses: { '200': { description: 'OK' } } },
      },
      '/sessions/{id}': {
        get: { summary: 'Session state (title, model selection, running, queue, pending input)', operationId: 'getSession', parameters: [idParam], responses: { '200': { description: 'OK' }, '404': errorRef() } },
        patch: {
          summary: 'Rename a session and/or set its model selection (omitted fields inherit the session current values; never touches the global default)',
          operationId: 'updateSession',
          parameters: [idParam],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { title: { type: 'string' }, provider: { type: 'string' }, model: { type: 'string' }, reasoningEffort: { type: 'string', description: 'Adapter-declared effort (e.g. off | low | high | max)' } } } } } },
          responses: { '200': { description: 'OK (echoes only the changed fields)' }, '400': errorRef(), '404': errorRef() },
        },
        delete: {
          summary: 'Archive a session (query stopActivity=true to stop running work first)',
          operationId: 'archiveSession',
          parameters: [idParam, { name: 'stopActivity', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } }],
          responses: { '200': { description: 'OK' }, '404': errorRef(), '409': errorRef() },
        },
      },
      '/sessions/{id}/events': {
        get: {
          summary: 'Paged durable event history (ascending by seq)',
          operationId: 'listSessionEvents',
          parameters: [idParam, { name: 'afterSeq', in: 'query', schema: { type: 'integer', minimum: 0 } }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 10000 } }],
          responses: { '200': { description: 'OK' }, '404': errorRef() },
        },
      },
      '/sessions/{id}/messages': {
        get: {
          summary: 'Projected message history (user/assistant with text, reasoning, and tool parts incl. derived run state)',
          operationId: 'listSessionMessages',
          parameters: [idParam, { name: 'afterSeq', in: 'query', schema: { type: 'integer', minimum: 0 } }],
          responses: { '200': { description: 'OK' }, '404': errorRef() },
        },
        post: {
          summary: 'Send a prompt (async 202 by default; wait=true blocks until the turn settles). Text beginning with "/skill-name" invokes a user-invocable skill.',
          operationId: 'promptSession',
          parameters: [idParam],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['text'], properties: {
            text: { type: 'string' },
            mode: { type: 'string', enum: ['queue', 'steer'], default: 'queue' },
            wait: { type: 'boolean', default: false },
            timeoutMs: { type: 'integer', description: 'Only with wait=true; default 120000' },
            provider: { type: 'string', description: 'Provider route for body.model; inferred when omitted and unambiguous' },
            model: { type: 'string', description: 'Set this session model first (session-local; the global default is untouched)' },
            reasoningEffort: { type: 'string', description: 'Set this session reasoning effort first (adapter-declared, e.g. off | low | high | max)' },
            clientTimeZone: { type: 'string' },
          } } } } },
          responses: { '202': { description: 'Accepted (async)' }, '200': { description: 'Turn settled (wait=true)' }, '400': errorRef(), '409': errorRef() },
        },
      },
      '/sessions/{id}/cancel': {
        post: { summary: 'Cancel the running turn', operationId: 'cancelSession', parameters: [idParam], responses: { '200': { description: 'OK' } } },
      },
      '/sessions/{id}/open': {
        post: {
          summary: 'Route this session to a WebUI panel. Pass body.target (the panel ?dshTarget key) to switch only that panel, target="*" to broadcast, or omit target when a single panel is online. wait=true blocks until a matching panel acknowledges the switch.',
          operationId: 'openSession',
          parameters: [idParam],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: {
            target: { type: 'string', description: 'Panel routing key; "*" broadcasts to every panel; omit for the single-online-panel case' },
            wait: { type: 'boolean', default: false, description: 'Wait for the first successful browser acknowledgement' },
            timeoutMs: { type: 'integer', minimum: 1, maximum: 30000, default: 5000, description: 'Only with wait=true' },
          } } } } },
          responses: {
            '200': { description: 'opened=true (wait=true and a panel acknowledged)' },
            '202': { description: 'Accepted but not confirmed; opened=false with reason=no-client|timeout|client-error' },
            '400': errorRef(),
            '404': errorRef(),
            '409': errorRef(),
          },
        },
      },
      '/open-requests/{requestId}/ack': {
        post: {
          summary: 'Browser callback acknowledging one open request (Bearer-exempt when apiKey is configured, loopback-only otherwise; authenticated by the one-time key carried in the push frame)',
          operationId: 'ackOpenRequest',
          security: [],
          parameters: [requestIdParam],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['key', 'clientId', 'sessionId', 'ok'], properties: {
            key: { type: 'string' },
            clientId: { type: 'string' },
            target: { type: 'string' },
            sessionId: { type: 'string' },
            ok: { type: 'boolean' },
            error: { type: 'string' },
          } } } } },
          responses: { '204': { description: 'Acknowledged' }, '400': errorRef(), '404': errorRef(), '409': errorRef() },
        },
      },
      '/open-requests/{requestId}': {
        get: {
          summary: 'Open-request state and acknowledgements (kept for 60s; target is the caller-supplied panel key, when present)',
          operationId: 'getOpenRequest',
          parameters: [requestIdParam],
          responses: { '200': { description: 'OK' }, '404': errorRef() },
        },
      },
      '/sessions/{id}/stream': {
        get: {
          summary: 'SSE stream of durable session events (event: session, id = seq) plus live assistant deltas (event: delta). Resumes with Last-Event-ID or ?afterSeq=.',
          operationId: 'streamSession',
          parameters: [idParam, { name: 'afterSeq', in: 'query', schema: { type: 'integer', minimum: 0 } }, { name: 'deltas', in: 'query', schema: { type: 'string', enum: ['true', 'false'], default: 'true' } }],
          responses: { '200': { description: 'text/event-stream' }, '404': errorRef() },
        },
      },
      '/stream': {
        get: {
          summary: 'Global live-only SSE fan-out across all sessions (event payloads carry sessionId; no replay or Last-Event-ID resume)',
          operationId: 'streamAllSessions',
          parameters: [{ name: 'deltas', in: 'query', schema: { type: 'string', enum: ['true', 'false'], default: 'true' } }],
          responses: { '200': { description: 'text/event-stream' } },
        },
      },
      '/approvals': {
        get: { summary: 'Pending tool-approval asks (claimed by this plugin; answer via POST /approvals/{id}/respond)', operationId: 'listApprovals', responses: { '200': { description: 'OK' } } },
      },
      '/approvals/{id}/respond': {
        post: {
          summary: 'Answer one pending approval (unanswered asks settle cancelled after 15 minutes)',
          operationId: 'respondApproval',
          parameters: [idParam],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['outcome'], properties: { outcome: { type: 'string', enum: ['allowed-once', 'rejected'] } } } } } },
          responses: { '200': { description: 'OK' }, '400': errorRef(), '404': errorRef() },
        },
      },
      '/sessions/{id}/skills': {
        get: { summary: 'User-invocable skills visible to this session', operationId: 'listSessionSkills', parameters: [idParam], responses: { '200': { description: 'OK' }, '404': errorRef() } },
      },
      '/skills': {
        get: { summary: 'Skill catalog (query cwd to include project-layer skills)', operationId: 'listSkills', parameters: [{ name: 'cwd', in: 'query', schema: { type: 'string' } }], responses: { '200': { description: 'OK' } } },
        post: {
          summary: 'Create a skill file (user layer by default, project layer with cwd)',
          operationId: 'createSkill',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'description', 'body'], properties: {
            name: { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$' },
            description: { type: 'string' },
            body: { type: 'string', description: 'Markdown instruction body' },
            whenToUse: { type: 'string' },
            modelInvocable: { type: 'boolean', default: true },
            userInvocable: { type: 'boolean', default: true },
            layer: { type: 'string', enum: ['user', 'project'], default: 'user' },
            cwd: { type: 'string', description: 'Required when layer=project' },
          } } } } },
          responses: { '201': { description: 'Created' }, '400': errorRef(), '409': errorRef() },
        },
      },
      '/skills/{name}': {
        get: { summary: 'Full skill definition (content included)', operationId: 'getSkill', parameters: [nameParam, { name: 'cwd', in: 'query', schema: { type: 'string' } }], responses: { '200': { description: 'OK' }, '404': errorRef() } },
        patch: {
          summary: 'Update a skill (body, description, whenToUse, or invocation flags)',
          operationId: 'updateSkill',
          parameters: [nameParam, { name: 'cwd', in: 'query', schema: { type: 'string' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: {
            description: { type: 'string' },
            body: { type: 'string' },
            whenToUse: { type: 'string' },
            modelInvocable: { type: 'boolean' },
            userInvocable: { type: 'boolean' },
          } } } } },
          responses: { '200': { description: 'OK' }, '404': errorRef(), '409': errorRef() },
        },
        delete: { summary: 'Delete a filesystem-layer skill', operationId: 'deleteSkill', parameters: [nameParam, { name: 'cwd', in: 'query', schema: { type: 'string' } }], responses: { '200': { description: 'OK' }, '404': errorRef(), '409': errorRef() } },
      },
    },
    components: {
      schemas: {
        Error: {
          type: 'object',
          properties: { error: { type: 'object', properties: { code: { type: 'string', examples: ['session/not-found'] }, message: { type: 'string' } }, required: ['code', 'message'] } },
          required: ['error'],
        },
      },
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer' },
      },
    },
    security: [{ bearerAuth: [] }],
  }
}

const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
const nameParam = { name: 'name', in: 'path', required: true, schema: { type: 'string' } }
const refParam = { name: 'ref', in: 'path', required: true, schema: { type: 'string' } }
const requestIdParam = { name: 'requestId', in: 'path', required: true, schema: { type: 'string' } }
