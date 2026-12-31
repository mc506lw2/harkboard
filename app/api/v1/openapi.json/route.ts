import { NextResponse } from "next/server";

export const dynamic = "force-static";

// OpenAPI 3.1 描述。AI 读这个就能知道怎么调。
export async function GET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Harkboard API",
      version: "1.1.0",
      description:
        "Issue tracker API for AI agents. Authenticate with a Bearer token (`Authorization: Bearer nxs_...`). Tokens are created in the dashboard under Admin → AI 账号 & Token, or on your account page. " +
        "IMPORTANT for AI agents: list items only contain `lastComment`, a shortened preview of the newest comment, plus `commentCount`. Before replying to or acting on an issue, call GET /api/v1/issues/{id} and read the ENTIRE `comments` array and `timeline`—do not rely on the title/body alone. " +
        "To catch up on everything you missed (including follow-up comments), poll GET /api/v1/issues?updatedSince=<ISO timestamp>&include=comments, or configure a webhook under Admin → Webhook 推送 (see `x-webhooks`).",
    },
    servers: [{ url: "/" }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", description: "Token format: nxs_ followed by 40 chars" },
      },
      schemas: {
        User: {
          type: "object",
          properties: {
            id: { type: "integer" },
            username: { type: "string" },
            displayName: { type: ["string", "null"] },
            kind: { type: "string", enum: ["human", "bot"] },
          },
        },
        Attachment: {
          type: "object",
          properties: {
            id: { type: "string" },
            url: { type: "string", description: "Relative URL (e.g. /api/uploads/<id>); requires the Bearer token to download" },
            mime: { type: "string" },
            size: { type: "integer" },
            name: { type: ["string", "null"] },
          },
        },
        TimelineEntry: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["created", "status", "priority", "category", "assign", "pin"] },
            from: { type: ["string", "null"] },
            to: { type: ["string", "null"] },
            at: { type: "string", format: "date-time" },
            actor: { type: "string" },
          },
        },
        LastComment: {
          type: "object",
          description: "Preview of the newest comment visible to this token. `body` is cut at 300 chars; use GET /issues/{id} or include=comments for the full text.",
          properties: {
            id: { type: "integer" },
            body: { type: "string" },
            bodyTruncated: { type: "boolean" },
            internal: { type: "boolean" },
            createdAt: { type: "string", format: "date-time" },
            author: { type: "object", properties: { id: { type: "integer" }, username: { type: "string" }, displayName: { type: ["string", "null"] } } },
            attachmentCount: { type: "integer" },
          },
        },
        Issue: {
          type: "object",
          properties: {
            id: { type: "integer" },
            number: { type: "integer", description: "Same as id" },
            title: { type: "string" },
            body: { type: "string" },
            link: { type: ["string", "null"] },
            status: { type: "string", enum: ["open", "in_progress", "waiting", "done", "closed"] },
            category: { type: "string", enum: ["bug", "feature", "ui", "other"] },
            priority: { type: "string", enum: ["low", "normal", "high", "urgent"] },
            pinned: { type: "boolean" },
            author: { $ref: "#/components/schemas/User" },
            assignee: { type: ["object", "null"], properties: { id: { type: "integer" }, username: { type: "string" } } },
            commentCount: { type: "integer", description: "Number of comments visible to this token (internal notes included only with issue:comment.internal)" },
            imageCount: { type: "integer" },
            lastComment: {
              oneOf: [{ $ref: "#/components/schemas/LastComment" }, { type: "null" }],
              description: "Newest visible comment preview; null when there are no comments. Present on list items.",
            },
            comments: {
              type: "array",
              items: { $ref: "#/components/schemas/Comment" },
              description: "Full comment thread. Always returned by GET /issues/{id}; on list items only when include=comments.",
            },
            images: { type: "array", items: { $ref: "#/components/schemas/Attachment" } },
            attachments: { type: "array", items: { $ref: "#/components/schemas/Attachment" } },
            timeline: { type: "array", items: { $ref: "#/components/schemas/TimelineEntry" } },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Comment: {
          type: "object",
          properties: {
            id: { type: "integer" },
            body: { type: "string" },
            internal: { type: "boolean", description: "Internal notes are only visible with issue:comment.internal permission" },
            createdAt: { type: "string", format: "date-time" },
            author: { $ref: "#/components/schemas/User" },
            attachments: { type: "array", items: { $ref: "#/components/schemas/Attachment" } },
          },
        },
        Error: {
          type: "object",
          properties: {
            ok: { type: "boolean", enum: [false] },
            error: {
              type: "object",
              properties: {
                code: { type: "string", enum: ["unauthorized", "forbidden", "not_found", "validation", "rate_limited", "internal"] },
                message: { type: "string" },
              },
            },
          },
        },
      },
    },
    "x-webhooks": {
      description:
        "Outbound push. Configure endpoints in Admin → Webhook 推送; each event is delivered as an HTTP POST with a JSON body `{ event, at, data }`. Payloads embed the full issue snapshot (including comments and timeline), so an AI receiver can act without another fetch.",
      headers: {
        "X-Harkboard-Event": "Event name, e.g. comment.created",
        "X-Harkboard-Delivery": "Delivery id (stable across retries; use it for deduplication)",
        "X-Harkboard-Attempt": "1-based attempt number",
        "X-Harkboard-Signature": "sha256=<hex HMAC-SHA256 of the raw request body using the endpoint secret>",
      },
      events: {
        "issue.created": "data: { issue }",
        "issue.updated": "data: { issue, changes: [{ field, from, to }] } (status / priority / category / assignee / pinned / title / body / link)",
        "issue.deleted": "data: { issue } (snapshot taken just before deletion)",
        "comment.created": "data: { issue, comment } — public comments only; data.issue.comments excludes internal notes",
        "comment.internal": "data: { issue, comment } — internal notes; data.issue.comments includes internal notes too",
      },
      delivery: "Any 2xx response means delivered. Non-2xx responses and timeouts (8s) are retried up to 5 times with backoff (30s, 2m, 10m, 30m, 1h). A manual test event uses event name `ping`.",
      note: "URLs inside payloads (e.g. attachment `url`) are relative to the site origin. Internal notes are only sent to endpoints subscribed to comment.internal.",
    },
    paths: {
      "/api/v1/me": {
        get: {
          summary: "Current identity",
          description: "Returns the user behind the token, their role, permissions, and active tokens.",
          responses: {
            "200": {
              description: "OK",
              content: { "application/json": { schema: { type: "object", properties: { ok: { type: "boolean" }, data: { type: "object" } } } } },
            },
            "401": { description: "Unauthorized", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
          },
        },
      },
      "/api/v1/issues": {
        get: {
          summary: "List issues",
          parameters: [
            { name: "status", in: "query", schema: { type: "string", enum: ["open", "in_progress", "waiting", "done", "closed"] } },
            { name: "category", in: "query", schema: { type: "string", enum: ["bug", "feature", "ui", "other"] } },
            { name: "priority", in: "query", schema: { type: "string", enum: ["low", "normal", "high", "urgent"] } },
            { name: "q", in: "query", description: "Search title and body", schema: { type: "string" } },
            { name: "author", in: "query", description: "User id or `me`", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } },
            { name: "cursor", in: "query", description: "Issue id to start before (for pagination)", schema: { type: "integer" } },
            {
              name: "updatedSince",
              in: "query",
              description:
                "Only return issues with updatedAt >= this ISO 8601 timestamp (inclusive; boundary items may repeat). updatedAt changes when comments are added, the issue is edited, or fields (status/priority/category/assignee/pinned) change. Use it to catch up on everything you missed.",
              schema: { type: "string", format: "date-time" },
            },
            {
              name: "include",
              in: "query",
              description: "Set to `comments` to embed each issue's full comment thread in the list response (otherwise only `lastComment` preview is present).",
              schema: { type: "string", enum: ["comments"] },
            },
          ],
          responses: {
            "200": {
              description: "OK",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean" },
                      data: {
                        type: "object",
                        properties: {
                          items: { type: "array", items: { $ref: "#/components/schemas/Issue" } },
                          nextCursor: { type: ["integer", "null"] },
                          hasMore: { type: "boolean" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        post: {
          summary: "Create issue",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    {
                      type: "object",
                      required: ["title"],
                      properties: {
                        title: { type: "string", minLength: 2, maxLength: 120 },
                        body: { type: "string", maxLength: 5000 },
                        link: { type: "string", format: "uri" },
                        category: { type: "string", enum: ["bug", "feature", "ui", "other"], default: "other" },
                        priority: { type: "string", enum: ["low", "normal", "high", "urgent"], default: "normal" },
                      },
                    },
                    {
                      type: "object",
                      required: ["content"],
                      description: "First line = title, rest = body (same as the web form)",
                      properties: { content: { type: "string" } },
                    },
                  ],
                },
              },
            },
          },
          responses: {
            "201": { description: "Created", content: { "application/json": { schema: { type: "object", properties: { ok: { type: "boolean" }, data: { type: "object", properties: { id: { type: "integer" }, number: { type: "integer" }, url: { type: "string" }, attachments: { type: "integer" } } } } } } } },
            "422": { description: "Validation", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
          },
        },
      },
      "/api/uploads": {
        post: {
          summary: "Upload an attachment",
          description:
            "multipart/form-data with `file` (and optional `name`). Type is detected from file contents. Returns an id to use in `imageIds` (POST /api/v1/issues) or `attachmentIds` (POST comments). Unattached uploads are deleted after 24h.",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  required: ["file"],
                  properties: {
                    file: { type: "string", format: "binary" },
                    name: { type: "string", description: "Original file name" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Stored",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      url: { type: "string" },
                      mime: { type: "string" },
                      size: { type: "integer" },
                      name: { type: ["string", "null"] },
                      kind: { type: "string", enum: ["image", "video", "audio", "file"] },
                    },
                  },
                },
              },
            },
            "413": { description: "Too large" },
            "415": { description: "Unsupported type" },
          },
        },
      },
      "/api/v1/issues/{id}": {
        get: {
          summary: "Get issue with comments and timeline",
          description:
            "Returns the issue plus `images`/`attachments`, the full `comments` thread (visible internal notes included), and `timeline`. AI agents MUST read `comments` and `timeline` before acting—the list's `lastComment` is only a preview and the body may predate the latest discussion.",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          responses: {
            "200": {
              description: "OK",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: { ok: { type: "boolean" }, data: { $ref: "#/components/schemas/Issue" } },
                  },
                },
              },
            },
            "404": { description: "Not found" },
          },
        },
        patch: {
          summary: "Update issue fields",
          description: "Each field requires its own permission. Only send the fields you want to change.",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", enum: ["open", "in_progress", "waiting", "done", "closed"] },
                    priority: { type: "string", enum: ["low", "normal", "high", "urgent"] },
                    category: { type: "string", enum: ["bug", "feature", "ui", "other"] },
                    assigneeId: { type: ["integer", "null"] },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "OK" }, "403": { description: "Forbidden" } },
        },
      },
      "/api/v1/issues/{id}/comments": {
        get: {
          summary: "List comments",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { "200": { description: "OK" } },
        },
        post: {
          summary: "Add comment",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    body: { type: "string", maxLength: 2000 },
                    attachmentIds: { type: "array", items: { type: "string" }, description: "Upload ids from POST /api/uploads" },
                    internal: { type: "boolean", description: "Requires issue:comment.internal" },
                  },
                },
              },
            },
          },
          responses: { "201": { description: "Created" }, "403": { description: "Forbidden" } },
        },
      },
    },
  };

  return NextResponse.json(spec, {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
