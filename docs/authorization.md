# Authorization: manual check

Rules: a resource the user cannot see returns 404 `NOT_FOUND`. 403 `FORBIDDEN` is returned only when the user can see the resource but lacks the permission. Both use the standard error body: `{ success: false, message, code, requestId }`, with the same id in the `x-request-id` header.

## Setup

- Admin A, and user U with the Viewer role on project 1, limited to environment `dev`.
- Project 2 exists. Project 999 does not. Use an entity in each project and the `staging` environment.

## As U

| Request                                            | Expected                                |
| -------------------------------------------------- | --------------------------------------- |
| `GET /projects/1`                                  | 200                                     |
| `GET /projects/2`                                  | 404 `NOT_FOUND`                         |
| `GET /projects/999`                                | 404, same code and message as project 2 |
| `PATCH /projects/1`                                | 403 `FORBIDDEN`                         |
| `PATCH /projects/2`                                | 404 `NOT_FOUND`                         |
| `PATCH /projects/999`                              | 404, same code and message as project 2 |
| `POST /projects/2/restore`                         | 404                                     |
| `POST /projects`                                   | 403 (no target, nothing to hide)        |
| `GET /projects/2/entities`                         | 404                                     |
| `POST /projects/1/entities`                        | 403                                     |
| `PATCH /projects/1/entities/{entity of project 1}` | 403                                     |
| `PATCH /projects/2/entities/{entity of project 2}` | 404                                     |
| `PATCH /environments/{dev}`                        | 403                                     |
| `PATCH /environments/{staging}`                    | 404                                     |
| `PUT /environments/order`                          | 403                                     |
| `GET /users`                                       | 403                                     |
| `PATCH /users/1` and `PATCH /users/999`            | 404, same code and message              |
| `GET /users/1/access`                              | 404                                     |

## As a user with no assignment

- `PATCH /projects/1` returns 404, because nothing is visible.

## As admin A

- Every request above succeeds or returns the service's own 404 (`Project not found`), never 403.

## `requires(...)` probe

Add a throwaway route `requires("flag:update", (req) => ({ projectId: Number(req.params.projectId) }))`.

| User                | Project | Expected |
| ------------------- | ------- | -------- |
| Viewer on project 1 | 1       | 403      |
| Viewer on project 1 | 2       | 404      |
| Editor on project 1 | 1       | 200      |

## Logs

- 404 from a hidden resource logs `authorization.hidden`. 403 logs `auth.denied` (admin-only routes) or `authorization.denied` (permission routes).

## Capabilities (R8)

Setup: admin A, user U with the Viewer role on project 1 limited to `dev`, and a user with no assignment.

| Request                                        | Expected                                                                                              |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| A: `GET /projects`                             | every item has `capabilities` with `canUpdate` and `canDelete` true, `canRestore` false               |
| A: `GET /projects?includeDeleted=true`         | a deleted item has `canRestore` true, `canUpdate` and `canDelete` false                               |
| U: `GET /projects`                             | project 1 only, all three capabilities false                                                          |
| U: `GET /projects/1`                           | `capabilities` all false                                                                              |
| U: `GET /projects/1/entities`                  | every item has `capabilities`, all false                                                              |
| U: `GET /environments`                         | `dev` only, all false                                                                                 |
| A: `GET /auth/me`                              | `capabilities.isAdmin` true, `canManageCatalog` true, every flag and audit capability true            |
| U: `GET /auth/me`                              | `canReadFlags` true, everything else false                                                            |
| Editor on project 1: `GET /auth/me`            | `canCreateFlags`, `canUpdateFlags`, `canDeleteFlags` and `canReadFlags` true, `canApproveFlags` false |
| Auditor: `GET /auth/me`                        | `canReadAudit` true, `canReadFlags` false                                                             |
| User with `mustChangePassword`: `GET /auth/me` | every capability false                                                                                |

Enforcement: as U, `PATCH /projects/1` still returns 403, whatever the capabilities say.

## Flag helpers

No flag routes exist yet, so call the helpers from a throwaway probe.
Setup: entity E in project 1. Flag F has `dev` and `staging` rows. Flag G has none.

