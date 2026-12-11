# Security

## Supported versions

Fixes go into the latest release on npm. Before 1.0, only the latest minor version is supported.

## Reporting a vulnerability

Please report it privately through GitHub: open the repository's **Security** tab and choose
**Report a vulnerability**. Don't open a public issue.

You will get a reply within a week. Once a fix is released, the advisory is published with credit to
you, unless you'd rather not be named.

## Scope

The picker renders the palettes, names and strings a page gives it; it escapes every value it puts
into markup. Reports about markup or script injection through those inputs, or through the published
`dist/` bundles, are in scope.
