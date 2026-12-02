# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.2.0] - 2026-12-02

### Added

- Dashboard messages for missing user-script access and per-script injection errors.
- Regression tests for injection, permission failures, and runtime error reporting.

### Changed

- Use `chrome.userScripts` to inject user-provided source directly in the page's `MAIN` world.
- Require Chrome 135 or newer and the `userScripts` permission. On Chrome 138+, enable **Allow User Scripts** in the extension's details; on Chrome 135–137, enable **Developer mode**.
- Update the `bs` library and Habr reader examples with mutation-batched cleanup and safer style helpers.

### Fixed

- Script injection on sites enforcing Trusted Types, including YouTube.
- Silent page-world runtime errors and missing script-completion results.
- Unhandled dashboard loading rejections and script names containing quotes.

## [1.1.0] - 2025-01-09

### Added

- Library support - create reusable code modules with `@type library`
- ES module imports - use `import` to include libraries in scripts
- SPA navigation detection - scripts re-run on pushState/replaceState

### Changed

- Scripts are no longer injected into the DOM