| User and state                                      | Expected                                                                   |
| --------------------------------------------------- | -------------------------------------------------------------------------- |
| Admin, live F                                       | all true except `canRestore`, `canPurge`                                   |
| Viewer on project 1, `dev`                          | F and G listed, all capabilities false                                     |
| Editor on project 1, `dev`, live F                  | `canUpdate`, `canCreateVariant` true; `canDelete`, `canEditVariants` false |
| Same user: assert `flag:update` on F                | 403 `FORBIDDEN`                                                            |
| Editor with `dev` and `staging` assignments, live F | `canDelete`, `canEditVariants` true                                        |
| Editor on project 1, `dev`, live G                  | `canDelete`, `canEditVariants` true                                        |
| Editor, all environments, deleted F                 | `canRestore` true, `canPurge` false                                        |
| Editor, all environments, deleted G                 | `canRestore`, `canPurge` true                                              |
| Viewer on another entity only                       | list for E is empty, `total` 0                                             |
| No assignment, or Auditor only                      | list is empty, `total` 0                                                   |

## Create flag

`POST /projects/{p}/entities/{e}/flags`

| User and request                             | Expected               |
| -------------------------------------------- | ---------------------- |
| Editor, unscoped                             | 201                    |
| Editor on project 1, entity E, `dev` only    | 201                    |
| Viewer on project 1                          | 403                    |
| No assignment                                | 404                    |
| Admin: project 1 with an entity of project 2 | 404 `Entity not found` |
| Editor on project 1: same crafted URL        | 404 `Entity not found` |
| Editor limited to entity E: another entity   | 404                    |
| Repeated key, including a soft-deleted flag  | 409                    |
| Boolean with `variants`, or others with 1    | 400                    |

## List and read flags

`GET /projects/{p}/entities/{e}/flags` and `GET .../flags/{f}`

| User and request                                    | Expected                         |
| --------------------------------------------------- | -------------------------------- |
| Viewer limited to entity E: list E                  | 200, flags of E only             |
| Same user: list or read in another entity           | 404                              |
| No assignment, or Auditor only                      | 404                              |
| Admin: another project's entity in the URL          | 404                              |
| Admin: flag id of another entity                    | 404                              |
| Anyone: read a deleted flag                         | 404                              |
| Viewer: list with `includeDeleted=true`             | 200, deleted flags left out      |
| Editor: list with `includeDeleted=true`             | 200, deleted flags included      |
| `search` matching a key or a name, plus `type`      | matching flags, correct `total`  |
| `limit=101`, unknown `type`, or non-numeric flag id | 400                              |
| Read a new flag                                     | variants, `environments` is `[]` |

## Update flag

`PATCH /projects/{p}/entities/{e}/flags/{f}`

| User and request                                  | Expected                    |
| ------------------------------------------------- | --------------------------- |
| Editor on entity E, `dev` only: change `name`     | 200, one `flag.updated` row |
| Same values again, or `description: ""` when null | 200, no audit row           |
| Body with `type`, `key` or an unknown field       | 400                         |
| Empty body `{}`                                   | 400                         |
| Viewer on project 1                               | 403                         |
| No assignment                                     | 404                         |
| Deleted flag, or flag id of another entity        | 404                         |
| Admin: another project's entity in the URL        | 404                         |

## Delete and restore flag

`DELETE /projects/{p}/entities/{e}/flags/{f}` and `POST .../flags/{f}/restore`

Flag F has `dev` and `production` rows (insert them by hand for now). Flag G has none.

| User and request                                   | Expected                    |
| -------------------------------------------------- | --------------------------- |
| Editor on entity E, `dev` only: delete F           | 403, F unchanged            |
| Same user: delete G, then restore G                | 200, 200                    |
| Editor, all environments: delete F, then restore F | 200, 200, rows unchanged    |
| `dev`-only editor: restore deleted F               | 403                         |
| Viewer on project 1                                | 403                         |
| No assignment                                      | 404                         |
| Delete a deleted flag, or restore a live one       | 404                         |
| `PATCH` a deleted flag                             | 404                         |
| Admin: another project's entity in the URL         | 404                         |
| Each successful delete or restore                  | one audit row, before/after |

## Available access by permission

`GET /access/available?permission=flag:create`

| User and request                                | Expected                                       |
| ----------------------------------------------- | ---------------------------------------------- |
| Editor on project A, all entities               | project A only, with all its active entities   |
| Editor on project A, entity E, `dev`            | project A with E only, `dev` only              |
| Viewer on project B and Editor on project A     | project A only                                 |
| Viewer only                                     | empty `projects` and `environments`            |
| Admin                                           | all active projects, environments and entities |
| `permission=nope`, or `permission=`             | 400                                            |
| No `permission` parameter                       | same response as before, no `entities` field   |
| Editor: `GET /auth/me`                          | `canCreateFlags` true                          |
| Same user with `mustChangePassword`: `/auth/me` | `canCreateFlags` false                         |
