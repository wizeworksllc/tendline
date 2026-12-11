# Isolation tests

`@tendline/tests-isolation` · Status: **Running** for every table in schema `app`

For every entity and every role: try to read and write another tenant's rows, by API and directly in the database, and try to step outside the role's client scope. **The build fails on any leak** (TEN-01, R-14).

Each tenant table needs a sample-row maker in `test/fixtures.ts`; a new table without one fails the suite. Role-scope tests (consultant sees only assigned clients) join when the client tables land. See [Testing and acceptance](../../docs/05-delivery/testing-and-acceptance.md).
