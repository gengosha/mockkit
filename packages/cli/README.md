# @mockkit/cli

`@mockkit/cli` helps you initialize mockups, wireframes, or frontend apps built with static site generators (SSG) as MockKit projects, preview them in a development environment, and publish them to [MockKit](https://mockkit.app).

## Getting Started

```bash
cd /path/to/your/existing/mockup/site
npx @mockkit/cli --help
npx @mockkit/cli init
npx @mockkit/cli generate
npx @mockkit/cli publish
```

## Commands

- `mockkit init [projectDir]`: Create or overwrite `mockkit.json` with interactive prompts.
- `mockkit configure [--clear]`: Save or clear your MockKit API Key.
- `mockkit publish [projectDir] [--site-id <id>] [--dist-path <path>]`: Upload static build artifacts.
- `mockkit dev [projectDir] [--host <host>]`: Run the dev command defined in `mockkit.json`.
- `mockkit generate [projectDir]`: Run the static generation command defined in `mockkit.json`.
- `mockkit manifest [projectDir]`: Sync `mockkit-manifest.json` from `mockkit.json`.

## Prerequisites

- Node.js (current LTS is recommended).
- A static site project directory where you run the command.
- For `publish`: a valid [MockKit](https://mockkit.app) API Key.

## Installation and execution

This package exposes the `mockkit` binary.

You can run it with the following command even without installing it first.

```bash
npx @mockkit/cli
```

If it is already installed in your project's `package.json`:

```bash
npm exec mockkit
```

Or, if `mockkit` is installed globally:

```bash
mockkit
```

## Quick start

1. Initialize MockKit in your existing project (such as one built with Nuxt, 11ty, Laravel, or another static site generator):

```bash
cd /path/to/project
mockkit init
```

2. Configure your API Key:

```bash
mockkit configure
```

3. Build your static site so files exist under your output directory (for example `./dist`).

```bash
mockkit generate
```

4. Publish artifacts:

```bash
mockkit publish
```

### `init`

`init` creates `mockkit.json` in the target directory.

If not specified, projectDir defaults to the current directory.

```bash
mockkit init [projectDir]
```

#### Prompt flow

`init` asks for:

- Project name
- Static site generator (`manual`, `nuxt` or `laravel`; the framework detected in the project is preselected)
- Destination directory (`build.distDir`)
- Public directory (`build.publicDir`)
- Development server port (`build.devPort`)
- Development command (`build.devCommand`)
- Static generation command (`build.generateCommand`)

If `mockkit.json` already exists, the CLI asks for overwrite confirmation first.

#### Nuxt detection behavior

When `nuxt` is selected, the CLI detects defaults from one of:

- `nuxt.config.ts`
- `nuxt.config.js`
- `nuxt.config.mjs`
- `nuxt.config.cjs`

If none is found, `init` aborts.

#### Laravel

Laravel applications are exported with the [`mockkit/laravel`](https://github.com/gengosha/mockkit-laravel) Composer package, which adds `php artisan mockkit:export`. When `laravel` is selected, the CLI checks for an `artisan` file and `laravel/framework` in `composer.json` (otherwise `init` aborts) and suggests these defaults:

| Setting                 | Default                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| `build.distDir`         | `.mockkit/dist`                                                                                |
| `build.publicDir`       | `public`                                                                                       |
| `build.devPort`         | `8000`                                                                                         |
| `build.devCommand`      | `composer run dev` if `composer.json` has a `dev` script, else `php artisan serve --port=8000` |
| `build.generateCommand` | `php artisan mockkit:export`                                                                   |

Then install the package and list the pages to export in the `sitemap` of `mockkit.json`:

```bash
composer require --dev mockkit/laravel
php artisan mockkit:install
npm run build              # if the app uses Vite or Laravel Mix
mockkit generate
mockkit publish
```

### `configure`

`configure` stores your API Key in:

- `~/.mockkit/credentials.json`

Run:

```bash
mockkit configure
```

To remove the saved key:

```bash
mockkit configure --clear
```

### `publish`

`publish` uploads files from your built output directory to MockKit.

```bash
mockkit publish [projectDir] [options]
```

#### Options

- `--site-id <id>`: Use this site ID directly.
- `--dist-path <path>`: Build artifact directory.

#### Requirements

- `mockkit.json` must exist in `projectDir`.
- `dist-path` must exist and be a directory.
- At least one file must exist under `dist-path`.

#### Site ID resolution order

When `--site-id` is not provided, the CLI resolves site ID in this order:

1. `siteId` in `mockkit.json`
2. Interactive selection from API site list
3. Interactive creation of a new site

After resolution, the selected site ID is written back to `mockkit.json`.

### `dev`

`dev` starts the development workflow and keeps `mockkit-manifest.json` in sync.

```bash
mockkit dev [projectDir] [options]
```

Behavior:

- Runs `build.devCommand` from `mockkit.json`.
- Starts the MockKit Viewer development server.
- Watches `mockkit.json`, and when it changes, rewrites `mockkit-manifest.json` in the configured `build.publicDir`.

#### Options

- `--host <host>`: Pass host bind address to MockKit Viewer (for example, `0.0.0.0`).

### `generate`

`generate` runs `build.generateCommand` from `mockkit.json` in `projectDir`.

```bash
mockkit generate [projectDir]
```

If not specified, projectDir defaults to the current directory.

Before running the generation command, `generate` rewrites `mockkit-manifest.json` in the configured `build.publicDir`.

### `manifest`

`manifest` syncs `mockkit-manifest.json` from `mockkit.json`.

```bash
mockkit manifest [projectDir]
```

If not specified, projectDir defaults to the current directory.

## Development

### Run tests

```bash
pnpm --filter @mockkit/cli test
```

Available test commands:

- `pnpm test`: Run all test suites once (`unit`, `integration`, `e2e`)
- `pnpm test:watch`: Run tests in watch mode
- `pnpm test:coverage`: Run tests with V8 coverage output
- `pnpm test:e2e`: Run only E2E tests

## Troubleshooting

- `mockkit.json does not exist...`
  - Run `mockkit init` in the correct project directory.
- `Dist path does not exist...` or `is not a directory...`
  - Make sure to build your project as a static site first (for example, by running `nuxt generate`).
- `No files found under dist path...`
  - Confirm your static build output is generated and not empty.
- `API Key is required to run publish...`
  - Run `mockkit configure` and set a key starting with `mk_apikey_`.
- API request failure messages (4xx/5xx)
  - Verify API Key validity and site access permissions.
