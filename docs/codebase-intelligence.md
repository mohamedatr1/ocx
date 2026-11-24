# Codebase intelligence

OCX builds a local, incremental index of the project. It supplements LSP, grep and the agent's file tools; it does not replace them.

## Commands

```sh
ocx index build
ocx index update
ocx index status
ocx index search "payment validation"
ocx index symbol UserService
ocx index dependencies src/api/users.ts
ocx index impact src/auth/login.ts
ocx index explain src/api/users.ts
ocx index clean
ocx index watch --interval 2000
```

## What is extracted

- files, language, size, mtime and content hash;
- declarations: functions, classes, interfaces, types, enums, constants, structs, traits, modules;
- imports/exports/require/use statements;
- lexical identifier references to known symbols;
- resolved relative imports where the target file is unambiguous.

Call relationships are not claimed as complete. The index distinguishes:

- **confirmed**: a resolved relative import edge;
- **inferred**: a lexical identifier match or a test selected by file-name convention;
- **unknown**: anything the parser could not resolve.

`impact` prints the confidence labels and limitations every time.

## Safety and ignores

- In a git repository, enumeration uses `git ls-files -z -co --exclude-standard`, so `.gitignore` is authoritative.
- Outside git, OCX uses a built-in ignore matcher (`.gitignore`, `.ocxignore`, defaults for `node_modules`, `dist`, `target`, `.venv`, caches, etc.).
- Symlinks are skipped. Files outside the resolved project root are not indexed.
- Sensitive names (`.env*`, `.npmrc`, `.netrc`, credentials, private keys, `.ssh`, `.aws`, `.gnupg`) are excluded even if tracked.
- Binary extensions and files containing NUL bytes are skipped.
- Files larger than `index.maxFileBytes` are skipped. FTS content is capped at 256 KiB per file.

## Storage

SQLite (`bun:sqlite`) with FTS5 at `<data>/index.db`. Tables: projects, files, symbols, imports, refs, index_meta, file_fts, symbol_fts. Migrations are transactional, with a backup before upgrade. `ocx index clean --all` removes only the OCX index database.

## Performance

Measured on the build host: a small TypeScript fixture (3 source files) builds in ~0.3 s. Large repositories were not benchmarked on the build host; the design uses git enumeration, per-file hashing, incremental updates and a file cap. Run `ocx index status` after a build for real counts and duration.

## Limitations

- The current extractor is regex/structure-aware, not a full Tree-sitter AST for every language. It is deliberately conservative and marks inferred relationships.
- Same-named symbols in different scopes are not distinguished by the lexical reference pass.
- Dynamic imports, reflection, generated code, monorepos with non-relative package aliases and bundler-specific resolution can be missed.
- Refs in unchanged files are not recomputed when a new symbol appears elsewhere; run `ocx index build` after large symbol additions.
